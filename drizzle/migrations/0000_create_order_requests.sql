CREATE TABLE public.order_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  customer_name text NOT NULL,
  phone text NOT NULL,
  comment text,
  items jsonb NOT NULL,
  total_rub integer NOT NULL
);
CREATE INDEX order_requests_created_at_idx ON public.order_requests (created_at DESC);
GRANT ALL ON public.order_requests TO service_role;
ALTER TABLE public.order_requests ENABLE ROW LEVEL SECURITY;