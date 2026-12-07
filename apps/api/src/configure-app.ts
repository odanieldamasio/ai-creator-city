import type { INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

/** HTTP settings shared by the server and the integration tests. */
export function configureApp(app: INestApplication): void {
  const express = app as NestExpressApplication;
  // The web app proxies same-origin `/api/*` requests to this service (research R3).
  app.setGlobalPrefix('api');
  // Requests arrive through the Next.js server on the same host, which sets X-Forwarded-For; trust
  // only that loopback hop so `req.ip` is the browser's address (security events, FR-041).
  express.set('trust proxy', 'loopback');
  express.disable('x-powered-by');
}
