import type { NextFunction, Request, Response } from 'express';
import type { DocumentService } from '../documents/document.service';
import type { RawUploadedFile } from '../documents/file-validator';
import type { RequestStatus } from './request.domain';
import type {
  CreateRequestInput,
  ListRequestsQuery,
  UpdateRequestInput,
} from './request.schemas';
import { RequestService } from './request.service';

export class RequestController {
  constructor(
    private readonly requestService: RequestService,
    private readonly documentService: DocumentService,
  ) {}

  createPublic = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const body = req.body as CreateRequestInput;
      const files = (req.files as RawUploadedFile[] | undefined) ?? [];

      const result = await this.requestService.createRequest(body);

      if (files.length > 0) {
        try {
          const documents = await this.documentService.uploadDocumentsForRequest(
            result.request.id,
            files,
          );
          res.status(201).json({
            request: result.request,
            lookupToken: result.lookupToken,
            documents,
          });
          return;
        } catch (uploadError) {
          // Compensa a criação da solicitação caso o upload/validação de documentos falhe
          await this.requestService.rollbackCreatedRequest(result.request.id);
          throw uploadError;
        }
      }

      res.status(201).json({
        request: result.request,
        lookupToken: result.lookupToken,
        documents: [],
      });
    } catch (error) {
      next(error);
    }
  };

  getPublicStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { identifier } = req.params as { identifier: string };
      const { token } = req.body as { token: string };
      const result = await this.requestService.getPublicStatus(identifier, token);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  listAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListRequestsQuery;
      const result = await this.requestService.listAdminRequests(query);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  getAdminById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const [request, documents] = await Promise.all([
        this.requestService.getAdminRequestById(id),
        this.documentService.listByRequestId(id),
      ]);
      res.status(200).json({ request, documents });
    } catch (error) {
      next(error);
    }
  };

  updateAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const body = req.body as UpdateRequestInput;
      const request = await this.requestService.updateAdminRequest(id, body);
      res.status(200).json({ request });
    } catch (error) {
      next(error);
    }
  };

  updateAdminStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const { status } = req.body as { status: RequestStatus };
      const request = await this.requestService.updateAdminRequestStatus(id, status);
      res.status(200).json({ request });
    } catch (error) {
      next(error);
    }
  };
}
