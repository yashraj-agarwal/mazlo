-- Narrow webhook lookups needed before a tenant context exists. Both functions reveal
-- only the mapped tenant or whether a high-entropy verification token matches.
CREATE OR REPLACE FUNCTION public.connect_channel_tenant_for_phone(p_phone_number_id text)
RETURNS uuid LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = pg_catalog, public
AS $$ SELECT tenant_id FROM public.connect_channels WHERE phone_number_id = p_phone_number_id $$;
CREATE OR REPLACE FUNCTION public.connect_verify_token_valid(p_verify_token text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = pg_catalog, public
AS $$ SELECT EXISTS(SELECT 1 FROM public.connect_channels WHERE verify_token = p_verify_token) $$;
REVOKE ALL ON FUNCTION public.connect_channel_tenant_for_phone(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.connect_verify_token_valid(text) FROM PUBLIC;
