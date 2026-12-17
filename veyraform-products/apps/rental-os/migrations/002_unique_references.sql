CREATE UNIQUE INDEX IF NOT EXISTS rental_unique_asset_code ON records(tenant_id, lower(data->>'assetCode')) WHERE product='rental-os' AND resource='assets';
CREATE UNIQUE INDEX IF NOT EXISTS rental_unique_reference ON records(tenant_id, resource, lower(data->>'reference')) WHERE product='rental-os' AND resource IN ('bookings','contracts','maintenance','payments');
