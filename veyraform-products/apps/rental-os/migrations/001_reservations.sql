CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS rental_reservations (
  tenant_id uuid NOT NULL,
  record_id uuid NOT NULL,
  asset_id uuid NOT NULL,
  source text NOT NULL CHECK (source IN ('booking', 'maintenance')),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, record_id),
  FOREIGN KEY (tenant_id, record_id) REFERENCES records(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, asset_id) REFERENCES records(tenant_id, id) ON DELETE RESTRICT,
  CHECK (ends_at > starts_at),
  CONSTRAINT rental_no_overlapping_reservations EXCLUDE USING gist
    (tenant_id WITH =, asset_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)
);
CREATE INDEX IF NOT EXISTS rental_reservations_by_asset ON rental_reservations(tenant_id, asset_id, starts_at);
ALTER TABLE rental_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE rental_reservations FORCE ROW LEVEL SECURITY;
CREATE POLICY rental_reservations_tenant_policy ON rental_reservations
  USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
  WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON rental_reservations TO veyraform_tenant;
