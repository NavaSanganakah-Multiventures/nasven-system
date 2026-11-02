/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Yagya Ashram Module — REST API Router
 * Mounted at /api/v1/yagya
 */

import { Hono } from 'hono';
import { YagyaController } from './yagya.controller';

export const yagyaRouter = new Hono();

// Public Vedic Services Catalog
yagyaRouter.get('/services', YagyaController.listServices);

// Public Yagya Sankalp Booking & Status Verification
yagyaRouter.post('/sankalp', YagyaController.createSankalp);
yagyaRouter.get('/sankalp/:token', YagyaController.getSankalp);

// Public Transparent Seva Contribution & Pledges
yagyaRouter.post('/donations', YagyaController.createDonation);

// Public Devotee Testimonials & Faith Records
yagyaRouter.get('/testimonials', YagyaController.listTestimonials);
