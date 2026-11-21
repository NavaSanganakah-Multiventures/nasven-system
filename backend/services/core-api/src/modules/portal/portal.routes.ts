/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal Router (Rule 16 §1)
 *
 * Platform-level surface: only an authenticated Superadmin may act for a
 * client organization. Mounted at /api/v1/portal.
 */

import { Hono } from 'hono';
import { PortalConnectionsController } from './portal.connections.controller';
import { PortalProjectsController } from './portal.projects.controller';
import { PortalRunsController } from './portal.runs.controller';
import { PortalIntegrationsController } from './portal.integrations.controller';
import { PortalTasksController } from './portal.tasks.controller';
import { PortalMilestonesController } from './portal.milestones.controller';
import { PortalPmExtrasController } from './portal.pm.extras.controller';
import { PortalGithubController } from './portal.github.controller';
import { PortalPaymentsController } from './portal.payments.controller';
import { PortalActivityController } from './portal.activity.controller';
import { PortalRequestsController } from './portal.requests.controller';
import { PortalIntakeController } from './portal.intake.controller';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { portalRbacMiddleware } from './portal.auth';

export const portalRouter = new Hono();

portalRouter.use('*', authMiddleware, portalRbacMiddleware);

// Connection vault
portalRouter.get('/connections', PortalConnectionsController.list);
portalRouter.post('/connections', PortalConnectionsController.connect);
portalRouter.get('/connections/:provider', PortalConnectionsController.status);
portalRouter.post('/connections/:provider/verify', PortalConnectionsController.verify);
portalRouter.delete('/connections/:provider', PortalConnectionsController.revoke);

// GitHub App, Repositories & Actions Secrets Manager (Rule 16)
portalRouter.get('/github/install-url', PortalGithubController.getInstallUrl);
portalRouter.get('/github/repos', PortalGithubController.listRepositories);
portalRouter.get('/github/repos/:owner/:repo/commits', PortalGithubController.getCommits);
portalRouter.get('/github/repos/:owner/:repo/secrets', PortalGithubController.listSecrets);
portalRouter.put('/github/repos/:owner/:repo/secrets/:name', PortalGithubController.setSecret);
portalRouter.delete('/github/repos/:owner/:repo/secrets/:name', PortalGithubController.deleteSecret);

// Projects engine
portalRouter.get('/projects', PortalProjectsController.list);
portalRouter.post('/projects', PortalProjectsController.create);
portalRouter.get('/projects/:id', PortalProjectsController.get);
portalRouter.delete('/projects/:id', PortalProjectsController.remove);

// Project Management Suite (Zoho Projects++)
// Tasks & Kanban
portalRouter.get('/projects/:id/tasks', PortalTasksController.list);
portalRouter.post('/projects/:id/tasks', PortalTasksController.create);
portalRouter.get('/tasks/:taskId', PortalTasksController.get);
portalRouter.patch('/tasks/:taskId/status', PortalTasksController.updateStatus);
portalRouter.patch('/tasks/:taskId', PortalTasksController.update);
portalRouter.delete('/tasks/:taskId', PortalTasksController.remove);

// Milestones / Phases
portalRouter.get('/projects/:id/milestones', PortalMilestonesController.list);
portalRouter.post('/projects/:id/milestones', PortalMilestonesController.create);
portalRouter.patch('/milestones/:milestoneId', PortalMilestonesController.update);
portalRouter.delete('/milestones/:milestoneId', PortalMilestonesController.remove);

// Issues / Bug Tracker
portalRouter.get('/projects/:id/issues', PortalPmExtrasController.listIssues);
portalRouter.post('/projects/:id/issues', PortalPmExtrasController.createIssue);
portalRouter.patch('/issues/:issueId', PortalPmExtrasController.updateIssue);
portalRouter.delete('/issues/:issueId', PortalPmExtrasController.deleteIssue);

// Time Logs & Timesheets
portalRouter.get('/projects/:id/timelogs', PortalPmExtrasController.listTimelogs);
portalRouter.post('/projects/:id/timelogs', PortalPmExtrasController.createTimelog);
portalRouter.delete('/timelogs/:timelogId', PortalPmExtrasController.deleteTimelog);

// Runs & deployment pipeline (Phase 3)
portalRouter.get('/runs', PortalRunsController.list);
portalRouter.get('/runs/:id', PortalRunsController.get);
portalRouter.post('/projects/:id/deploy', PortalRunsController.deploy);
portalRouter.post('/projects/:id/migrate', PortalRunsController.migrate);
portalRouter.post('/projects/:id/backup', PortalRunsController.backup);

// Integrations hub & Offboarding (Phase 4)
portalRouter.get('/integrations/status', PortalIntegrationsController.status);
portalRouter.post('/integrations/:provider/test', PortalIntegrationsController.test);
// Offboard is Director/Superadmin Human-Only (Rule 16 §4)
portalRouter.post('/clients/:id/offboard', superAdminOnlyMiddleware(), PortalIntegrationsController.offboard);

// Client intake forms (P1) — client reads + submits; review is Director/Superadmin only
portalRouter.get('/intake/form', PortalIntakeController.getForm);
portalRouter.post('/intake/responses', PortalIntakeController.submit);
portalRouter.get('/intake/responses', PortalIntakeController.list);
portalRouter.get('/intake/responses/:responseId', PortalIntakeController.get);
portalRouter.patch('/intake/responses/:responseId/review', superAdminOnlyMiddleware(), PortalIntakeController.review);

// Client requests & quotes (P2) — client opens/accepts; quoting is Director/Superadmin only
portalRouter.post('/requests', PortalRequestsController.create);
portalRouter.get('/requests', PortalRequestsController.list);
portalRouter.get('/requests/:requestId', PortalRequestsController.get);
portalRouter.post('/requests/:requestId/quotes', superAdminOnlyMiddleware(), PortalRequestsController.quote);
portalRouter.get('/requests/:requestId/quotes', PortalRequestsController.listQuotes);
portalRouter.post('/requests/:requestId/quotes/:quoteId/accept', PortalRequestsController.acceptQuote);
portalRouter.post('/requests/:requestId/decline', PortalRequestsController.decline);

// Client activity timeline & counts (P3) — read-only, own org only
portalRouter.get('/activity', PortalActivityController.timeline);
portalRouter.get('/activity/summary', PortalActivityController.summary);

// Quote Payments & Invoicing (Phase 4 / P4)
portalRouter.post('/quotes/:quoteId/pay', PortalPaymentsController.submitPayment);
portalRouter.get('/quotes/:quoteId/payments', PortalPaymentsController.listForQuote);
portalRouter.get('/payments', PortalPaymentsController.list);
portalRouter.get('/payments/:id', PortalPaymentsController.get);
portalRouter.post('/payments/:id/verify', superAdminOnlyMiddleware(), PortalPaymentsController.verify);
portalRouter.post('/payments/:id/reject', superAdminOnlyMiddleware(), PortalPaymentsController.reject);
