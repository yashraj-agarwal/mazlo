export type ProductId = 'crm' | 'connect' | 'business-os' | 'projects' | 'rental-os';
export type Role = 'admin' | 'manager' | 'member' | 'viewer' | 'client';
export interface Field {
  key: string; label: string; type?: 'text' | 'email' | 'tel' | 'number' | 'money' | 'date' | 'datetime' | 'textarea' | 'select' | 'checkbox' | 'json';
  required?: boolean; options?: string[]; reference?: string; help?: string; min?: number; readOnly?: boolean;
}
export interface ResourceDefinition {
  key: string; label: string; singular: string; description: string; fields: Field[];
  columns: string[]; titleField?: string; statusField?: string; stages?: string[];
  readOnly?: boolean; clientVisible?: boolean; clientActionOnly?: boolean;
}
export interface ProductDefinition {
  id: ProductId; name: string; tagline: string; description: string; icon: string;
  resources: ResourceDefinition[]; highlights: string[];
}
export interface EntityRecord {
  id: string; tenant_id: string; product: ProductId; resource: string;
  data: Record<string, any>; version: number; created_at: string; updated_at: string;
}
export interface UserSession { id: string; name: string; email: string; tenantId: string; role: Role; clientId?: string; }
export interface Metric { label: string; value: number | string; detail?: string; format?: 'money' | 'number' | 'percent'; }
export interface DashboardData { metrics: Metric[]; series?: { label: string; value: number }[]; activity?: any[]; }
