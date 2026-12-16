/**
 * @file server/v1/controllers/v1Controller.ts
 * @description Thin HTTP controllers binding validated request inputs to domain services and returning unified v1 envelopes.
 */

import type { Request, Response } from 'express';
import { brandProductService } from '../services/brandProductService';
import { categoryTreeService } from '../services/categoryTreeService';
import { homepagePlacementService } from '../services/homepagePlacementService';
import { homepageQueryService } from '../services/homepageQueryService';
import { productQueryService } from '../services/productQueryService';
import { sendV1Error, sendV1Success } from '../utils/response';
import {
  validateAdminSectionProductsRequest,
  validateBrandProductsRequest,
  validateCategoryProductsRequest,
  validateHomepageBundleLimit,
  validateHomepageSectionByCodeRequest,
  validateHomepageSectionByIdRequest,
  validateUnifiedProductsRequest,
} from '../validators/v1Validators';

export async function getBrandProductsController(req: Request, res: Response): Promise<void> {
  try {
    const query = validateBrandProductsRequest(
      req.params.brand_id,
      req.query as Record<string, unknown>
    );
    const result = await brandProductService.getBrandProducts(query);
    sendV1Success(res, result.data, result.meta);
  } catch (err) {
    sendV1Error(res, err);
  }
}

export async function getCategoryProductsController(req: Request, res: Response): Promise<void> {
  try {
    const query = validateCategoryProductsRequest(
      req.params.category_id,
      req.query as Record<string, unknown>
    );
    const result = await categoryTreeService.getCategoryProducts(query);
    sendV1Success(res, result.data, result.meta);
  } catch (err) {
    sendV1Error(res, err);
  }
}

export async function getHomepageSectionByIdController(req: Request, res: Response): Promise<void> {
  try {
    const query = validateHomepageSectionByIdRequest(
      req.params.section_id,
      req.query as Record<string, unknown>
    );
    const result = await homepagePlacementService.getPublicSectionProducts(query);
    sendV1Success(res, result.data, result.meta);
  } catch (err) {
    sendV1Error(res, err);
  }
}

export async function getHomepageSectionByCodeController(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const query = validateHomepageSectionByCodeRequest(
      req.params.section_code,
      req.query as Record<string, unknown>
    );
    const result = await homepagePlacementService.getPublicSectionProducts(query);
    sendV1Success(res, result.data, result.meta);
  } catch (err) {
    sendV1Error(res, err);
  }
}

export async function getHomepageBundleController(req: Request, res: Response): Promise<void> {
  try {
    const limitOverride = validateHomepageBundleLimit(req.query as Record<string, unknown>);
    const result = await homepageQueryService.getHomepageSections(limitOverride);
    sendV1Success(res, result.data, result.meta);
  } catch (err) {
    sendV1Error(res, err);
  }
}

export async function getUnifiedProductsController(req: Request, res: Response): Promise<void> {
  try {
    const query = validateUnifiedProductsRequest(req.query as Record<string, unknown>);
    const result = await productQueryService.queryProducts(query);
    sendV1Success(res, result.data, result.meta);
  } catch (err) {
    sendV1Error(res, err);
  }
}

export async function getAdminSectionProductsController(req: Request, res: Response): Promise<void> {
  try {
    const query = validateAdminSectionProductsRequest(
      req.params.section_id,
      req.query as Record<string, unknown>
    );
    const result = await homepagePlacementService.getAdminSectionProducts(query);
    sendV1Success(res, result.data, result.meta);
  } catch (err) {
    sendV1Error(res, err);
  }
}
