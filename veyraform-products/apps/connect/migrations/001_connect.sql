CREATE TABLE IF NOT EXISTS connect_channels (
  tenant_id uuid PRIMARY KEY REFERENCES organizations(id) ON DELETE CASCADE,
  phone_number_id text NOT NULL UNIQUE,
  display_phone text NOT NULL DEFAULT '',
  verify_token text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS connect_webhook_events (
  tenant_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  event_id text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id,event_id)
);
ALTER TABLE connect_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE connect_webhook_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_connect_channels ON connect_channels TO veyraform_tenant USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
CREATE POLICY tenant_connect_events ON connect_webhook_events TO veyraform_tenant USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
GRANT SELECT,INSERT,UPDATE,DELETE ON connect_channels,connect_webhook_events TO veyraform_tenant;



