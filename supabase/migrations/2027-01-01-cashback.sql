-- Cashback : la moitié de la commission revient au particulier qui déclare son contrat.
CREATE OR REPLACE FUNCTION public.guard_commission_claims()
RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;
  IF NEW.contract_amount IS NULL OR NEW.contract_amount < 3000 OR NEW.contract_amount > 10000000 THEN RAISE EXCEPTION 'MONTANT_INVALIDE'; END IF;
  IF EXISTS (SELECT 1 FROM public.pros WHERE id::text = NEW.pro_id AND job ~* 'nota(ire|rial)|diagnosti') THEN
    RAISE EXCEPTION 'PRO_EXEMPTE';
  END IF;
  IF split_part(NEW.invoice_path, '/', 1) IS DISTINCT FROM auth.uid()::text THEN
    RAISE EXCEPTION 'FICHIER_NON_AUTORISE';
  END IF;
  IF NEW.invoice_path !~ '^[0-9a-f-]+/[A-Za-z0-9._-]+$' OR NEW.pro_id !~ '^[A-Za-z0-9-]{1,64}$' THEN
    RAISE EXCEPTION 'RECLAMATION_INVALIDE';
  END IF;
  NEW.iban := upper(regexp_replace(coalesce(NEW.iban, ''), '\s', '', 'g'));
  NEW.iban_holder_name := left(btrim(coalesce(NEW.iban_holder_name, '')), 120);
  IF NEW.iban !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$' OR NEW.iban_holder_name = '' THEN RAISE EXCEPTION 'IBAN_INVALIDE'; END IF;
  NEW.payment_proof_path := NULL;
  NEW.status := 'pending'; NEW.reviewed_at := NULL; NEW.created_at := now();
  NEW.pro_commission_received := false; NEW.pro_commission_received_at := NULL; NEW.pro_payment_due_at := NULL;
  NEW.pro_commission_amount := LEAST(1500, round(NEW.contract_amount * 0.03, 2));
  NEW.reward_amount := round(NEW.pro_commission_amount / 2, 2);
  RETURN NEW;
END;
$$;
