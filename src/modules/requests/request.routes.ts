import { Router } from 'express';
import { validate } from '../../shared/middleware/validate';
import { uploadDocumentsMiddleware } from '../documents/upload.middleware';
import { RequestController } from './request.controller';
import {
  createRequestBodySchema,
  listRequestsQuerySchema,
  publicStatusBodySchema,
  publicStatusParamsSchema,
  requestIdParamSchema,
  updateRequestBodySchema,
  updateRequestStatusBodySchema,
} from './request.schemas';

export function createPublicRequestRouter(controller: RequestController): Router {
  const router = Router();

  router.post(
    '/',
    uploadDocumentsMiddleware,
    validate({ body: createRequestBodySchema }),
    controller.createPublic,
  );

  router.post(
    '/:identifier/status',
    validate({ params: publicStatusParamsSchema, body: publicStatusBodySchema }),
    controller.getPublicStatus,
  );

  return router;
}

export function createAdminRequestRouter(controller: RequestController): Router {
  const router = Router();

  router.get(
    '/',
    validate({ query: listRequestsQuerySchema }),
    controller.listAdmin,
  );

  router.get(
    '/:id',
    validate({ params: requestIdParamSchema }),
    controller.getAdminById,
  );

  router.patch(
    '/:id',
    validate({ params: requestIdParamSchema, body: updateRequestBodySchema }),
    controller.updateAdmin,
  );

  router.patch(
    '/:id/status',
    validate({ params: requestIdParamSchema, body: updateRequestStatusBodySchema }),
    controller.updateAdminStatus,
  );

  return router;
}
