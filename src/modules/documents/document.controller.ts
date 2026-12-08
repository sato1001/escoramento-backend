import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { LocalStorageProvider } from '../../infrastructure/storage/local-storage.provider';
import { UnauthorizedError, ValidationError } from '../../shared/errors/app-error';
import { DocumentService } from './document.service';
import type { RawUploadedFile } from './file-validator';

export class DocumentController {
  constructor(
    private readonly documentService: DocumentService,
    private readonly localStorageProvider?: LocalStorageProvider,
  ) {}

  uploadAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params as { id: string };
      const files = (req.files as RawUploadedFile[] | undefined) ?? [];

      if (files.length === 0) {
        throw new ValidationError('Selecione ao menos um arquivo para enviar.');
      }

      const documents = await this.documentService.uploadDocumentsForRequest(id, files);
      res.status(201).json({ documents });
    } catch (error) {
      next(error);
    }
  };

  deleteAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id, documentId } = req.params as { id: string; documentId: string };
      await this.documentService.deleteDocument(id, documentId);
      res.status(200).json({ message: 'Documento removido com sucesso.' });
    } catch (error) {
      next(error);
    }
  };

  getSignedUrlAdmin = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { id, documentId } = req.params as { id: string; documentId: string };
      const result = await this.documentService.getSignedDownloadUrl(id, documentId);

      // Se for URL relativa do storage local, prefixa com o host da requisição atual
      const url = result.url.startsWith('/')
        ? `${req.protocol}://${req.get('host')}${result.url}`
        : result.url;

      res.status(200).json({
        ...result,
        url,
      });
    } catch (error) {
      next(error);
    }
  };

  downloadLocalSigned = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      if (!this.localStorageProvider) {
        res.status(404).json({
          error: { code: 'NOT_FOUND', message: 'Download local não habilitado.' },
        });
        return;
      }

      const key = String(req.query.key ?? '');
      const expires = Number(req.query.expires ?? '');
      const sig = String(req.query.sig ?? '');

      if (!key || !sig || !this.localStorageProvider.verifySignature(key, expires, sig)) {
        throw new UnauthorizedError('Link de download inválido ou expirado.');
      }

      const buffer = await this.localStorageProvider.readFile(key);
      const ext = path.extname(key).toLowerCase();
      const contentType =
        ext === '.pdf'
          ? 'application/pdf'
          : ext === '.png'
            ? 'image/png'
            : 'image/jpeg';

      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Disposition', `inline; filename="${path.basename(key)}"`);
      res.status(200).send(buffer);
    } catch (error) {
      next(error);
    }
  };
}
