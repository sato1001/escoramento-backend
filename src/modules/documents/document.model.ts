import mongoose, { type Document, Schema, Types } from 'mongoose';
import type { StorageProviderName } from '../../infrastructure/storage/storage.provider';
import type { AllowedMimeType } from './file-validator';

export interface DocumentEntity {
  id: string;
  requestId: string;
  storageKey: string;
  originalName: string;
  mimeType: AllowedMimeType;
  size: number;
  storageProvider: StorageProviderName;
  createdAt: Date;
}

export interface DocumentMongoDocument extends Document {
  requestId: Types.ObjectId;
  storageKey: string;
  originalName: string;
  mimeType: AllowedMimeType;
  size: number;
  storageProvider: StorageProviderName;
  createdAt: Date;
}

const documentSchema = new Schema<DocumentMongoDocument>(
  {
    requestId: {
      type: Schema.Types.ObjectId,
      ref: 'Request',
      required: true,
      index: true,
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    mimeType: {
      type: String,
      enum: ['application/pdf', 'image/png', 'image/jpeg'],
      required: true,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
    },
    storageProvider: {
      type: String,
      enum: ['local', 'minio', 's3'],
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  },
);

export const DocumentModel = mongoose.model<DocumentMongoDocument>(
  'Document',
  documentSchema,
);
