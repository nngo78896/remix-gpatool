/**
 * @file server/app.ts
 * @description Express application adapter compatible with both Vercel Serverless Functions
 * and the local Node.js server (`server.ts`).
 */

import dotenv from 'dotenv';
import express, { Express, NextFunction, Request, Response } from 'express';
import { createAdminRouter } from '../admin_page/server/adminRouter';
import {
  handleAdvisor,
  handleHealth,
  handlePublicCatalog,
  handlePublicProducts,
  handlePublicPromotions,
  handlePublicSeo,
} from './services/publicService';
import type { ApiRequest, ApiResponse } from './types/http';
import { readJsonBody } from './utils/http';
import { createV1Router } from './v1/routes/v1Router';

dotenv.config();

let cachedApiApp: Express | null = null;

function preParsedJsonMiddleware(req: Request, res: Response, next: NextFunction): void {
  const apiReq = req as unknown as ApiRequest;

  if (apiReq.body !== undefined) {
    apiReq._body = true;
    next();
    return;
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    next();
    return;
  }

  readJsonBody(apiReq)
    .then((parsed) => {
      apiReq.body = parsed;
      apiReq._body = true;
      next();
    })
    .catch((err: unknown) => {
      if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
        res.status(413).json({
          error: 'Dữ liệu gửi lên vượt quá giới hạn cho phép (5MB).',
        });
        return;
      }
      apiReq.body = {};
      apiReq._body = true;
      next();
    });
}

export function mountApiRoutes(app: Express): void {
  app.set('trust proxy', true);
  app.use('/api', preParsedJsonMiddleware);

  app.get('/api/health', async (req: Request, res: Response) => {
    await handleHealth(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  app.post('/api/advisor', async (req: Request, res: Response) => {
    await handleAdvisor(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  app.get('/api/public/seo', async (req: Request, res: Response) => {
    await handlePublicSeo(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  app.get('/api/public/promotions', async (req: Request, res: Response) => {
    await handlePublicPromotions(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  app.get('/api/public/catalog', async (req: Request, res: Response) => {
    await handlePublicCatalog(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  app.get('/api/public/products', async (req: Request, res: Response) => {
    await handlePublicProducts(req as unknown as ApiRequest, res as unknown as ApiResponse);
  });

  app.use('/api/v1', createV1Router());
  app.use('/api/admin', createAdminRouter());

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint không tồn tại.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled API error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Lỗi xử lý yêu cầu phía máy chủ.' });
    }
  });
}

export function getApiApp(): Express {
  if (!cachedApiApp) {
    const app = express();
    mountApiRoutes(app);
    cachedApiApp = app;
  }
  return cachedApiApp;
}

export async function invokeAdminApi(req: ApiRequest, res: ApiResponse): Promise<void> {
  const app = getApiApp();

  if (req.url && !req.url.startsWith('/api/')) {
    const normalized = req.url.startsWith('/') ? req.url : `/${req.url}`;
    req.url = normalized.startsWith('/admin') ? `/api${normalized}` : `/api/admin${normalized}`;
  } else if (!req.url) {
    req.url = '/api/admin';
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    res.once('finish', finish);
    res.once('close', finish);

    app(req as unknown as Request, res as unknown as Response, () => {
      if (!res.writableEnded) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'API endpoint không tồn tại.' }));
      }
      finish();
    });
  });
}

export async function invokeV1Api(req: ApiRequest, res: ApiResponse): Promise<void> {
  const app = getApiApp();

  if (req.url && !req.url.startsWith('/api/')) {
    const normalized = req.url.startsWith('/') ? req.url : `/${req.url}`;
    req.url = normalized.startsWith('/v1') ? `/api${normalized}` : `/api/v1${normalized}`;
  } else if (!req.url) {
    req.url = '/api/v1';
  }

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    res.once('finish', finish);
    res.once('close', finish);

    app(req as unknown as Request, res as unknown as Response, () => {
      if (!res.writableEnded) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            success: false,
            error_code: 'ENDPOINT_NOT_FOUND',
            message: 'Đường dẫn API v1 không tồn tại.',
          })
        );
      }
      finish();
    });
  });
}
