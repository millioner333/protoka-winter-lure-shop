CREATE TABLE public.telegram_sessions (chat_id bigint PRIMARY KEY, step text NOT NULL DEFAULT 'name', customer_name text NOT NULL DEFAULT '', phone text NOT NULL DEFAULT '', last_update_id bigint NOT NULL DEFAULT -1, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.telegram_sessions TO service_role;
ALTER TABLE public.telegram_sessions ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.telegram_updates (update_id bigint PRIMARY KEY, chat_id bigint NOT NULL, reply text NOT NULL, owner_text text, request_id uuid, reply_sent boolean NOT NULL DEFAULT false, owner_sent boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX telegram_updates_chat_idx ON public.telegram_updates(chat_id, created_at DESC);
GRANT ALL ON public.telegram_updates TO service_role;
ALTER TABLE public.telegram_updates ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.apply_telegram_step(p_chat_id bigint, p_update_id bigint, p_expected bigint, p_step text, p_name text, p_phone text, p_product text, p_reply text) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE s public.telegram_sessions; u public.telegram_updates; rid uuid; owner_message text;
BEGIN
 INSERT INTO public.telegram_sessions(chat_id) VALUES(p_chat_id) ON CONFLICT DO NOTHING;
 SELECT * INTO s FROM public.telegram_sessions WHERE chat_id=p_chat_id FOR UPDATE;
 SELECT * INTO u FROM public.telegram_updates WHERE update_id=p_update_id;
 IF FOUND THEN
   IF u.chat_id <> p_chat_id THEN RAISE EXCEPTION 'Update mismatch'; END IF;
   RETURN to_jsonb(u);
 END IF;
 IF p_update_id <= s.last_update_id THEN RETURN jsonb_build_object('ignored',true); END IF;
 IF s.last_update_id <> p_expected THEN RETURN jsonb_build_object('conflict',true); END IF;
 IF p_product IS NOT NULL THEN
   rid := gen_random_uuid();
   INSERT INTO public.contact_requests(id,customer_name,phone,message) VALUES(rid,p_name,p_phone,'Telegram · Интересующий продукт: ' || p_product);
   owner_message := 'Новая заявка из Telegram · Протока' || E'\n№ ' || rid || E'\nИмя: ' || p_name || E'\nТелефон: ' || p_phone || E'\nПродукт: ' || p_product;
 END IF;
 UPDATE public.telegram_sessions SET step=p_step,customer_name=p_name,phone=p_phone,last_update_id=p_update_id,updated_at=now() WHERE chat_id=p_chat_id;
 INSERT INTO public.telegram_updates(update_id,chat_id,reply,owner_text,request_id) VALUES(p_update_id,p_chat_id,p_reply,owner_message,rid) RETURNING * INTO u;
 RETURN to_jsonb(u);
END; $$;
REVOKE ALL ON FUNCTION public.apply_telegram_step(bigint,bigint,bigint,text,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_telegram_step(bigint,bigint,bigint,text,text,text,text,text) TO service_role;