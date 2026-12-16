/**
 * @file server/v1/routes/v1Router.ts
 * @description Express Router registering all `/api/v1/*` public and admin endpoints.
 */

import { Router } from 'express';
import {
  getAdminSectionProductsController,
  getBrandProductsController,
  getCategoryProductsController,
  getHomepageBundleController,
  getHomepageSectionByCodeController,
  getHomepageSectionByIdController,
  getUnifiedProductsController,
} from '../controllers/v1Controller';
import { requireV1AdminAuth, requireV1Permission } from '../middleware/v1Auth';
import { sendV1Error, V1ApiError } from '../utils/response';

export function createV1Router(): Router {
  const router = Router();

  // API 1: Brand Products
  router.get('/brands/:brand_id/products', getBrandProductsController);

  // API 2: Category Products (with MySQL Recursive CTE / tree traversal)
  router.get('/categories/:category_id/products', getCategoryProductsController);

  // API 4 (registered before :section_id wildcard to avoid path collision)
  router.get('/homepage-sections/code/:section_code/products', getHomepageSectionByCodeController);

  // API 3: Homepage Section Products by ID
  router.get('/homepage-sections/:section_id/products', getHomepageSectionByIdController);

  // API 5: Consolidated Homepage Sections
  router.get('/homepage', getHomepageBundleController);

  // API 6: Unified Product Search & Combined Filters
  router.get('/products', getUnifiedProductsController);

  // API 7: Admin Section Placement Inspection (RBAC protected)
  router.get(
    '/admin/homepage-sections/:section_id/products',
    requireV1AdminAuth,
    requireV1Permission('merchandising', 'view'),
    getAdminSectionProductsController
  );

  router.use((_req, res) => {
    sendV1Error(
      res,
      new V1ApiError(404, 'ENDPOINT_NOT_FOUND', 'Đường dẫn API v1 không tồn tại.')
    );
  });

  return router;
}
