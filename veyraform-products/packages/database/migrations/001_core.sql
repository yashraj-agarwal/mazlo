CREATE EXTENSION IF NOT EXISTS btree_gist;
DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'veyraform_tenant') THEN CREATE ROLE veyraform_tenant NOLOGIN NOSUPERUSER NOBYPASSRLS; END IF; END $$;
CREATE TABLE IF NOT EXISTS organizations (id uuid PRIMARY KEY, name text NOT NULL, settings jsonb NOT NULL DEFAULT '{}', demo boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS users (id uuid PRIMARY KEY, email text UNIQUE NOT NULL, name text NOT NULL, password_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS memberships (tenant_id uuid NOT NULL REFERENCES organizations(id), user_id uuid NOT NULL REFERENCES users(id), role text NOT NULL CHECK(role IN ('admin','manager','member','viewer','client')), client_id uuid, PRIMARY KEY(tenant_id,user_id));
CREATE TABLE IF NOT EXISTS sessions (sid text PRIMARY KEY, data jsonb NOT NULL, expires_at timestamptz NOT NULL);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS records (
 id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES organizations(id), product text NOT NULL, resource text NOT NULL,
 data jsonb NOT NULL DEFAULT '{}', version integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_id,id)
);
CREATE INDEX IF NOT EXISTS records_lookup ON records(tenant_id,product,resource,created_at DESC);
CREATE INDEX IF NOT EXISTS records_data ON records USING gin(data);
CREATE TABLE IF NOT EXISTS audit_logs (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES organizations(id), user_id uuid NOT NULL, product text NOT NULL, action text NOT NULL, resource text NOT NULL, record_id text NOT NULL, detail jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS audit_lookup ON audit_logs(tenant_id,product,created_at DESC);
CREATE TABLE IF NOT EXISTS notifications (id uuid PRIMARY KEY, tenant_id uuid NOT NULL REFERENCES organizations(id), user_id uuid, title text NOT NULL, read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS attachments (id uuid PRIMARY KEY, tenant_id uuid NOT NULL, record_id uuid NOT NULL, name text NOT NULL, mime text NOT NULL, size integer NOT NULL CHECK(size BETWEEN 1 AND 10485760), storage_key text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(tenant_id,record_id) REFERENCES records(tenant_id,id) ON DELETE CASCADE);
ALTER TABLE records ENABLE ROW LEVEL SECURITY;
ALTER TABLE records FORCE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications FORCE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_records ON records TO veyraform_tenant USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
CREATE POLICY tenant_audit ON audit_logs TO veyraform_tenant USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
CREATE POLICY tenant_notifications ON notifications TO veyraform_tenant USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
CREATE POLICY tenant_attachments ON attachments TO veyraform_tenant USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
GRANT USAGE ON SCHEMA public TO veyraform_tenant;
GRANT SELECT,INSERT,UPDATE,DELETE ON records,notifications,attachments TO veyraform_tenant;
GRANT SELECT,INSERT ON audit_logs TO veyraform_tenant;
