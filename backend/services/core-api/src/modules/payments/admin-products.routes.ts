/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Superadmin product pricing routes (mounted at /api/v1/payments/admin/products).
 *
 * Guards, in order: valid session (authMiddleware) -> DB-verified superadmin
 * plus admin IP allowlist (superAdminOnlyMiddleware) -> for PATCH, a freshly
 * re-authenticated session (step-up, same rule as password/2FA changes).
 * Browser CORS/origin policy is enforced globally by corsMiddleware.
 */
import { Hono } from 'hono';
import type { Context } from 'hono';
import { authMiddleware } from '../../middlewares/auth.middleware';
import { superAdminOnlyMiddleware } from '../../middlewares/rbac.middleware';
import { requireFreshSession } from '../../core/security/fresh-session';
import { logger, sanitizeLogError } from '../../core/observability/logger';
import { listAdminProducts, updateAdminProduct } from './admin-products.service';
import { PRODUCT_CODE_RE, parseProductPatch } from './admin-products.validation';

export const adminProductsRouter = new Hono();

const fail = (c: Context, status: 400 | 401 | 404 | 409 | 500 | 503, code: string, message: string) =>
  c.json({ success: false, error: { code, message } }, status);

adminProductsRouter.use('*', authMiddleware, superAdminOnlyMiddleware());

adminProductsRouter.get('/', async (c: Context) => {
  try {
    return c.json({ success: true, data: { products: await listAdminProducts() } });
  } catch (error) {
    logger.error('payments.admin_products_list_failed', { error: sanitizeLogError(error) });
    return fail(c, 500, 'PRODUCTS_LIST_FAILED', 'Failed to load products');
  }
});

adminProductsRouter.patch('/:productCode', async (c: Context) => {
  const user = c.get('user');
  const productCode = c.req.param('productCode') ?? '';
  if (!PRODUCT_CODE_RE.test(productCode)) return fail(c, 400, 'INVALID_PRODUCT_CODE', 'Invalid product code');

  try {
    const fresh = await requireFreshSession(user.sessionId);
    if (!fresh.ok) {
      return fresh.reason === 'REAUTH_NOT_SUPPORTED'
        ? fail(c, 503, 'REAUTH_NOT_SUPPORTED', 'Re-authentication is not available yet.')
        : fail(c, 401, 'REAUTH_REQUIRED', 'Please re-authenticate to change product prices.');
    }

    const parsed = parseProductPatch(await c.req.json().catch(() => null));
    if (!parsed.ok) return fail(c, 400, 'VALIDATION_FAILED', parsed.message);

    const result = await updateAdminProduct(productCode, parsed.patch, {
      userId: user.userId,
      email: user.email,
      requestId: String(c.get('requestId') ?? ''),
      ipAddress: c.get('clientIp'),
      userAgent: c.req.header('user-agent'),
    });
    if (result.ok) return c.json({ success: true, data: { product: result.product, changed: result.changed } });
    if (result.code === 'NOT_FOUND') return fail(c, 404, 'PRODUCT_NOT_FOUND', 'Product not found');
    if (result.code === 'CONFLICT') {
      return fail(c, 409, 'PRODUCT_CHANGED', 'Product was changed by someone else. Reload and try again.');
    }
    return fail(c, 400, 'VALIDATION_FAILED', 'report_units applies only to astrology_report products');
  } catch (error) {
    logger.error('payments.admin_product_update_failed', { product_code: productCode, error: sanitizeLogError(error) });
    return fail(c, 500, 'PRODUCT_UPDATE_FAILED', 'Failed to update product');
  }
});
