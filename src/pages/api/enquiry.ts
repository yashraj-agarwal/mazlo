import type { APIRoute } from 'astro';
import { handleContact } from '../../server/contact-request';

export const prerender = false;
export const POST: APIRoute = ({ request, clientAddress }) => handleContact(request, clientAddress, 'enquiry');
