-- Resource-specific uniqueness applies to tenant-scoped, validated business records.
CREATE UNIQUE INDEX IF NOT EXISTS crm_email_unique
  ON records (tenant_id, resource, lower(data->>'email'))
  WHERE product = 'crm' AND resource IN ('leads', 'contacts', 'team') AND coalesce(data->>'email', '') <> '';
CREATE UNIQUE INDEX IF NOT EXISTS crm_stage_position_unique
  ON records (tenant_id, (data->>'position'))
  WHERE product = 'crm' AND resource = 'stages';
CREATE UNIQUE INDEX IF NOT EXISTS crm_stage_name_unique
  ON records (tenant_id, lower(data->>'name'))
  WHERE product = 'crm' AND resource = 'stages';
CREATE INDEX IF NOT EXISTS crm_activity_due_idx
  ON records (tenant_id, (data->>'dueAt'))
  WHERE product = 'crm' AND resource = 'activities' AND data->>'status' = 'scheduled';
CREATE INDEX IF NOT EXISTS crm_deal_stage_idx
  ON records (tenant_id, (data->>'stageId'))
  WHERE product = 'crm' AND resource = 'deals';
