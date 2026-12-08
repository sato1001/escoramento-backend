import type { StorageProvider } from '../../infrastructure/storage/storage.provider';
import { env } from '../../shared/config/env';
import {
  FileLimitExceededError,
  NotFoundError,
} from '../../shared/errors/app-error';
import type { RequestRepository } from '../requests/request.repository';
import type { DocumentEntity } from './document.model';
import {
  type CreateDocumentPersistenceInput,
  DocumentRepository,
} from './document.repository';
import {
  generateStorageKey,
  MAX_FILES_PER_REQUEST,
  type RawUploadedFile,
  validateUploadedFile,
} from './file-validator';

export interface DocumentDTO {
  id: string;
  requestId: string;
  originalName: string;
  mimeType: string;
  size: number;
  storageProvider: string;
  createdAt: Date;
}

export function toDocumentDTO(entity: DocumentEntity): DocumentDTO {
  return {
    id: entity.id,
    requestId: entity.requestId,
    originalName: entity.originalName,
    mimeType: entity.mimeType,
    size: entity.size,
    storageProvider: entity.storageProvider,
    createdAt: entity.createdAt,
  };
}

export class DocumentService {
  constructor(
    private readonly documentRepository: DocumentRepository,
    private readonly requestRepository: RequestRepository,
    private readonly storageProvider: StorageProvider,
  ) {}

  async uploadDocumentsForRequest(
    requestId: string,
    rawFiles: RawUploadedFile[],
  ): Promise<DocumentDTO[]> {
    if (rawFiles.length === 0) {
      return [];
    }

    const request = await this.requestRepository.findById(requestId);
    if (!request) {
      throw new NotFoundError('Solicitação não encontrada.');
    }

    const existingCount = await this.documentRepository.countByRequestId(requestId);
    if (existingCount + rawFiles.length > MAX_FILES_PER_REQUEST) {
      throw new FileLimitExceededError(
        `Limite máximo de ${MAX_FILES_PER_REQUEST} documentos por solicitação excedido.`,
      );
    }

    // Valida todos os arquivos antes de iniciar qualquer upload
    const validatedFiles = rawFiles.map((file) => validateUploadedFile(file));

    const uploadedKeys: string[] = [];
    const persistenceInputs: CreateDocumentPersistenceInput[] = [];

    try {
      for (const file of validatedFiles) {
        const storageKey = generateStorageKey(requestId, file.canonicalExt);
        const stored = await this.storageProvider.upload({
          key: storageKey,
          buffer: file.buffer,
          mimeType: file.mimeType,
        });
        uploadedKeys.push(stored.key);

        persistenceInputs.push({
          requestId,
          storageKey: stored.key,
          originalName: file.originalName,
          mimeType: file.mimeType,
          size: file.size,
          storageProvider: stored.provider,
        });
      }

      const created = await this.documentRepository.createMany(persistenceInputs);
      return created.map(toDocumentDTO);
    } catch (error) {
      // Compensação: remove objetos já enviados ao storage se a gravação no MongoDB ou um upload subsequente falhar
      await this.compensateUploadedKeys(uploadedKeys);
      throw error;
    }
  }

  async listByRequestId(requestId: string): Promise<DocumentDTO[]> {
    const docs = await this.documentRepository.findByRequestId(requestId);
    return docs.map(toDocumentDTO);
  }

  async deleteDocument(requestId: string, documentId: string): Promise<void> {
    const doc = await this.documentRepository.findByIdAndRequestId(
      documentId,
      requestId,
    );
    if (!doc) {
      throw new NotFoundError('Documento não encontrado para esta solicitação.');
    }

    // Remove primeiro do storage; se falhar, preserva os metadados no MongoDB para reconciliação
    try {
      await this.storageProvider.delete(doc.storageKey);
    } catch (error) {
      console.error(
        `[Reconciliação necessária] Falha ao remover objeto ${doc.storageKey} do storage (${doc.storageProvider}). Metadados preservados no MongoDB.`,
      );
      throw error;
    }

    await this.documentRepository.deleteById(doc.id);
  }

  async getSignedDownloadUrl(
    requestId: string,
    documentId: string,
  ): Promise<{
    url: string;
    expiresInSeconds: number;
    originalName: string;
    mimeType: string;
  }> {
    const doc = await this.documentRepository.findByIdAndRequestId(
      documentId,
      requestId,
    );
    if (!doc) {
      throw new NotFoundError('Documento não encontrado para esta solicitação.');
    }

    const url = await this.storageProvider.getSignedUrl(doc.storageKey);

    return {
      url,
      expiresInSeconds: env.AWS_S3_SIGNED_URL_EXPIRES_SECONDS,
      originalName: doc.originalName,
      mimeType: doc.mimeType,
    };
  }

  private async compensateUploadedKeys(keys: string[]): Promise<void> {
    for (const key of keys) {
      try {
        await this.storageProvider.delete(key);
      } catch {
        console.error(
          `[Compensação falhou] Não foi possível excluir objeto órfão ${key} do storage.`,
        );
      }
    }
  }
}
