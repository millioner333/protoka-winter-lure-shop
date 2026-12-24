ALTER TABLE public.telegram_sessions ADD COLUMN legal_version text, ADD COLUMN offer_accepted_at timestamptz, ADD COLUMN privacy_accepted_at timestamptz, ADD COLUMN reminders_opt_in boolean NOT NULL DEFAULT false, ADD COLUMN reminder_request_id uuid;
CREATE TABLE public.telegram_consents (chat_id bigint NOT NULL, update_id bigint NOT NULL, document_version text NOT NULL, kind text NOT NULL CHECK(kind IN ('offer','privacy','reminders')), accepted boolean NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(chat_id,update_id,kind));
GRANT ALL ON public.telegram_consents TO service_role;
REVOKE ALL ON public.telegram_consents FROM anon, authenticated;
ALTER TABLE public.telegram_consents ENABLE ROW LEVEL SECURITY;
CREATE INDEX telegram_consents_chat_version_idx ON public.telegram_consents(chat_id,document_version,kind);
CREATE TABLE public.telegram_reminders (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), request_id uuid NOT NULL REFERENCES public.contact_requests(id) ON DELETE CASCADE, chat_id bigint NOT NULL, ordinal smallint NOT NULL CHECK(ordinal BETWEEN 1 AND 3), due_at timestamptz NOT NULL, status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','sending','sent','failed','cancelled')), claimed_at timestamptz, sent_at timestamptz, UNIQUE(request_id,ordinal));
GRANT ALL ON public.telegram_reminders TO service_role;
REVOKE ALL ON public.telegram_reminders FROM anon, authenticated;
ALTER TABLE public.telegram_reminders ENABLE ROW LEVEL SECURITY;
CREATE INDEX telegram_reminders_due_idx ON public.telegram_reminders(due_at,id) WHERE status='queued';
CREATE INDEX telegram_reminders_chat_idx ON public.telegram_reminders(chat_id,status);
CREATE INDEX telegram_reminders_request_idx ON public.telegram_reminders(request_id);
CREATE OR REPLACE FUNCTION public.apply_telegram_consent_step(p_chat_id bigint,p_update_id bigint,p_expected bigint,p_event text,p_version text,p_step text,p_name text,p_phone text,p_product text,p_reply text,p_support text DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO public AS $$
DECLARE s public.telegram_sessions; u public.telegram_updates; result jsonb; rid uuid;
BEGIN
 IF p_version IS NULL OR length(p_version)>80 THEN RAISE EXCEPTION 'Invalid document version'; END IF;
 INSERT INTO public.telegram_sessions(chat_id) VALUES(p_chat_id) ON CONFLICT DO NOTHING;
 SELECT * INTO s FROM public.telegram_sessions WHERE chat_id=p_chat_id FOR UPDATE;
 SELECT * INTO u FROM public.telegram_updates WHERE update_id=p_update_id;
 IF FOUND THEN IF u.chat_id<>p_chat_id THEN RAISE EXCEPTION 'Update mismatch'; END IF; RETURN to_jsonb(u); END IF;
 IF p_update_id<=s.last_update_id THEN RETURN jsonb_build_object('ignored',true); END IF;
 IF s.last_update_id<>p_expected THEN RETURN jsonb_build_object('conflict',true); END IF;
 IF p_event='reset' THEN
   IF p_step<>'offer' OR p_product IS NOT NULL OR p_name<>'' OR p_phone<>'' THEN RAISE EXCEPTION 'Invalid reset'; END IF;
   UPDATE public.telegram_sessions SET legal_version=p_version,offer_accepted_at=NULL,privacy_accepted_at=NULL,reminders_opt_in=false,reminder_request_id=NULL WHERE chat_id=p_chat_id;
   UPDATE public.telegram_reminders SET status='cancelled' WHERE chat_id=p_chat_id AND status IN ('queued','sending');
 ELSIF p_event IN ('stop','cancel') THEN
   IF p_product IS NOT NULL THEN RAISE EXCEPTION 'Invalid stop'; END IF;
   UPDATE public.telegram_sessions SET reminders_opt_in=false WHERE chat_id=p_chat_id;
   UPDATE public.telegram_reminders SET status='cancelled' WHERE chat_id=p_chat_id AND status IN ('queued','sending');
 ELSIF p_event='support' THEN
   IF p_product IS NOT NULL OR p_support IS NULL OR length(p_support)>1000 THEN RAISE EXCEPTION 'Invalid support'; END IF;
 ELSIF p_event='offer' THEN
   IF s.step<>'offer' OR s.legal_version IS DISTINCT FROM p_version OR p_step<>'privacy' THEN RAISE EXCEPTION 'Invalid offer transition'; END IF;
   UPDATE public.telegram_sessions SET offer_accepted_at=now() WHERE chat_id=p_chat_id;
   INSERT INTO public.telegram_consents(chat_id,update_id,document_version,kind,accepted) VALUES(p_chat_id,p_update_id,p_version,'offer',true);
 ELSIF p_event='privacy' THEN
   IF s.step<>'privacy' OR s.offer_accepted_at IS NULL OR s.legal_version IS DISTINCT FROM p_version OR p_step<>'reminders' THEN RAISE EXCEPTION 'Invalid privacy transition'; END IF;
   UPDATE public.telegram_sessions SET privacy_accepted_at=now() WHERE chat_id=p_chat_id;
   INSERT INTO public.telegram_consents(chat_id,update_id,document_version,kind,accepted) VALUES(p_chat_id,p_update_id,p_version,'privacy',true);
 ELSIF p_event IN ('reminders_yes','reminders_no') THEN
   IF s.step<>'reminders' OR s.offer_accepted_at IS NULL OR s.privacy_accepted_at IS NULL OR s.legal_version IS DISTINCT FROM p_version OR p_step<>'name' THEN RAISE EXCEPTION 'Invalid reminders transition'; END IF;
   UPDATE public.telegram_sessions SET reminders_opt_in=(p_event='reminders_yes') WHERE chat_id=p_chat_id;
   INSERT INTO public.telegram_consents(chat_id,update_id,document_version,kind,accepted) VALUES(p_chat_id,p_update_id,p_version,'reminders',p_event='reminders_yes');
 ELSIF p_event='form' THEN
   IF s.legal_version IS DISTINCT FROM p_version OR s.offer_accepted_at IS NULL OR s.privacy_accepted_at IS NULL THEN RAISE EXCEPTION 'Consent required'; END IF;
   IF NOT ((s.step='name' AND p_step='phone') OR (s.step='phone' AND p_step='product') OR (s.step='product' AND p_step='done' AND p_product IS NOT NULL)) THEN RAISE EXCEPTION 'Invalid form transition'; END IF;
 ELSIF p_event='stay' THEN
   IF p_step<>s.step OR p_name<>s.customer_name OR p_phone<>s.phone OR p_product IS NOT NULL THEN RAISE EXCEPTION 'Invalid unchanged step'; END IF;
 ELSE RAISE EXCEPTION 'Unknown event'; END IF;
 IF p_event NOT IN ('form') AND p_product IS NOT NULL THEN RAISE EXCEPTION 'Invalid product'; END IF;
 result := public.apply_telegram_step(p_chat_id,p_update_id,p_expected,p_step,p_name,p_phone,p_product,p_reply);
 IF p_event='support' THEN
   UPDATE public.telegram_updates SET owner_text='Обращение клиента · Протока' || E'\nЧат: ' || p_chat_id || E'\n' || p_support WHERE update_id=p_update_id RETURNING * INTO u;
   result := to_jsonb(u);
 END IF;
 IF p_product IS NOT NULL THEN
   rid := (result->>'request_id')::uuid;
   UPDATE public.telegram_sessions SET reminder_request_id=rid WHERE chat_id=p_chat_id;
   IF s.reminders_opt_in THEN
     INSERT INTO public.telegram_reminders(request_id,chat_id,ordinal,due_at) SELECT rid,p_chat_id,n,now()+make_interval(mins=>5*n) FROM generate_series(1,3) n ON CONFLICT DO NOTHING;
   END IF;
 END IF;
 RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.apply_telegram_consent_step(bigint,bigint,bigint,text,text,text,text,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_telegram_consent_step(bigint,bigint,bigint,text,text,text,text,text,text,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.claim_telegram_reminders(p_limit integer DEFAULT 4) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path TO public AS $$
DECLARE jobs jsonb;
BEGIN
 UPDATE public.telegram_reminders SET status='failed' WHERE status='sending' AND claimed_at<now()-interval '5 minutes';
 WITH candidates AS (
   SELECT r.id FROM public.telegram_reminders r JOIN public.telegram_sessions s ON s.chat_id=r.chat_id
   WHERE r.status='queued' AND r.due_at<=now() AND s.reminders_opt_in AND s.reminder_request_id=r.request_id
   AND NOT EXISTS(SELECT 1 FROM public.telegram_reminders earlier WHERE earlier.chat_id=r.chat_id AND earlier.status IN ('queued','sending') AND (earlier.due_at,earlier.id)<(r.due_at,r.id))
   ORDER BY r.due_at,r.id LIMIT LEAST(GREATEST(p_limit,1),4) FOR UPDATE OF r SKIP LOCKED
 ), claimed AS (UPDATE public.telegram_reminders SET status='sending',claimed_at=now() WHERE id IN (SELECT id FROM candidates) RETURNING id,chat_id,ordinal,request_id)
 SELECT COALESCE(jsonb_agg(to_jsonb(claimed)),'[]'::jsonb) INTO jobs FROM claimed;
 RETURN jobs;
END; $$;
REVOKE ALL ON FUNCTION public.claim_telegram_reminders(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_telegram_reminders(integer) TO service_role;
CREATE OR REPLACE FUNCTION public.telegram_reminder_is_active(p_id uuid) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path TO public AS $$
 SELECT EXISTS(SELECT 1 FROM public.telegram_reminders r JOIN public.telegram_sessions s ON s.chat_id=r.chat_id WHERE r.id=p_id AND r.status='sending' AND s.reminders_opt_in AND s.reminder_request_id=r.request_id);
$$;
REVOKE ALL ON FUNCTION public.telegram_reminder_is_active(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_reminder_is_active(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.finish_telegram_reminder(p_id uuid,p_sent boolean) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path TO public AS $$
 UPDATE public.telegram_reminders SET status=CASE WHEN p_sent THEN 'sent' ELSE 'failed' END,sent_at=CASE WHEN p_sent THEN now() ELSE NULL END WHERE id=p_id AND status='sending';
$$;
REVOKE ALL ON FUNCTION public.finish_telegram_reminder(uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_telegram_reminder(uuid,boolean) TO service_role;