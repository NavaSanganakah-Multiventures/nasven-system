/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Auth and User Management Routes with Universal SSO Cookie Support
 */

import { Hono } from 'hono';
import { AuthController } from './auth.controller';
import { readUsername, claimUsername } from './username.controller';
import { EmailVerificationController } from './email-verification.controller';
import { MultiOrgController } from './multi-org.controller';
import { BusinessOrgController } from './business-org.controller';
import { InstitutionalPolicyController } from './institutional-policy.controller';
import { OrgModulesController } from './org-modules.controller';
import { SessionController } from './session.controller';
import { SecuritySettingsController } from './security-settings.controller';
import { authMiddleware, optionalAuthMiddleware } from '../../middlewares/auth.middleware';
import { rbacMiddleware } from '../../middlewares/rbac.middleware';
import { ssoAttachCookieMiddleware, ssoClearCookieMiddleware } from '../../middlewares/sso-cookie.middleware';

export const authRouter = new Hono();

// Public Authentication & Password Reset Routes with SSO Cookies
authRouter.post('/register', ssoAttachCookieMiddleware, AuthController.register);
authRouter.post('/student/register', ssoAttachCookieMiddleware, AuthController.registerStudent);
authRouter.post('/register-org', ssoAttachCookieMiddleware, MultiOrgController.registerOrganization);
authRouter.post('/signup', ssoAttachCookieMiddleware, AuthController.signup);
authRouter.post('/login', ssoAttachCookieMiddleware, AuthController.login);
authRouter.post('/2fa/verify', ssoAttachCookieMiddleware, AuthController.verifyTwoFactor);
authRouter.post('/2fa/resend', AuthController.resendTwoFactor);
authRouter.post('/forgot-password', AuthController.forgotPassword);
authRouter.post('/reset-password', AuthController.resetPassword);
authRouter.post('/verify-email', EmailVerificationController.verify);
authRouter.post('/verify-email/resend', EmailVerificationController.resend);
authRouter.post('/refresh', ssoAttachCookieMiddleware, AuthController.refresh);

// Protected User Profile, Multi-Org & 2FA Management Routes
authRouter.get('/me', authMiddleware, AuthController.getProfile);
authRouter.get('/username', authMiddleware, readUsername);
authRouter.put('/username', authMiddleware, claimUsername);
authRouter.get('/my-orgs', authMiddleware, MultiOrgController.myOrganizations);
authRouter.post('/create-org', authMiddleware, MultiOrgController.createOrganization);
authRouter.post('/switch-org', authMiddleware, MultiOrgController.switchOrganization);
authRouter.post('/ensure-business-org', authMiddleware, BusinessOrgController.ensureBusinessOrg);
authRouter.get('/institutional-rules', authMiddleware, InstitutionalPolicyController.getRules);
authRouter.put('/institutional-rules', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), InstitutionalPolicyController.updateRules);
authRouter.get('/institutional-rules/eligibility', authMiddleware, InstitutionalPolicyController.checkEligibility);
authRouter.get('/org-modules', authMiddleware, OrgModulesController.getModules);
authRouter.put('/org-modules', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), OrgModulesController.updateModules);
authRouter.post('/logout', optionalAuthMiddleware, ssoClearCookieMiddleware, AuthController.logout);
authRouter.post('/2fa/enable', authMiddleware, AuthController.enableTwoFactor);
authRouter.post('/2fa/disable', authMiddleware, AuthController.disableTwoFactor);

// Protected Multi-Device Session Management Routes
authRouter.get('/sessions', authMiddleware, SessionController.listSessions);
authRouter.delete('/sessions/:id', authMiddleware, SessionController.revokeSession);
authRouter.post('/sessions/revoke-others', authMiddleware, SessionController.revokeOtherSessions);
authRouter.post('/sessions/revoke-all', authMiddleware, SessionController.revokeAllSessions);

// Protected In-House Security Controls & Audit Trail
authRouter.get('/security/overview', authMiddleware, SecuritySettingsController.getOverview);
authRouter.get('/security/audit-logs', authMiddleware, SecuritySettingsController.getAuditLogs);
authRouter.get('/security/ip-perimeter', authMiddleware, SecuritySettingsController.getIpPerimeter);
authRouter.post('/security/test-ip', authMiddleware, SecuritySettingsController.testIp);
authRouter.post('/security/change-password', authMiddleware, ssoAttachCookieMiddleware, SecuritySettingsController.changePassword);
authRouter.post('/security/reauthenticate', authMiddleware, SecuritySettingsController.reauthenticate);
authRouter.post('/security/toggle-2fa', authMiddleware, SecuritySettingsController.toggleTwoFactor);

// Admin User Management Routes (Strict RBAC: OWNER or ADMIN)
authRouter.get('/users', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), AuthController.listMembers);
authRouter.post('/users', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), AuthController.createMember);
authRouter.delete('/users/:id', authMiddleware, rbacMiddleware(['OWNER', 'ADMIN']), AuthController.deleteMember);
