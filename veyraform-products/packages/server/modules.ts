import { productModule as crm } from '../../apps/crm/server.js';
import { productModule as connect } from '../../apps/connect/server.js';
import { productModule as business } from '../../apps/business-os/server.js';
import { productModule as projects } from '../../apps/projects/server.js';
import { productModule as rental } from '../../apps/rental-os/server.js';
export const modules = [crm, connect, business, projects, rental];
