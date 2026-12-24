CREATE TABLE public.max_sessions (
  user_id bigint PRIMARY KEY,
  step text NOT NULL DEFAULT 'offer',
  customer_name text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  last_update_key text NOT NULL DEFAULT '',
  last_update_at bigint NOT NULL DEFAULT 0,
  legal_version text,
  offer_accepted_at timestamptz,
  privacy_accepted_at timestamptz,
  reminders_opt_in boolean NOT NULL DEFAULT false,
  reminder_request_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.max_sessions TO service_role;
REVOKE ALL ON public.max_sessions FROM anon, authenticated;
ALTER TABLE public.max_sessions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.max_updates (
  update_key text PRIMARY KEY,
  user_id bigint NOT NULL,
  update_at bigint NOT NULL,
  reply text NOT NULL,
  owner_text text,
  request_id uuid,
  reply_sent boolean NOT NULL DEFAULT false,
  owner_sent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX max_updates_user_idx ON public.max_updates(user_id, created_at DESC);
CREATE INDEX max_updates_created_idx ON public.max_updates(created_at);
GRANT ALL ON public.max_updates TO service_role;
REVOKE ALL ON public.max_updates FROM anon, authenticated;
ALTER TABLE public.max_updates ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.max_consents (
  user_id bigint NOT NULL,
  update_key text NOT NULL,
  document_version text NOT NULL,
  kind text NOT NULL CHECK(kind IN ('offer','privacy','reminders')),
  accepted boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(user_id,update_key,kind)
);
CREATE INDEX max_consents_user_version_idx ON public.max_consents(user_id,document_version,kind);
CREATE INDEX max_consents_created_idx ON public.max_consents(created_at);
GRANT ALL ON public.max_consents TO service_role;
REVOKE ALL ON public.max_consents FROM anon, authenticated;
ALTER TABLE public.max_consents ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.max_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.contact_requests(id) ON DELETE CASCADE,
  user_id bigint NOT NULL,
  ordinal smallint NOT NULL CHECK(ordinal >= 1),
  due_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','sending','sent','failed','cancelled')),
  claimed_at timestamptz,
  sent_at timestamptz,
  UNIQUE(request_id,ordinal)
);
CREATE INDEX max_reminders_due_idx ON public.max_reminders(due_at,id) WHERE status='queued';
CREATE INDEX max_reminders_user_idx ON public.max_reminders(user_id,status);
CREATE INDEX max_reminders_request_idx ON public.max_reminders(request_id);
GRANT ALL ON public.max_reminders TO service_role;
REVOKE ALL ON public.max_reminders FROM anon, authenticated;
ALTER TABLE public.max_reminders ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.apply_max_step(p_user_id bigint,p_update_key text,p_update_at bigint,p_expected_key text,p_step text,p_name text,p_phone text,p_product text,p_reply text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO public AS $$
DECLARE s public.max_sessions; u public.max_updates; rid uuid; owner_message text;
BEGIN
 IF length(p_update_key)<1 OR length(p_update_key)>240 OR p_update_at<0 THEN RAISE EXCEPTION 'Invalid update'; END IF;
 INSERT INTO public.max_sessions(user_id) VALUES(p_user_id) ON CONFLICT DO NOTHING;
 SELECT * INTO s FROM public.max_sessions WHERE user_id=p_user_id FOR UPDATE;
 SELECT * INTO u FROM public.max_updates WHERE update_key=p_update_key;
 IF FOUND THEN
   IF u.user_id<>p_user_id THEN RAISE EXCEPTION 'Update mismatch'; END IF;
   RETURN to_jsonb(u);
 END IF;
 IF p_update_at<s.last_update_at THEN RETURN jsonb_build_object('ignored',true); END IF;
 IF s.last_update_key<>p_expected_key THEN RETURN jsonb_build_object('conflict',true); END IF;
 IF p_product IS NOT NULL THEN
   rid := gen_random_uuid();
   INSERT INTO public.contact_requests(id,customer_name,phone,message) VALUES(rid,p_name,p_phone,'MAX · Интересующий продукт: ' || p_product);
   owner_message := 'Новая заявка из MAX · Протока' || E'\n№ ' || rid || E'\nИмя: ' || p_name || E'\nТелефон: ' || p_phone || E'\nПродукт: ' || p_product;
 END IF;
 UPDATE public.max_sessions SET step=p_step,customer_name=p_name,phone=p_phone,last_update_key=p_update_key,last_update_at=p_update_at,updated_at=now() WHERE user_id=p_user_id;
 INSERT INTO public.max_updates(update_key,user_id,update_at,reply,owner_text,request_id) VALUES(p_update_key,p_user_id,p_update_at,p_reply,owner_message,rid) RETURNING * INTO u;
 RETURN to_jsonb(u);
END; $$;
REVOKE ALL ON FUNCTION public.apply_max_step(bigint,text,bigint,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_max_step(bigint,text,bigint,text,text,text,text,text,text) TO service_role;

CREATE FUNCTION public.apply_max_consent_step(p_user_id bigint,p_update_key text,p_update_at bigint,p_expected_key text,p_event text,p_version text,p_step text,p_name text,p_phone text,p_product text,p_reply text,p_support text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO public AS $$
DECLARE s public.max_sessions; u public.max_updates; result jsonb; rid uuid;
BEGIN
 IF p_version IS NULL OR length(p_version)>80 THEN RAISE EXCEPTION 'Invalid document version'; END IF;
 INSERT INTO public.max_sessions(user_id) VALUES(p_user_id) ON CONFLICT DO NOTHING;
 SELECT * INTO s FROM public.max_sessions WHERE user_id=p_user_id FOR UPDATE;
 SELECT * INTO u FROM public.max_updates WHERE update_key=p_update_key;
 IF FOUND THEN IF u.user_id<>p_user_id THEN RAISE EXCEPTION 'Update mismatch'; END IF; RETURN to_jsonb(u); END IF;
 IF p_update_at<s.last_update_at THEN RETURN jsonb_build_object('ignored',true); END IF;
 IF s.last_update_key<>p_expected_key THEN RETURN jsonb_build_object('conflict',true); END IF;
 IF p_event='reset' THEN
   IF p_step<>'offer' OR p_product IS NOT NULL OR p_name<>'' OR p_phone<>'' THEN RAISE EXCEPTION 'Invalid reset'; END IF;
   UPDATE public.max_sessions SET legal_version=p_version,offer_accepted_at=NULL,privacy_accepted_at=NULL,reminders_opt_in=false,reminder_request_id=NULL WHERE user_id=p_user_id;
   UPDATE public.max_reminders SET status='cancelled' WHERE user_id=p_user_id AND status IN ('queued','sending');
 ELSIF p_event IN ('stop','cancel') THEN
   IF p_product IS NOT NULL THEN RAISE EXCEPTION 'Invalid stop'; END IF;
   UPDATE public.max_sessions SET reminders_opt_in=false WHERE user_id=p_user_id;
   UPDATE public.max_reminders SET status='cancelled' WHERE user_id=p_user_id AND status IN ('queued','sending');
 ELSIF p_event='support' THEN
   IF p_product IS NOT NULL OR p_support IS NULL OR length(p_support)>1000 THEN RAISE EXCEPTION 'Invalid support'; END IF;
 ELSIF p_event='offer' THEN
   IF s.step<>'offer' OR s.legal_version IS DISTINCT FROM p_version OR p_step<>'privacy' THEN RAISE EXCEPTION 'Invalid offer transition'; END IF;
   UPDATE public.max_sessions SET offer_accepted_at=now() WHERE user_id=p_user_id;
   INSERT INTO public.max_consents(user_id,update_key,document_version,kind,accepted) VALUES(p_user_id,p_update_key,p_version,'offer',true);
 ELSIF p_event='privacy' THEN
   IF s.step<>'privacy' OR s.offer_accepted_at IS NULL OR s.legal_version IS DISTINCT FROM p_version OR p_step<>'reminders' THEN RAISE EXCEPTION 'Invalid privacy transition'; END IF;
   UPDATE public.max_sessions SET privacy_accepted_at=now() WHERE user_id=p_user_id;
   INSERT INTO public.max_consents(user_id,update_key,document_version,kind,accepted) VALUES(p_user_id,p_update_key,p_version,'privacy',true);
 ELSIF p_event IN ('reminders_yes','reminders_no') THEN
   IF s.step<>'reminders' OR s.offer_accepted_at IS NULL OR s.privacy_accepted_at IS NULL OR s.legal_version IS DISTINCT FROM p_version OR p_step<>'captcha' THEN RAISE EXCEPTION 'Invalid reminders transition'; END IF;
   UPDATE public.max_sessions SET reminders_opt_in=(p_event='reminders_yes') WHERE user_id=p_user_id;
   INSERT INTO public.max_consents(user_id,update_key,document_version,kind,accepted) VALUES(p_user_id,p_update_key,p_version,'reminders',p_event='reminders_yes');
 ELSIF p_event='captcha' THEN
   IF s.step<>'captcha' OR s.offer_accepted_at IS NULL OR s.privacy_accepted_at IS NULL OR s.legal_version IS DISTINCT FROM p_version OR p_step<>'name' OR p_name<>'' OR p_phone<>'' THEN RAISE EXCEPTION 'Invalid captcha transition'; END IF;
 ELSIF p_event='form' THEN
   IF s.legal_version IS DISTINCT FROM p_version OR s.offer_accepted_at IS NULL OR s.privacy_accepted_at IS NULL THEN RAISE EXCEPTION 'Consent required'; END IF;
   IF NOT ((s.step='name' AND p_step='phone') OR (s.step='phone' AND p_step='product') OR (s.step='product' AND p_step='done' AND p_product IS NOT NULL)) THEN RAISE EXCEPTION 'Invalid form transition'; END IF;
 ELSIF p_event='stay' THEN
   IF p_step<>s.step OR p_name<>s.customer_name OR p_phone<>s.phone OR p_product IS NOT NULL THEN RAISE EXCEPTION 'Invalid unchanged step'; END IF;
 ELSE RAISE EXCEPTION 'Unknown event'; END IF;
 IF p_event NOT IN ('form') AND p_product IS NOT NULL THEN RAISE EXCEPTION 'Invalid product'; END IF;
 result := public.apply_max_step(p_user_id,p_update_key,p_update_at,p_expected_key,p_step,p_name,p_phone,p_product,p_reply);
 IF p_event='support' THEN
   UPDATE public.max_updates SET owner_text='Обращение клиента MAX · Протока' || E'\nПользователь: ' || p_user_id || E'\n' || p_support WHERE update_key=p_update_key RETURNING * INTO u;
   result := to_jsonb(u);
 END IF;
 IF p_product IS NOT NULL THEN
   rid := (result->>'request_id')::uuid;
   UPDATE public.max_sessions SET reminder_request_id=rid WHERE user_id=p_user_id;
   IF s.reminders_opt_in THEN
     INSERT INTO public.max_reminders(request_id,user_id,ordinal,due_at) SELECT rid,p_user_id,n,now()+make_interval(mins=>5*n) FROM generate_series(1,3) n ON CONFLICT DO NOTHING;
   END IF;
 END IF;
 RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.apply_max_consent_step(bigint,text,bigint,text,text,text,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_max_consent_step(bigint,text,bigint,text,text,text,text,text,text,text,text,text) TO service_role;

CREATE FUNCTION public.claim_max_reminders(p_limit integer DEFAULT 4) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO public AS $$
DECLARE jobs jsonb;
BEGIN
 UPDATE public.max_reminders SET status='failed' WHERE status='sending' AND claimed_at<now()-interval '5 minutes';
 WITH candidates AS (
   SELECT r.id FROM public.max_reminders r JOIN public.max_sessions s ON s.user_id=r.user_id
   WHERE r.status='queued' AND r.due_at<=now() AND s.reminders_opt_in AND s.reminder_request_id=r.request_id
   AND NOT EXISTS(SELECT 1 FROM public.max_reminders earlier WHERE earlier.user_id=r.user_id AND earlier.status IN ('queued','sending') AND (earlier.due_at,earlier.id)<(r.due_at,r.id))
   ORDER BY r.due_at,r.id LIMIT LEAST(GREATEST(p_limit,1),4) FOR UPDATE OF r SKIP LOCKED
 ), claimed AS (UPDATE public.max_reminders SET status='sending',claimed_at=now() WHERE id IN (SELECT id FROM candidates) RETURNING id,user_id,ordinal,request_id)
 SELECT COALESCE(jsonb_agg(to_jsonb(claimed)),'[]'::jsonb) INTO jobs FROM claimed;
 RETURN jobs;
END; $$;
REVOKE ALL ON FUNCTION public.claim_max_reminders(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_max_reminders(integer) TO service_role;

CREATE FUNCTION public.max_reminder_is_active(p_id uuid) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path TO public AS $$
 SELECT EXISTS(SELECT 1 FROM public.max_reminders r JOIN public.max_sessions s ON s.user_id=r.user_id WHERE r.id=p_id AND r.status='sending' AND s.reminders_opt_in AND s.reminder_request_id=r.request_id);
$$;
REVOKE ALL ON FUNCTION public.max_reminder_is_active(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.max_reminder_is_active(uuid) TO service_role;

CREATE FUNCTION public.finish_max_reminder(p_id uuid,p_sent boolean) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path TO public AS $$
 UPDATE public.max_reminders SET status=CASE WHEN p_sent THEN 'sent' ELSE 'failed' END,sent_at=CASE WHEN p_sent THEN now() ELSE NULL END WHERE id=p_id AND status='sending';
$$;
REVOKE ALL ON FUNCTION public.finish_max_reminder(uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_max_reminder(uuid,boolean) TO service_role;

CREATE INDEX IF NOT EXISTS max_sessions_updated_idx ON public.max_sessions(updated_at);
CREATE OR REPLACE FUNCTION public.purge_expired_requests() RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path TO public AS $$
DECLARE cutoff timestamptz := now() - interval '3 days';
BEGIN
 DELETE FROM public.contact_requests WHERE created_at < cutoff;
 DELETE FROM public.order_requests WHERE created_at < cutoff;
 DELETE FROM public.telegram_updates WHERE created_at < cutoff;
 DELETE FROM public.telegram_consents WHERE created_at < cutoff;
 DELETE FROM public.telegram_sessions WHERE updated_at < cutoff;
 DELETE FROM public.max_updates WHERE created_at < cutoff;
 DELETE FROM public.max_consents WHERE created_at < cutoff;
 DELETE FROM public.max_sessions WHERE updated_at < cutoff;
END; $$;
REVOKE ALL ON FUNCTION public.purge_expired_requests() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_requests() TO service_role;