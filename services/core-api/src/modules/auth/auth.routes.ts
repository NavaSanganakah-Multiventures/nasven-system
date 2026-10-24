/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Authentication Router
 * Standardized REST endpoints for Auth & Session management.
 */

import { Hono } from 'hono';
import { AuthController } from './auth.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';

export const authRouter = new Hono();

authRouter.post('/signup', AuthController.register);
authRouter.post('/login', AuthController.login);
authRouter.post('/refresh', AuthController.refresh);
authRouter.post('/otp/generate', AuthController.generateOtp);
authRouter.post('/otp/verify', AuthController.verifyOtp);

// Protected routes
authRouter.get('/me', authMiddleware, AuthController.me);
