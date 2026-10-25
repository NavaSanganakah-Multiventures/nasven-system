/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Auth and User Management Routes
 */

import { Hono } from 'hono';
import { AuthController } from './auth.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';

export const authRouter = new Hono();

// Public Authentication Routes
authRouter.post('/signup', AuthController.signup);
authRouter.post('/login', AuthController.login);
authRouter.post('/refresh', AuthController.refresh);

// Protected User Routes
authRouter.use('/me', authMiddleware);
authRouter.get('/me', AuthController.getProfile);

authRouter.use('/logout', authMiddleware);
authRouter.post('/logout', AuthController.logout);

// Admin User Management Routes (Strict RBAC: OWNER or ADMIN)
authRouter.use('/users/*', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']));
authRouter.get('/users', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), AuthController.listMembers);
authRouter.post('/users', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), AuthController.createMember);
authRouter.delete('/users/:id', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), AuthController.deleteMember);
