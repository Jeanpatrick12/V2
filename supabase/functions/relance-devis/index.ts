import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const BREVO_API_KEY = Deno.env.get('BREVO_API_KEY')!
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!

function getServiceKey(): string {
  const secretKeysRaw = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (secretKeysRaw) {
    try {
      const parsed = JSON.parse(secretKeysRaw)
      if (parsed.service_role) return parsed.service_role
    } catch (_) {}
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
}

// Fonction PLANIFIÉE (pg_cron, une fois par jour). 30 jours après une demande
// de devis (pro_contacts), demande au particulier s'il a signé et lui rappelle
// qu'il peut recevoir la moitié de la commission. Un seul email par demande ;
// plusieurs demandes de la même personne sont regroupées dans le même email.
//
// pro_contacts.followup_sent_at est posé AVANT l'envoi : deux exécutions
// simultanées, ou un appel par un tiers, ne peuvent pas envoyer deux fois.
const DAYS_AFTER = 30
const DAYS_MAX = 60 // au-delà, la demande est trop ancienne : on n'écrit plus
const MAX_EMAILS = 50
const UUID = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i // les fiches de démonstration (pr1…) n'en ont pas
// Même règle que isCommissionExempt dans sa-shared.js.
const EXEMPT = /nota(ire|rial)|diagnosti/i

function esc(v: unknown): string {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
}

function emailHtml(pros: { id: string; name: string }[]): string {
  const un = pros.length === 1
  const nom = (x: { name: string }) => `<strong style="color:#111111">${esc(x.name)}</strong>`
  const p = 'color:#333333;font-size:16px;line-height:1.6;margin:0 0 18px'
  const lien = (x: { id: string; name: string }) => `https://sansagents.fr/reclamer-commission?pro=${encodeURIComponent(x.id)}&amp;name=${encodeURIComponent(x.name).replace(/'/g, '%27')}`
  const boutons = pros.map((x) => `<a href="${lien(x)}" style="display:block;background:#E84533;color:#ffffff;text-decoration:none;font-size:16px;font-weight:700;text-align:center;padding:15px 18px;border-radius:10px;margin:0 0 10px">${un ? 'Oui, j\'ai signé' : `J'ai signé avec ${esc(x.name)}`}</a>`).join('')
  const ligne = (contrat: string, part: string, fin = false) => `<tr><td style="padding:11px 0;${fin ? '' : 'border-bottom:1px solid #ececec;'}color:#333333;font-size:15px">${contrat}</td><td align="right" style="padding:11px 0;${fin ? '' : 'border-bottom:1px solid #ececec;'}color:#111111;font-size:16px;font-weight:700;white-space:nowrap">${part}</td></tr>`
  return `<div style="display:none;max-height:0;overflow:hidden">Dès 3 000&nbsp;€ de travaux, nous vous reversons la moitié de notre commission.</div>
<div style="background:#f4f4f5;padding:28px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif">
<div style="max-width:540px;margin:0 auto;background:#ffffff;border-radius:14px;padding:30px 28px 26px">
  <p style="margin:0 0 26px;font-size:18px;font-weight:800;color:#111111">Sans<span style="color:#E84533">Agents</span></p>
  <p style="${p}">Bonjour,</p>
  <p style="${p}">Il y a un mois, vous avez demandé un devis ${un ? `à ${nom(pros[0])}` : 'à plusieurs professionnels'} sur SansAgents. Avez-vous signé ?</p>
  <p style="${p}">Si oui, une somme vous revient. Le professionnel nous verse une commission sur votre contrat, et nous vous en reversons <strong style="color:#111111">la moitié</strong>, par virement :</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px">${ligne('Contrat de 5 000&nbsp;€', '75&nbsp;€ pour vous')}${ligne('Contrat de 10 000&nbsp;€', '150&nbsp;€ pour vous')}${ligne('Contrat de 50 000&nbsp;€ ou plus', '750&nbsp;€ pour vous', true)}</table>
  ${boutons}
  <p style="color:#555555;font-size:14px;line-height:1.6;margin:16px 0 0">Gardez votre devis signé et votre IBAN sous la main : il faut environ deux minutes. Le virement part dès que le professionnel a réglé sa commission. Contrat minimum : 3 000&nbsp;€.</p>
  <p style="color:#333333;font-size:16px;line-height:1.6;margin:24px 0 0"><strong style="color:#111111">Pas encore signé ?</strong> Gardez cet email, le lien reste valable. Une question ? Répondez simplement à ce message.</p>
  <p style="color:#333333;font-size:16px;line-height:1.6;margin:18px 0 0">L'équipe SansAgents</p>
</div>
<p style="max-width:540px;margin:16px auto 0;color:#6b6b6b;font-size:12px;line-height:1.5;text-align:center">Vous recevez cet email car cette adresse a servi à demander un devis sur <a href="https://sansagents.fr" style="color:#6b6b6b">sansagents.fr</a>. Nous n'enverrons pas d'autre rappel pour cette demande.</p>
</div>`
}

Deno.serve(async (_req) => {
  try {
    const supabase = createClient(SUPABASE_URL, getServiceKey())
    const ago = (d: number) => new Date(Date.now() - d * 86400000).toISOString()

    const { data: contacts, error } = await supabase
      .from('pro_contacts')
      .select('id,pro_id,sender_email')
      .is('followup_sent_at', null)
      .lte('created_at', ago(DAYS_AFTER))
      .gte('created_at', ago(DAYS_MAX))
      .order('created_at')
      .limit(500)
    if (error) throw error
    const valid = (contacts || []).filter((c: any) => UUID.test(c.pro_id) && c.sender_email)
    if (!valid.length) return new Response('Rien à envoyer', { status: 200 })

    const proIds = [...new Set(valid.map((c: any) => c.pro_id))]
    const { data: pros, error: prosErr } = await supabase.from('pros').select('id,name,job,email,suspended').in('id', proIds)
    if (prosErr) throw prosErr
    const proById = new Map((pros || []).map((p: any) => [p.id, p]))

    // Contrats déjà déclarés : on ne relance pas ces personnes.
    const { data: claims, error: claimsErr } = await supabase.from('commission_claims').select('pro_id,claimant_id').in('pro_id', proIds)
    if (claimsErr) throw claimsErr
    const declared = new Set<string>()
    for (const c of claims || []) {
      const { data } = await supabase.auth.admin.getUserById(c.claimant_id)
      if (data?.user?.email) declared.add(c.pro_id + '|' + data.user.email.toLowerCase())
    }

    const byEmail = new Map<string, { ids: string[]; pros: Map<string, { id: string; name: string }> }>()
    for (const c of valid) {
      const pro: any = proById.get(c.pro_id)
      const email = c.sender_email.trim().toLowerCase()
      if (!pro || pro.suspended || EXEMPT.test(pro.job || '')) continue
      if (email === String(pro.email || '').toLowerCase() || declared.has(c.pro_id + '|' + email)) continue
      const entry = byEmail.get(email) || { ids: [], pros: new Map() }
      entry.ids.push(c.id)
      entry.pros.set(pro.id, { id: pro.id, name: pro.name })
      byEmail.set(email, entry)
    }

    let sent = 0
    for (const [email, entry] of [...byEmail].slice(0, MAX_EMAILS)) {
      const { data: taken, error: takeErr } = await supabase.from('pro_contacts')
        .update({ followup_sent_at: new Date().toISOString() })
        .in('id', entry.ids).is('followup_sent_at', null).select('id')
      if (takeErr) throw takeErr
      if (!taken || !taken.length) continue

      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: { name: 'SansAgents', email: 'notifications@sansagents.fr' },
          to: [{ email }],
          replyTo: { email: 'contact@sansagents.fr' },
          subject: entry.pros.size === 1
            ? `Avez-vous signé avec ${[...entry.pros.values()][0].name} ?`.slice(0, 120)
            : 'Avez-vous signé un de vos devis ?',
          htmlContent: emailHtml([...entry.pros.values()].slice(0, 5))
        })
      })
      await res.text()
      console.log('relance-devis: brevo', res.status)
      if (res.ok) sent++
      // Échec : la demande redevient éligible, nouvel essai le lendemain.
      else await supabase.from('pro_contacts').update({ followup_sent_at: null }).in('id', entry.ids)
    }
    return new Response(`OK : ${sent} email(s)`, { status: 200 })
  } catch (err) {
    console.error('relance-devis: erreur', err)
    return new Response('Erreur', { status: 500 })
  }
})
