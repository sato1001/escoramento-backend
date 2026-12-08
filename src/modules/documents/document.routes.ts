import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../../shared/middleware/validate';
import { DocumentController } from './document.controller';
import { uploadDocumentsMiddleware } from './upload.middleware';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const requestIdParamSchema = z.object({
  id: z.string().trim().regex(objectIdRegex, 'ID de solicitação inválido'),
});

const documentParamsSchema = z.object({
  id: z.string().trim().regex(objectIdRegex, 'ID de solicitação inválido'),
  documentId: z.string().trim().regex(objectIdRegex, 'ID de documento inválido'),
});

export function createAdminDocumentRouter(controller: DocumentController): Router {
  const router = Router();

  router.post(
    '/:id/documents',
    validate({ params: requestIdParamSchema }),
    uploadDocumentsMiddleware,
    controller.uploadAdmin,
  );

  router.delete(
    '/:id/documents/:documentId',
    validate({ params: documentParamsSchema }),
    controller.deleteAdmin,
  );

  router.get(
    '/:id/documents/:documentId/url',
    validate({ params: documentParamsSchema }),
    controller.getSignedUrlAdmin,
  );

  return router;
}

export function createLocalDownloadRouter(controller: DocumentController): Router {
  const router = Router();
  router.get('/local-download', controller.downloadLocalSigned);
  return router;
}
