/**
 * @file server.ts
 * @description Local Node.js + Express entry point for development (port 3000 with Vite middleware)
 * and standalone Node production serving (`dist/`). All REST API routes are shared with
 * Vercel Serverless Functions via `/server/app.ts` and `/server/services/*`.
 */

import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildSitemapXml } from './admin_page/server/seoAnalyzer';
import {
  findMatchingRedirect,
  injectStorefrontSeoHtml,
  resolveRequestOrigin,
} from './admin_page/server/storefrontSeo';
import { mountApiRoutes } from './server/app';
import { getDb } from './server/repositories/storeRepository';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function isHtmlPageRequest(req: Request): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const p = req.path || '/';
  if (
    p.startsWith('/api/') ||
    p.startsWith('/@') ||
    p.startsWith('/src/') ||
    p.startsWith('/admin_page/') ||
    p.startsWith('/node_modules/') ||
    p.startsWith('/assets/') ||
    p.startsWith('/fonts/')
  ) {
    return false;
  }
  if (/\.[a-z0-9]{1,8}$/i.test(p)) {
    return false;
  }
  return true;
}

async function startServer(): Promise<void> {
  const app = express();

  // Mount all shared REST API routes (/api/health, /api/advisor, /api/public/*, /api/admin/*)
  mountApiRoutes(app);

  // Robots.txt chuẩn SEO với đường dẫn Sitemap tự động khớp tên miền thực tế
  app.get('/robots.txt', async (req: Request, res: Response) => {
    const db = await getDb();
    const origin = resolveRequestOrigin(req, db);
    const sitemapLine = `Sitemap: ${origin}/sitemap.xml`;
    let robotsText = (db.seoConfig.robotsTxt || 'User-agent: *\nAllow: /\nDisallow: /admin').trim();
    if (/^Sitemap:/im.test(robotsText)) {
      robotsText = robotsText.replace(/^Sitemap:.*$/im, sitemapLine);
    } else {
      robotsText = `${robotsText}\n${sitemapLine}`;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(`${robotsText}\n`);
  });

  // Sitemap XML đầy đủ danh mục, nhóm nổi bật, thương hiệu, sản phẩm (kèm ảnh) & bài viết
  app.get('/sitemap.xml', async (req: Request, res: Response) => {
    const db = await getDb();
    if (!db.seoConfig.sitemapEnabled) {
      res.status(404).end();
      return;
    }
    const origin = resolveRequestOrigin(req, db);
    const { xml } = buildSitemapXml(db, origin);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(xml);
  });

  // Middleware thực thi quy tắc chuyển hướng 301/302 do Admin cấu hình
  app.use(async (req: Request, res: Response, next) => {
    if (!isHtmlPageRequest(req)) {
      next();
      return;
    }
    try {
      const db = await getDb();
      const matched = findMatchingRedirect(req.path, db);
      if (matched) {
        res.redirect(matched.statusCode, matched.toPath);
        return;
      }
    } catch {
      // Không chặn hiển thị trang nếu đọc redirect rule lỗi
    }
    next();
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(async (req: Request, res: Response, next) => {
      if (!isHtmlPageRequest(req)) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawTemplate = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const db = await getDb();
        const seoHtml = injectStorefrontSeoHtml(transformed, req, db);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(seoHtml);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', async (req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        try {
          const rawHtml = fs.readFileSync(indexHtml, 'utf-8');
          const db = await getDb();
          const seoHtml = injectStorefrontSeoHtml(rawHtml, req, db);
          res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(seoHtml);
        } catch {
          res.sendFile(indexHtml);
        }
      } else {
        res.status(404).send('Không tìm thấy giao diện đã biên dịch.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GPA (Gia Phúc Ân) Tools Storefront đang chạy tại http://localhost:${PORT}`);
  });
}

startServer();
