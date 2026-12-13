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
import { VartalekhEngagementController } from './engagement.controller';
import { createPostComment, deletePostComment, listModerationComments, listPostComments, moderatePostComment } from './comments.controller';
import { newsletterSignup, newsletterUnsubscribe } from './newsletter.controller';
import { createPostPreviewToken, revokePostPreviewToken } from './preview.controller';
import { getFeed, getRobots, getSitemap, listPublicTags } from './seo.controller';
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
vartalekhRouter.get('/authors/:id', strictOptionalAuthMiddleware, VartalekhController.getAuthor);
vartalekhRouter.post('/posts/:id/view', VartalekhEngagementController.recordView);
vartalekhRouter.get('/navigation', VartalekhController.getNavigation);
vartalekhRouter.get('/settings', VartalekhController.getSettings);
vartalekhRouter.get('/sitemap', getSitemap);
vartalekhRouter.get('/robots', getRobots);
vartalekhRouter.get('/feed', getFeed);
vartalekhRouter.get('/tags', listPublicTags);
vartalekhRouter.get('/posts/:id/comments', listPostComments);
vartalekhRouter.post('/newsletter/signup', newsletterSignup);
vartalekhRouter.post('/newsletter/unsubscribe', newsletterUnsubscribe);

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
vartalekhRouter.post('/posts/:id/reactions', authMiddleware, VartalekhEngagementController.toggleReaction);
vartalekhRouter.post('/posts/:id/bookmark', authMiddleware, VartalekhEngagementController.bookmark);
vartalekhRouter.delete('/posts/:id/bookmark', authMiddleware, VartalekhEngagementController.unbookmark);
vartalekhRouter.get('/bookmarks', authMiddleware, VartalekhEngagementController.listBookmarks);
vartalekhRouter.post('/authors/:id/follow', authMiddleware, VartalekhEngagementController.follow);
vartalekhRouter.delete('/authors/:id/follow', authMiddleware, VartalekhEngagementController.unfollow);
vartalekhRouter.post('/posts/:id/comments', authMiddleware, createPostComment);
vartalekhRouter.delete('/comments/:id', authMiddleware, deletePostComment);
vartalekhRouter.post('/posts/:id/preview-token', authMiddleware, createPostPreviewToken);
vartalekhRouter.delete('/posts/:id/preview-tokens/:tokenId', authMiddleware, revokePostPreviewToken);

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
vartalekhRouter.put('/dashboard/posts/:id/review', authMiddleware, superAdminGuard, VartalekhAdminController.reviewPost);
vartalekhRouter.get('/dashboard/settings', authMiddleware, superAdminGuard, VartalekhAdminController.getSettings);
vartalekhRouter.put('/dashboard/settings', authMiddleware, superAdminGuard, VartalekhAdminController.updateSettings);
vartalekhRouter.post('/navigation', authMiddleware, superAdminGuard, VartalekhAdminController.createNavigation);
vartalekhRouter.put('/navigation/:id', authMiddleware, superAdminGuard, VartalekhAdminController.updateNavigation);
vartalekhRouter.delete('/navigation/:id', authMiddleware, superAdminGuard, VartalekhAdminController.deleteNavigation);
vartalekhRouter.get('/dashboard/artist-applications', authMiddleware, superAdminGuard, VartalekhAdminController.listArtistApplications);
vartalekhRouter.post('/dashboard/artist-applications/:id/:action', authMiddleware, superAdminGuard, VartalekhAdminController.decideArtistApplication);
vartalekhRouter.get('/dashboard/comments', authMiddleware, superAdminGuard, listModerationComments);
vartalekhRouter.put('/dashboard/comments/:id/moderate', authMiddleware, superAdminGuard, moderatePostComment);
