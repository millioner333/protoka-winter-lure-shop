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
   IF s.step<>'reminders' OR s.offer_accepted_at IS NULL OR s.privacy_accepted_at IS NULL OR s.legal_version IS DISTINCT FROM p_version OR p_step<>'captcha' THEN RAISE EXCEPTION 'Invalid reminders transition'; END IF;
   UPDATE public.telegram_sessions SET reminders_opt_in=(p_event='reminders_yes') WHERE chat_id=p_chat_id;
   INSERT INTO public.telegram_consents(chat_id,update_id,document_version,kind,accepted) VALUES(p_chat_id,p_update_id,p_version,'reminders',p_event='reminders_yes');
 ELSIF p_event='captcha' THEN
   IF s.step<>'captcha' OR s.offer_accepted_at IS NULL OR s.privacy_accepted_at IS NULL OR s.legal_version IS DISTINCT FROM p_version OR p_step<>'name' OR p_name<>'' OR p_phone<>'' THEN RAISE EXCEPTION 'Invalid captcha transition'; END IF;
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

CREATE INDEX IF NOT EXISTS telegram_updates_created_idx ON public.telegram_updates(created_at);
CREATE INDEX IF NOT EXISTS telegram_consents_created_idx ON public.telegram_consents(created_at);
CREATE INDEX IF NOT EXISTS telegram_sessions_updated_idx ON public.telegram_sessions(updated_at);
CREATE INDEX IF NOT EXISTS order_requests_created_idx ON public.order_requests(created_at);

CREATE OR REPLACE FUNCTION public.purge_expired_requests() RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path TO public AS $$
DECLARE cutoff timestamptz := now() - interval '3 days';
BEGIN
 DELETE FROM public.contact_requests WHERE created_at < cutoff;
 DELETE FROM public.order_requests WHERE created_at < cutoff;
 DELETE FROM public.telegram_updates WHERE created_at < cutoff;
 DELETE FROM public.telegram_consents WHERE created_at < cutoff;
 DELETE FROM public.telegram_sessions WHERE updated_at < cutoff;
END; $$;
REVOKE ALL ON FUNCTION public.purge_expired_requests() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_requests() TO service_role;

CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('purge-expired-requests', '17 * * * *', $job$SELECT public.purge_expired_requests()$job$);