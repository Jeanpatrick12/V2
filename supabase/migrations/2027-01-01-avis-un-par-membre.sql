-- Un seul avis par membre et par annonce ou professionnel.
-- L'auteur est noté dans une table à part, lisible seulement par les administrateurs :
-- la table avis est lue par tout le monde et ne doit pas contenir l'identité du compte.
-- Un avis refusé ne compte plus : le membre peut en écrire un autre.
CREATE TABLE IF NOT EXISTS public.avis_auteurs (
  avis_id   uuid PRIMARY KEY REFERENCES public.avis(id) ON DELETE CASCADE,
  user_id   uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_id text NOT NULL,
  email     text,
  UNIQUE (user_id, target_id)
);
ALTER TABLE public.avis_auteurs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.avis_auteurs FROM anon, authenticated;
GRANT SELECT ON public.avis_auteurs TO authenticated;
DROP POLICY IF EXISTS "avis_auteurs_select_admin" ON public.avis_auteurs;
CREATE POLICY "avis_auteurs_select_admin" ON public.avis_auteurs FOR SELECT TO authenticated USING (public.is_admin());

CREATE OR REPLACE FUNCTION public.avis_un_par_membre() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid := auth.uid();
BEGIN
  IF uid IS NULL THEN RETURN NEW; END IF; -- ajout fait par l'équipe, hors du site
  DELETE FROM public.avis_auteurs a USING public.avis v
    WHERE v.id = a.avis_id AND a.user_id = uid AND a.target_id = COALESCE(NEW.target_id, '') AND v.status = 'rejected';
  BEGIN
    INSERT INTO public.avis_auteurs (avis_id, user_id, target_id, email)
    VALUES (NEW.id, uid, COALESCE(NEW.target_id, ''), (SELECT u.email FROM auth.users u WHERE u.id = uid));
  EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'AVIS_DEJA_LAISSE';
  END;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.avis_un_par_membre() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_avis_un_par_membre ON public.avis;
CREATE TRIGGER trg_avis_un_par_membre AFTER INSERT ON public.avis
  FOR EACH ROW EXECUTE FUNCTION public.avis_un_par_membre();

-- Pour prévenir le membre avant qu'il écrive. Ne répond que sur son propre compte.
CREATE OR REPLACE FUNCTION public.avis_deja_laisse(cible text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.avis_auteurs a JOIN public.avis v ON v.id = a.avis_id
    WHERE a.user_id = auth.uid() AND a.target_id = cible AND v.status <> 'rejected');
$$;
REVOKE ALL ON FUNCTION public.avis_deja_laisse(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.avis_deja_laisse(text) TO authenticated;
