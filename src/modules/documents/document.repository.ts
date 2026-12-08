import mongoose from 'mongoose';
import type { StorageProviderName } from '../../infrastructure/storage/storage.provider';
import {
  type DocumentEntity,
  type DocumentMongoDocument,
  DocumentModel,
} from './document.model';
import type { AllowedMimeType } from './file-validator';

export interface CreateDocumentPersistenceInput {
  requestId: string;
  storageKey: string;
  originalName: string;
  mimeType: AllowedMimeType;
  size: number;
  storageProvider: StorageProviderName;
}

function toEntity(doc: DocumentMongoDocument): DocumentEntity {
  return {
    id: doc._id.toString(),
    requestId: doc.requestId.toString(),
    storageKey: doc.storageKey,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    size: doc.size,
    storageProvider: doc.storageProvider,
    createdAt: doc.createdAt,
  };
}

export class DocumentRepository {
  async createMany(
    inputs: CreateDocumentPersistenceInput[],
  ): Promise<DocumentEntity[]> {
    if (inputs.length === 0) {
      return [];
    }
    const docs = await DocumentModel.insertMany(
      inputs.map((item) => ({
        ...item,
        requestId: new mongoose.Types.ObjectId(item.requestId),
      })),
    );
    return docs.map(toEntity);
  }

  async findByRequestId(requestId: string): Promise<DocumentEntity[]> {
    if (!mongoose.isValidObjectId(requestId)) {
      return [];
    }
    const docs = await DocumentModel.find({ requestId }).sort({ createdAt: 1 }).exec();
    return docs.map(toEntity);
  }

  async countByRequestId(requestId: string): Promise<number> {
    if (!mongoose.isValidObjectId(requestId)) {
      return 0;
    }
    return DocumentModel.countDocuments({ requestId }).exec();
  }

  async findByIdAndRequestId(
    documentId: string,
    requestId: string,
  ): Promise<DocumentEntity | null> {
    if (!mongoose.isValidObjectId(documentId) || !mongoose.isValidObjectId(requestId)) {
      return null;
    }
    const doc = await DocumentModel.findOne({
      _id: documentId,
      requestId,
    }).exec();
    return doc ? toEntity(doc) : null;
  }

  async deleteById(documentId: string): Promise<void> {
    await DocumentModel.findByIdAndDelete(documentId).exec();
  }
}
