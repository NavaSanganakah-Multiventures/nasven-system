/**
 * NASVEN VartaLekh routes — mounted at /api/v1/vartalekh in src/index.ts.
 * Public reads have no auth; author actions use the central
 * authMiddleware; admin actions add this module's own superadmin guard
 * (token isSuperAdmin claim AND users.is_superadmin in DB — deliberately
 * NOT rbacMiddleware, which demands org context VartaLekh authors lack).
 */

import { Hono, type Context, type Next } from 'hono';
import { streamSSE } from 'hono/streaming';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { strictOptionalAuthMiddleware } from './strict-optional.middleware';
import { VartalekhController } from './controller';
import { VartalekhAdminController } from './admin.controller';
import { VartalekhAiController } from './ai.controller';
import { VartalekhService } from './service';
import { subscribeVartalekhRealtime } from './realtime';

export const vartalekhRouter = new Hono();

const superAdminGuard = async (c: Context, next: Next) => {
  const user = c.get('user');
  if (!user) {
    return c.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, 401);
  }
  if (!(await VartalekhService.resolveSuperAdmin(user))) {
    return c.json({ error: 'Forbidden: VartaLekh admin requires a verified superadmin account' }, 403);
  }
  c.set('vartalekhIsSuperAdmin', true);
  await next();
};

// ---------------------------------------------------------------- public
vartalekhRouter.get('/posts', VartalekhController.listPosts);
// Strict-optional (B1): valid session → identity for owner/admin preview;
// expired/revoked token → anonymous. Never rejects (public route).
vartalekhRouter.get('/posts/:idOrSlug', strictOptionalAuthMiddleware, VartalekhController.getPost);
vartalekhRouter.get('/categories', VartalekhController.listCategories);
vartalekhRouter.get('/authors/:id', VartalekhController.getAuthor);
vartalekhRouter.get('/navigation', VartalekhController.getNavigation);
vartalekhRouter.get('/settings', VartalekhController.getSettings);
vartalekhRouter.get('/sitemap', VartalekhController.getSitemap);
vartalekhRouter.get('/robots', VartalekhController.getRobots);

// ----------------------------------------------------------------- author
vartalekhRouter.post('/posts', authMiddleware, VartalekhController.createPost);
vartalekhRouter.put('/posts/:id', authMiddleware, VartalekhController.updatePost);
vartalekhRouter.delete('/posts/:id', authMiddleware, VartalekhController.deletePost);
vartalekhRouter.get('/dashboard/posts', authMiddleware, VartalekhController.listDashboardPosts);
vartalekhRouter.get('/profile', authMiddleware, VartalekhController.getProfile);
vartalekhRouter.put('/profile', authMiddleware, VartalekhController.updateProfile);
vartalekhRouter.post('/artist/apply', authMiddleware, VartalekhController.applyArtist);
vartalekhRouter.get('/dashboard/artist/summary', authMiddleware, VartalekhController.artistSummary);
vartalekhRouter.get('/dashboard/artist/posts', authMiddleware, VartalekhController.artistPosts);

// ----------------------------------------------------------- admin stream
// SSE live feed for admin dashboards: post/artist changes broadcast the
// moment they happen, so overview/posts/artist screens refresh instantly
// instead of waiting for a manual reload. Superadmin-only (same guard as
// every other dashboard route); the client re-fetches on each event.
vartalekhRouter.get('/dashboard/stream', authMiddleware, superAdminGuard, async (c) => {
  return streamSSE(c, async (stream) => {
    const unsubscribe = subscribeVartalekhRealtime((event) => {
      void stream.writeSSE({ data: JSON.stringify(event), event: 'vartalekh' }).catch(() => undefined);
    });
    try {
      await stream.writeSSE({ data: JSON.stringify({ type: 'ready' }), event: 'vartalekh' });
      // Keep-alive comments prevent proxy idle-timeouts from dropping the
      // connection; also re-checks abort so dead sockets clean up.
      // (Hono's SSEMessage has no `comment` field — write the raw frame.)
      while (!stream.aborted) {
        await stream.sleep(25000);
        await stream.write(': ping\n\n').catch(() => undefined);
      }
    } finally {
      unsubscribe();
    }
  });
});

// ------------------------------------------------------------- AI + handles
vartalekhRouter.post('/ai/generate', authMiddleware, VartalekhAiController.generate);
vartalekhRouter.post('/ai/optimize', authMiddleware, VartalekhAiController.optimize);
vartalekhRouter.post('/ai/image-generate', authMiddleware, VartalekhAiController.imageGenerate);
vartalekhRouter.post('/integrations/publish', VartalekhAiController.publishIntegration);

// ------------------------------------------------------------------ admin
vartalekhRouter.get('/dashboard/stats', authMiddleware, superAdminGuard, VartalekhAdminController.getStats);
vartalekhRouter.get('/dashboard/users', authMiddleware, superAdminGuard, VartalekhAdminController.listUsers);
vartalekhRouter.put('/dashboard/users/:id/role', authMiddleware, superAdminGuard, VartalekhAdminController.updateUserRole);
vartalekhRouter.patch('/dashboard/users/:id', authMiddleware, superAdminGuard, VartalekhAdminController.updateUser);
vartalekhRouter.post('/posts/:id/ai-fix-slug', authMiddleware, superAdminGuard, VartalekhAdminController.fixPostSlug);
vartalekhRouter.get('/dashboard/logs', authMiddleware, superAdminGuard, VartalekhAdminController.listLogs);
vartalekhRouter.post('/dashboard/categories', authMiddleware, superAdminGuard, VartalekhAdminController.createCategory);
vartalekhRouter.put('/dashboard/categories/:id', authMiddleware, superAdminGuard, VartalekhAdminController.updateCategory);
vartalekhRouter.delete('/dashboard/categories/:id', authMiddleware, superAdminGuard, VartalekhAdminController.deleteCategory);
vartalekhRouter.put('/dashboard/posts/:id/status', authMiddleware, superAdminGuard, VartalekhAdminController.updatePostStatus);
vartalekhRouter.get('/dashboard/settings', authMiddleware, superAdminGuard, VartalekhAdminController.getSettings);
vartalekhRouter.put('/dashboard/settings', authMiddleware, superAdminGuard, VartalekhAdminController.updateSettings);
vartalekhRouter.post('/navigation', authMiddleware, superAdminGuard, VartalekhAdminController.createNavigation);
vartalekhRouter.put('/navigation/:id', authMiddleware, superAdminGuard, VartalekhAdminController.updateNavigation);
vartalekhRouter.delete('/navigation/:id', authMiddleware, superAdminGuard, VartalekhAdminController.deleteNavigation);
vartalekhRouter.get('/dashboard/artist-applications', authMiddleware, superAdminGuard, VartalekhAdminController.listArtistApplications);
vartalekhRouter.post('/dashboard/artist-applications/:id/:action', authMiddleware, superAdminGuard, VartalekhAdminController.decideArtistApplication);
