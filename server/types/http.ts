/**
 * @file server/types/http.ts
 * @description Unified TypeScript HTTP request/response types compatible with Vercel Serverless Functions and Express.
 */

import type { IncomingMessage, ServerResponse } from 'node:http';

export interface ApiRequest extends IncomingMessage {
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
  cookies?: Record<string, string>;
  params?: Record<string, string>;
  path?: string;
  originalUrl?: string;
  ip?: string;
  _body?: boolean;
}

export interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (data: unknown) => void;
  send?: (body: unknown) => void;
}
