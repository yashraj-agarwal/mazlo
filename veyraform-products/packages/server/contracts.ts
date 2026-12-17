import type { z } from 'zod';
import type { Router } from 'express';
import type { EntityRecord, UserSession, DashboardData, ProductDefinition } from '../shared/types.js';
export interface QueryResult<T = any> { rows: T[]; rowCount?: number | null; }
export interface Tx { query<T = any>(sql: string, params?: any[]): Promise<QueryResult<T>>; }
export interface Database extends Tx { transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>; close(): Promise<void>; }
export interface ServiceContext {
  tx: Tx; user: UserSession;
  list(resource: string): Promise<EntityRecord[]>;
  get(resource: string, id: string): Promise<EntityRecord>;
  create(resource: string, data: Record<string, any>): Promise<EntityRecord>;
  update(resource: string, id: string, data: Record<string, any>): Promise<EntityRecord>;
  audit(action: string, resource: string, id: string, detail?: any): Promise<void>;
}
export interface ResourceHooks {
  schema: z.ZodType<any>;
  beforeSave?(ctx: ServiceContext, data: Record<string, any>, previous?: EntityRecord): Promise<Record<string, any>>;
  afterSave?(ctx: ServiceContext, record: EntityRecord, previous?: EntityRecord): Promise<void>;
  beforeDelete?(ctx: ServiceContext, record: EntityRecord): Promise<void>;
}
export interface ProductModule {
  definition: ProductDefinition;
  resources: Record<string, ResourceHooks>;
  dashboard(ctx: ServiceContext): Promise<DashboardData>;
  actions?: Record<string, (ctx: ServiceContext, payload: any) => Promise<any>>;
  readActions?: string[];
  clientActions?: string[];
  clientWriteResources?: string[];
  seed?: Record<string, Record<string, any>[]>;
  registerPublicRoutes?(router: Router, db: Database): void;
}
export class AppError extends Error {
  constructor(public status: number, message: string, public code = 'INVALID_REQUEST') { super(message); }
}
