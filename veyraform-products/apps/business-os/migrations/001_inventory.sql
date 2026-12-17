CREATE TABLE IF NOT EXISTS business_stock_balances (
  tenant_id UUID NOT NULL,
  product_id UUID NOT NULL,
  warehouse_id UUID NOT NULL,
  quantity BIGINT NOT NULL DEFAULT 0 CHECK (quantity >= 0 AND quantity <= 1000000000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, product_id, warehouse_id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES records (tenant_id, id),
  FOREIGN KEY (tenant_id, warehouse_id) REFERENCES records (tenant_id, id)
);
ALTER TABLE business_stock_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_stock_balances FORCE ROW LEVEL SECURITY;
CREATE POLICY business_stock_tenant ON business_stock_balances
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON business_stock_balances TO veyraform_tenant;
CREATE INDEX business_stock_warehouse ON business_stock_balances (tenant_id, warehouse_id);

CREATE TABLE IF NOT EXISTS business_order_returns (
  tenant_id UUID NOT NULL,
  order_id UUID NOT NULL,
  product_id UUID NOT NULL,
  movement_id UUID NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, movement_id),
  FOREIGN KEY (tenant_id, order_id) REFERENCES records (tenant_id, id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES records (tenant_id, id),
  FOREIGN KEY (tenant_id, movement_id) REFERENCES records (tenant_id, id)
);
ALTER TABLE business_order_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_order_returns FORCE ROW LEVEL SECURITY;
CREATE POLICY business_return_tenant ON business_order_returns
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);
GRANT SELECT, INSERT ON business_order_returns TO veyraform_tenant;

CREATE UNIQUE INDEX business_unique_sku ON records (tenant_id, lower(data->>'sku')) WHERE product='business-os' AND resource='products';
CREATE UNIQUE INDEX business_unique_warehouse_code ON records (tenant_id, lower(data->>'code')) WHERE product='business-os' AND resource='warehouses';
CREATE UNIQUE INDEX business_unique_document_number ON records (tenant_id,resource,lower(data->>'number')) WHERE product='business-os' AND resource IN ('purchase-orders','sales-orders','invoices');
CREATE UNIQUE INDEX business_unique_payment_reference ON records (tenant_id,lower(data->>'reference')) WHERE product='business-os' AND resource='payments';
