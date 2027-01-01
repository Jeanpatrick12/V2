-- Relance du particulier 30 jours après sa demande de devis (fonction relance-devis).
ALTER TABLE public.pro_contacts ADD COLUMN IF NOT EXISTS followup_sent_at timestamptz;

-- Tous les jours à 8 h 20 UTC. Reprend l'autorisation de la tâche existante
-- pour ne jamais écrire de clé dans ce fichier.
SELECT cron.schedule('relance-devis-daily', '20 8 * * *',
  replace(command, '/enforce-pro-commissions', '/relance-devis'))
FROM cron.job WHERE jobname = 'enforce-pro-commissions-daily';
