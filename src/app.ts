import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from './docs/openapi';
import { isDatabaseConnected } from './infrastructure/database/mongodb';
import { LocalStorageProvider } from './infrastructure/storage/local-storage.provider';
import { createStorageProvider } from './infrastructure/storage/storage.factory';
import type { StorageProvider } from './infrastructure/storage/storage.provider';
import { AuthController } from './modules/auth/auth.controller';
import { createRequireAdminAuth } from './modules/auth/auth.middleware';
import { createAuthRouter } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { DocumentController } from './modules/documents/document.controller';
import { DocumentRepository } from './modules/documents/document.repository';
import {
  createAdminDocumentRouter,
  createLocalDownloadRouter,
} from './modules/documents/document.routes';
import { DocumentService } from './modules/documents/document.service';
import { RequestController } from './modules/requests/request.controller';
import { RequestRepository } from './modules/requests/request.repository';
import {
  createAdminRequestRouter,
  createPublicRequestRouter,
} from './modules/requests/request.routes';
import { RequestService } from './modules/requests/request.service';
import { env } from './shared/config/env';
import { errorHandler } from './shared/middleware/error-handler';
import { authLoginLimiter, publicRequestsLimiter } from './shared/middleware/rate-limit';
import { requestLogger } from './shared/middleware/request-logger';

export interface AppDependencies {
  storageProvider?: StorageProvider;
}

export function createApp(deps: AppDependencies = {}) {
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(requestLogger);
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((item) => item.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  const storageProvider = deps.storageProvider ?? createStorageProvider();

  const authService = new AuthService();
  const authController = new AuthController(authService);
  const requireAdminAuth = createRequireAdminAuth(authService);

  const requestRepository = new RequestRepository();
  const documentRepository = new DocumentRepository();

  const requestService = new RequestService(requestRepository);
  const documentService = new DocumentService(
    documentRepository,
    requestRepository,
    storageProvider,
  );

  const requestController = new RequestController(requestService, documentService);
  const documentController = new DocumentController(
    documentService,
    storageProvider instanceof LocalStorageProvider ? storageProvider : undefined,
  );

  app.get('/health', (_req, res) => {
    const dbConnected = isDatabaseConnected();
    const statusCode = dbConnected ? 200 : 503;
    res.status(statusCode).json({
      status: dbConnected ? 'ok' : 'degraded',
      database: dbConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api-docs.json', (_req, res) => {
    res.status(200).json(openApiSpec);
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use('/api/requests', publicRequestsLimiter, createPublicRequestRouter(requestController));
  app.use('/api/documents', createLocalDownloadRouter(documentController));
  app.use('/api/admin/auth/login', authLoginLimiter);
  app.use('/api/admin/auth', createAuthRouter(authController, requireAdminAuth));

  app.use(
    '/api/admin/requests',
    requireAdminAuth,
    createAdminRequestRouter(requestController),
    createAdminDocumentRouter(documentController),
  );

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Rota não encontrada.',
      },
    });
  });

  app.use(errorHandler);

  return app;
}
