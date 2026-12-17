CREATE UNIQUE INDEX projects_one_running_timer ON records (tenant_id, (data->>'userId'))
  WHERE product='projects' AND resource='timers' AND data->>'stoppedAt'='';
