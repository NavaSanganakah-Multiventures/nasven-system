/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Auth and User Management Routes
 * Includes 2FA Verification and Password Reset Lifecycles
 */

import { Hono } from 'hono';
import { AuthController } from './auth.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const authRouter = new Hono();

// Public Authentication & Password Reset Routes
authRouter.post('/student/register', AuthController.registerStudent);
authRouter.post('/signup', AuthController.signup);
authRouter.post('/login', AuthController.login);
authRouter.post('/2fa/verify', AuthController.verifyTwoFactor);
authRouter.post('/forgot-password', AuthController.forgotPassword);
authRouter.post('/reset-password', AuthController.resetPassword);
authRouter.post('/refresh', AuthController.refresh);

// Protected User Profile & 2FA Management Routes
authRouter.get('/me', authMiddleware, AuthController.getProfile);
authRouter.post('/logout', authMiddleware, AuthController.logout);
authRouter.post('/2fa/enable', authMiddleware, AuthController.enableTwoFactor);
authRouter.post('/2fa/disable', authMiddleware, AuthController.disableTwoFactor);

// Admin User Management Routes (Strict RBAC: OWNER or ADMIN)
authRouter.get('/users', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), AuthController.listMembers);
authRouter.post('/users', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), AuthController.createMember);
authRouter.delete('/users/:id', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), AuthController.deleteMember);
