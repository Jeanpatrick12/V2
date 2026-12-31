-- ═══════════════════════════════════════════════════════════════════
-- SANSAGENTS — RENFORCEMENT DE LA SÉCURITÉ (2026-12-30)
--
-- À FAIRE : Supabase > SQL Editor > New query > coller TOUT ce fichier > Run.
-- Peut être relancé sans risque. Tout est annulé si une ligne échoue.
-- À relancer après toute nouvelle exécution de supabase-schema.sql.
--
-- Principe : la clé "anon" du site est publique (c'est normal). La base doit
-- donc refuser elle-même tout ce qu'un visiteur n'a pas à lire ou à écrire,
-- sans compter sur ce que les pages affichent ou envoient.
-- ═══════════════════════════════════════════════════════════════════
BEGIN;

-- ── Outils ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin');
$$;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- Les triggers "guard_*" ci-dessous sont volontairement SECURITY INVOKER :
-- current_user vaut 'anon' ou 'authenticated' pour un appel venant du
-- navigateur, et autre chose pour les fonctions serveur (service_role), le
-- SQL Editor ou les fonctions SECURITY DEFINER, qui gardent leurs droits.

-- ── 0. Éléments du fichier supabase-schema.sql absents de la base en ligne ──
-- (constaté le 2026-12-30 : l'écran admin des signalements et les
-- statistiques de réponse des vendeurs ne pouvaient pas fonctionner)
ALTER TABLE public.signalements ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending'
  CHECK (status IN ('pending','traite'));
ALTER TABLE public.signalements ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
DROP POLICY IF EXISTS "signalements_select_admin" ON public.signalements;
DROP POLICY IF EXISTS "signalements_update_admin" ON public.signalements;
CREATE POLICY "signalements_select_admin" ON public.signalements FOR SELECT USING (public.is_admin());
CREATE POLICY "signalements_update_admin" ON public.signalements FOR UPDATE USING (public.is_admin());

CREATE OR REPLACE FUNCTION public.get_response_stats(target_user_id uuid)
RETURNS TABLE(response_rate numeric, avg_response_hours numeric, total_conversations bigint)
LANGUAGE sql SECURITY DEFINER AS $$
  WITH first_buyer_msg AS (
    SELECT m.conversation_id, MIN(m.created_at) AS buyer_first
    FROM public.messages m
    JOIN public.conversations c ON c.id = m.conversation_id
    WHERE c.seller_id = target_user_id AND m.sender_id IS DISTINCT FROM target_user_id AND m.sender_id IS NOT NULL
    GROUP BY m.conversation_id
  ),
  first_seller_reply AS (
    SELECT m.conversation_id, MIN(m.created_at) AS seller_first
    FROM public.messages m
    JOIN public.conversations c ON c.id = m.conversation_id
    WHERE c.seller_id = target_user_id AND m.sender_id = target_user_id
    GROUP BY m.conversation_id
  )
  SELECT
    CASE WHEN COUNT(fbm.conversation_id) = 0 THEN NULL
         ELSE ROUND(100.0 * COUNT(fsr.conversation_id) FILTER (WHERE fsr.seller_first > fbm.buyer_first) / COUNT(fbm.conversation_id), 0)
    END AS response_rate,
    ROUND(AVG(EXTRACT(EPOCH FROM (fsr.seller_first - fbm.buyer_first)) / 3600.0) FILTER (WHERE fsr.seller_first IS NOT NULL AND fsr.seller_first > fbm.buyer_first), 1) AS avg_response_hours,
    COUNT(fbm.conversation_id) AS total_conversations
  FROM first_buyer_msg fbm
  LEFT JOIN first_seller_reply fsr ON fsr.conversation_id = fbm.conversation_id;
$$;
GRANT EXECUTE ON FUNCTION public.get_response_stats(uuid) TO anon, authenticated;

-- ── 1. Coordonnées et adresse exacte des annonces ────────────────
-- Elles quittent la table publique "listings" pour une table privée.
CREATE TABLE IF NOT EXISTS public.listing_private (
  listing_id    uuid PRIMARY KEY REFERENCES public.listings(id)
                ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  adresse       text NOT NULL DEFAULT '',
  contact_nom   text NOT NULL DEFAULT '',
  contact_email text NOT NULL DEFAULT '',
  contact_tel   text NOT NULL DEFAULT '',
  lat           numeric,
  lng           numeric
);
ALTER TABLE public.listing_private ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.listing_private FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.listing_private TO authenticated;
GRANT ALL ON public.listing_private TO service_role;
DROP POLICY IF EXISTS "listing_private_select" ON public.listing_private;
CREATE POLICY "listing_private_select" ON public.listing_private FOR SELECT TO authenticated
  USING (public.is_admin() OR EXISTS (
    SELECT 1 FROM public.listings l WHERE l.id = listing_id AND l.owner_id = auth.uid()));

-- Le site continue d'envoyer ces champs à "listings" : ce trigger les range
-- dans la table privée et ne laisse qu'une position arrondie (~1 km).
CREATE OR REPLACE FUNCTION public.split_listing_private()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  precise boolean := TG_OP = 'INSERT' OR NEW.adresse <> ''
    OR NEW.lat IS DISTINCT FROM round(NEW.lat, 2) OR NEW.lng IS DISTINCT FROM round(NEW.lng, 2);
BEGIN
  INSERT INTO public.listing_private AS p (listing_id, adresse, contact_nom, contact_email, contact_tel, lat, lng)
  VALUES (NEW.id, NEW.adresse, NEW.contact_nom, NEW.contact_email, NEW.contact_tel, NEW.lat, NEW.lng)
  ON CONFLICT (listing_id) DO UPDATE SET
    adresse       = COALESCE(NULLIF(EXCLUDED.adresse, ''),       p.adresse),
    contact_nom   = COALESCE(NULLIF(EXCLUDED.contact_nom, ''),   p.contact_nom),
    contact_email = COALESCE(NULLIF(EXCLUDED.contact_email, ''), p.contact_email),
    contact_tel   = COALESCE(NULLIF(EXCLUDED.contact_tel, ''),   p.contact_tel),
    lat           = CASE WHEN precise THEN EXCLUDED.lat ELSE p.lat END,
    lng           = CASE WHEN precise THEN EXCLUDED.lng ELSE p.lng END;
  NEW.adresse := ''; NEW.contact_nom := ''; NEW.contact_email := ''; NEW.contact_tel := '';
  NEW.lat := round(NEW.lat, 2); NEW.lng := round(NEW.lng, 2);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_split_listing_private ON public.listings;
CREATE TRIGGER trg_split_listing_private
  BEFORE INSERT OR UPDATE OF adresse, contact_nom, contact_email, contact_tel, lat, lng ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.split_listing_private();

-- Annonces déjà en ligne : déclenche le rangement une fois.
UPDATE public.listings SET adresse = adresse
WHERE adresse <> '' OR contact_nom <> '' OR contact_email <> '' OR contact_tel <> ''
   OR lat IS DISTINCT FROM round(lat, 2) OR lng IS DISTINCT FROM round(lng, 2);

-- Seuls le propriétaire et un acheteur à qui il a dit oui les obtiennent.
DROP FUNCTION IF EXISTS public.get_listing_contact(text);
CREATE FUNCTION public.get_listing_contact(p_listing_id text)
RETURNS TABLE(contact_tel text, contact_email text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT p.contact_tel, p.contact_email
  FROM public.listing_private p JOIN public.listings l ON l.id = p.listing_id
  WHERE l.id::text = p_listing_id
    AND (l.owner_id = auth.uid() OR EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.listing_id = p_listing_id AND c.buyer_id = auth.uid()
        AND c.seller_id = l.owner_id AND c.contact_shared));
$$;
REVOKE ALL ON FUNCTION public.get_listing_contact(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_listing_contact(text) TO authenticated;

-- ── 2. Champs d'annonce réservés au site ─────────────────────────
CREATE OR REPLACE FUNCTION public.guard_listings()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') OR public.is_admin() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.owner_id := auth.uid(); NEW.featured_until := NULL; NEW.views_count := 0;
    NEW.is_demo := false; NEW.created_at := now();
  ELSE
    NEW.id := OLD.id; NEW.owner_id := OLD.owner_id; NEW.featured_until := OLD.featured_until;
    NEW.views_count := OLD.views_count; NEW.is_demo := OLD.is_demo; NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_protect_featured_until ON public.listings;
DROP TRIGGER IF EXISTS trg_guard_listings ON public.listings;
CREATE TRIGGER trg_guard_listings BEFORE INSERT OR UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.guard_listings();

-- ── 3. Conversations : seul le vendeur partage ses coordonnées ───
CREATE OR REPLACE FUNCTION public.guard_conversations()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.buyer_id := auth.uid();
    NEW.seller_id := (SELECT owner_id FROM public.listings WHERE id::text = NEW.listing_id);
    NEW.contact_shared := false; NEW.buyer_confirmed_sale := false; NEW.buyer_confirmed_at := NULL;
    NEW.created_at := now();
  ELSE
    NEW.id := OLD.id; NEW.listing_id := OLD.listing_id; NEW.buyer_id := OLD.buyer_id;
    NEW.seller_id := OLD.seller_id; NEW.created_at := OLD.created_at;
    NEW.listing_title := OLD.listing_title; NEW.contact_name := OLD.contact_name;
    IF OLD.seller_id IS DISTINCT FROM auth.uid() THEN NEW.contact_shared := OLD.contact_shared; END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_conversations ON public.conversations;
CREATE TRIGGER trg_guard_conversations BEFORE INSERT OR UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.guard_conversations();

-- Impossible d'écrire au nom d'un autre ni d'imiter un message du site.
CREATE OR REPLACE FUNCTION public.guard_messages()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;
  IF length(NEW.text) > 5000 THEN RAISE EXCEPTION 'MESSAGE_TROP_LONG'; END IF;
  NEW.created_at := now();
  IF NEW.from_role = 'system' AND EXISTS (
    SELECT 1 FROM public.conversations WHERE id = NEW.conversation_id AND seller_id = auth.uid()) THEN
    NEW.sender_id := NULL;
  ELSE
    NEW.from_role := 'me'; NEW.sender_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_messages ON public.messages;
CREATE TRIGGER trg_guard_messages BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.guard_messages();

-- ── 4. Professionnels : le badge "Vérifié" vient uniquement de l'admin ──
CREATE OR REPLACE FUNCTION public.guard_pros()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') OR public.is_admin() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.owner_id := auth.uid(); NEW.verified := false; NEW.rating := 0; NEW.reviews := 0;
    NEW.google_rating := NULL; NEW.suspended := false; NEW.suspended_at := NULL;
    NEW.suspended_reason := NULL; NEW.commission_reminder_count := 0;
    NEW.commission_reminder_last_sent_at := NULL; NEW.created_at := now();
  ELSE
    NEW.id := OLD.id; NEW.owner_id := OLD.owner_id; NEW.rating := OLD.rating; NEW.reviews := OLD.reviews;
    NEW.google_rating := OLD.google_rating; NEW.suspended := OLD.suspended;
    NEW.suspended_at := OLD.suspended_at; NEW.suspended_reason := OLD.suspended_reason;
    NEW.commission_reminder_count := OLD.commission_reminder_count;
    NEW.commission_reminder_last_sent_at := OLD.commission_reminder_last_sent_at;
    NEW.created_at := OLD.created_at;
    -- Une fiche vérifiée qui change d'identité ou d'activité repasse en vérification.
    NEW.verified := OLD.verified AND NEW.name = OLD.name AND NEW.siret = OLD.siret AND NEW.job = OLD.job;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_protect_pro_admin_fields ON public.pros;
DROP TRIGGER IF EXISTS trg_guard_pros ON public.pros;
CREATE TRIGGER trg_guard_pros BEFORE INSERT OR UPDATE ON public.pros
  FOR EACH ROW EXECUTE FUNCTION public.guard_pros();
DROP POLICY IF EXISTS "pros_insert" ON public.pros;
CREATE POLICY "pros_insert" ON public.pros FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());

-- ── 5. Profils ───────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.guard_profiles()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') OR public.is_admin() THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.role := 'user'; NEW.email_verified := false; NEW.created_at := now();
  ELSE
    NEW.id := OLD.id; NEW.role := OLD.role; NEW.email_verified := OLD.email_verified;
    NEW.created_at := OLD.created_at;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_protect_profile_role ON public.profiles;
DROP TRIGGER IF EXISTS trg_guard_profiles ON public.profiles;
CREATE TRIGGER trg_guard_profiles BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profiles();

-- La vue publique ne permet plus de télécharger la liste des membres : on ne
-- voit que les vendeurs ayant une annonce active et ses propres contacts, le
-- nom de famille étant réservé à ces derniers. "role" est neutralisé.
DROP VIEW IF EXISTS public.profiles_public;
CREATE VIEW public.profiles_public AS
  SELECT p.id, p.prenom,
         CASE WHEN r.proche THEN p.nom ELSE '' END AS nom,
         p.photo, 'user'::text AS role, p.created_at, p.email_verified
  FROM public.profiles p
  CROSS JOIN LATERAL (SELECT COALESCE(p.id = auth.uid(), false) OR public.is_admin() OR EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE (c.buyer_id = p.id AND c.seller_id = auth.uid())
       OR (c.seller_id = p.id AND c.buyer_id = auth.uid())) AS proche) r
  WHERE r.proche OR EXISTS (
    SELECT 1 FROM public.listings l WHERE l.owner_id = p.id AND l.status = 'active');
REVOKE ALL ON public.profiles_public FROM anon, authenticated;
GRANT SELECT ON public.profiles_public TO anon, authenticated;

-- ── 6. Avis, signalements, demandes : rien ne naît déjà validé ───
CREATE OR REPLACE FUNCTION public.guard_pending()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    NEW.status := 'pending'; NEW.created_at := now();
    IF length(to_jsonb(NEW)::text) > 12000 THEN RAISE EXCEPTION 'CONTENU_TROP_LONG'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_pending ON public.avis;
CREATE TRIGGER trg_guard_pending BEFORE INSERT ON public.avis
  FOR EACH ROW EXECUTE FUNCTION public.guard_pending();
DROP TRIGGER IF EXISTS trg_guard_pending ON public.signalements;
CREATE TRIGGER trg_guard_pending BEFORE INSERT ON public.signalements
  FOR EACH ROW EXECUTE FUNCTION public.guard_pending();

CREATE OR REPLACE FUNCTION public.guard_boost_requests()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.listings WHERE id = NEW.listing_id AND owner_id = auth.uid()) THEN
    RAISE EXCEPTION 'ANNONCE_NON_AUTORISEE';
  END IF;
  NEW.status := 'pending'; NEW.confirmed_at := NULL; NEW.created_at := now();
  NEW.amount_eur := CASE NEW.duration_days WHEN 7 THEN 9 ELSE 19 END; -- cf BOOST_PRICES
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_boost_requests ON public.boost_requests;
CREATE TRIGGER trg_guard_boost_requests BEFORE INSERT ON public.boost_requests
  FOR EACH ROW EXECUTE FUNCTION public.guard_boost_requests();

-- Montants recalculés ici, jamais repris du navigateur (cf COMMISSION_* dans sa-shared.js).
CREATE OR REPLACE FUNCTION public.guard_commission_claims()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;
  IF NEW.contract_amount < 80 THEN RAISE EXCEPTION 'MONTANT_INVALIDE'; END IF;
  IF split_part(NEW.invoice_path, '/', 1) <> auth.uid()::text
     OR split_part(NEW.payment_proof_path, '/', 1) <> auth.uid()::text THEN
    RAISE EXCEPTION 'FICHIER_NON_AUTORISE';
  END IF;
  IF NEW.invoice_path !~ '^[0-9a-f-]+/[A-Za-z0-9._-]+$' OR NEW.payment_proof_path !~ '^[0-9a-f-]+/[A-Za-z0-9._-]+$'
     OR NEW.pro_id !~ '^[A-Za-z0-9-]{1,64}$' THEN
    RAISE EXCEPTION 'RECLAMATION_INVALIDE';
  END IF;
  NEW.status := 'pending'; NEW.reviewed_at := NULL; NEW.created_at := now();
  NEW.pro_commission_received := false; NEW.pro_commission_received_at := NULL; NEW.pro_payment_due_at := NULL;
  NEW.pro_commission_amount := round(NEW.contract_amount * 0.13, 2);
  NEW.reward_amount := round(NEW.contract_amount * CASE WHEN NEW.contract_amount >= 10000 THEN 0.08 ELSE 0.05 END, 2);
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_commission_claims ON public.commission_claims;
CREATE TRIGGER trg_guard_commission_claims BEFORE INSERT ON public.commission_claims
  FOR EACH ROW EXECUTE FUNCTION public.guard_commission_claims();

-- Formulaires publics : taille et format bornés.
CREATE OR REPLACE FUNCTION public.guard_public_forms()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE mail text := COALESCE(to_jsonb(NEW)->>'email', to_jsonb(NEW)->>'sender_email', '');
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF mail !~* '^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$' OR length(mail) > 254 THEN RAISE EXCEPTION 'EMAIL_INVALIDE'; END IF;
    IF length(to_jsonb(NEW)::text) > 8000 THEN RAISE EXCEPTION 'CONTENU_TROP_LONG'; END IF;
    NEW.created_at := now();
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_public_forms ON public.leads;
CREATE TRIGGER trg_guard_public_forms BEFORE INSERT ON public.leads
  FOR EACH ROW EXECUTE FUNCTION public.guard_public_forms();
DROP TRIGGER IF EXISTS trg_guard_public_forms ON public.pro_contacts;
CREATE TRIGGER trg_guard_public_forms BEFORE INSERT ON public.pro_contacts
  FOR EACH ROW EXECUTE FUNCTION public.guard_public_forms();

-- ── 7. Documents personnels (table créée à la main dans Supabase) ──
DO $$
DECLARE p record;
BEGIN
  IF to_regclass('public.user_documents') IS NULL THEN RETURN; END IF;
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_documents' LOOP
    EXECUTE format('DROP POLICY %I ON public.user_documents', p.policyname);
  END LOOP;
  EXECUTE 'ALTER TABLE public.user_documents ENABLE ROW LEVEL SECURITY';
  EXECUTE 'CREATE POLICY "user_documents_own" ON public.user_documents FOR ALL TO authenticated
           USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())';
END $$;

-- ── 8. Fonctions à droits élevés : chemin de recherche figé ──────
DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p
           WHERE p.pronamespace = 'public'::regnamespace AND p.prosecdef AND p.proconfig IS NULL
             AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', f.sig);
  END LOOP;
END $$;

-- ── 9. Compléments appliqués en ligne le 2026-12-31 ─────────────
DROP POLICY IF EXISTS "avis_select_admin" ON public.avis;
DROP POLICY IF EXISTS "avis_update_admin" ON public.avis;
CREATE POLICY "avis_select_admin" ON public.avis FOR SELECT USING (public.is_admin());
CREATE POLICY "avis_update_admin" ON public.avis FOR UPDATE USING (public.is_admin());
DROP POLICY IF EXISTS "upload_auth" ON storage.objects;
CREATE POLICY "upload_auth" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'listings-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
REVOKE EXECUTE ON FUNCTION public.handle_new_user(), public.protect_featured_until(), public.protect_pro_admin_fields(), public.protect_profile_role(), public.split_listing_private(), public.sync_email_verified() FROM PUBLIC, anon, authenticated;
ALTER FUNCTION public.check_message_contact_info() SET search_path = public, pg_temp;

COMMIT;

-- ── Contrôle : toutes les lignes doivent afficher OK ─────────────
SELECT 'Coordonnées retirées des annonces publiques' AS controle,
       CASE WHEN EXISTS (SELECT 1 FROM public.listings WHERE adresse <> '' OR contact_nom <> '' OR contact_email <> '' OR contact_tel <> '')
            THEN 'PROBLEME' ELSE 'OK' END AS resultat
UNION ALL
SELECT 'Protection par ligne active sur toutes les tables',
       COALESCE('PROBLEME : ' || string_agg(c.relname, ', '), 'OK')
FROM pg_class c WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND NOT c.relrowsecurity
UNION ALL
SELECT 'Comptes administrateurs (doit être le vôtre uniquement)',
       COALESCE(string_agg(email, ', '), 'aucun') FROM public.profiles WHERE role = 'admin'
UNION ALL
SELECT 'Fiches pro déjà marquées vérifiées (à contrôler)',
       COALESCE(string_agg(name, ', '), 'aucune') FROM public.pros WHERE verified
UNION ALL
SELECT 'Règles d''accès inconnues (à envoyer à Claude si ce n''est pas OK)',
       COALESCE(string_agg(tablename || '.' || policyname || ' [' || cmd || '] ' || COALESCE(qual, with_check, ''), ' | '), 'OK')
FROM pg_policies WHERE schemaname = 'public' AND policyname NOT IN (
  'avis_insert', 'avis_select', 'avis_select_admin', 'avis_update_admin', 'boost_requests_insert', 'boost_requests_select_admin', 'boost_requests_select_own', 'boost_requests_update_admin', 'commission_claims_insert', 'commission_claims_select_admin', 'commission_claims_select_own', 'commission_claims_update_admin', 'convos_insert', 'convos_select', 'convos_update', 'favorites_delete', 'favorites_insert', 'favorites_select', 'leads_insert', 'listing_private_select', 'listings_delete', 'listings_insert', 'listings_select', 'listings_update', 'messages_insert', 'messages_select', 'pro_contacts_insert', 'pro_contacts_select_admin', 'profiles_insert', 'profiles_select', 'profiles_update', 'pros_insert', 'pros_select', 'pros_update', 'saved_searches_delete', 'saved_searches_insert', 'saved_searches_select', 'saved_searches_update', 'signalements_insert', 'signalements_select_admin', 'signalements_update_admin', 'user_documents_own')
UNION ALL
SELECT 'Règles du stockage de fichiers (à envoyer à Claude)',
       COALESCE(string_agg(policyname || ' [' || cmd || '] ' || COALESCE(qual, with_check, ''), ' | '), 'aucune')
FROM pg_policies WHERE schemaname = 'storage';
