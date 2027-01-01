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
  const p = 'color:#555;font-size:15px;line-height:1.65;margin:0 0 18px'
  const boutons = pros.map((x) => `<a href="https://sansagents.fr/reclamer-commission?pro=${encodeURIComponent(x.id)}&amp;name=${encodeURIComponent(x.name).replace(/'/g, '%27')}" style="display:block;background:#E84533;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;text-align:center;padding:14px 18px;border-radius:10px;margin:0 0 10px">${un ? "J'ai signé : récupérer ma part" : `J'ai signé avec ${esc(x.name)}`}</a>`).join('')
  return `<div style="background:#f0f0f0;padding:28px 12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
<div style="max-width:540px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden">
  <div style="background:#E84533;padding:24px 28px">
    <div style="color:#ffffff;font-size:20px;font-weight:700">Avez-vous signé votre devis ?</div>
  </div>
  <div style="padding:26px 28px 22px">
    <p style="${p}">Bonjour,</p>
    <p style="${p}">Il y a un mois, vous avez demandé un devis ${un ? `à <strong style="color:#111">${esc(pros[0].name)}</strong>` : 'à plusieurs professionnels'} sur SansAgents.</p>
    <p style="${p}">Si vous avez signé un contrat de <strong style="color:#111">3 000 € ou plus</strong>, une partie de notre commission est pour vous : <strong style="color:#111">150 € pour un contrat de 10 000 €, jusqu'à 750 €</strong>. Il suffit d'envoyer le devis signé.</p>
    ${boutons}
    <p style="color:#777;font-size:13px;line-height:1.6;margin:18px 0 0">Le virement part dès que le professionnel a réglé sa commission. Vous n'avez pas signé ? Vous n'avez rien à faire.</p>
  </div>
  <div style="border-top:1px solid #efefef;padding:16px 28px;background:#fafafa">
    <p style="color:#777;font-size:12px;line-height:1.5;margin:0">Vous recevez cet email car cette adresse a servi à demander un devis sur <a href="https://sansagents.fr" style="color:#777">sansagents.fr</a>. Nous n'enverrons pas d'autre rappel pour cette demande.</p>
  </div>
</div>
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
          subject: 'Avez-vous signé votre devis ?',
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
