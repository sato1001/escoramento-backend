import mongoose, { type Document, Schema } from 'mongoose';
import { REQUEST_STATUSES, type RequestStatus } from './request.domain';

export interface RequestEntity {
  id: string;
  protocolCode: string;
  lookupTokenHash: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  description: string;
  status: RequestStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface RequestMongoDocument extends Document {
  protocolCode: string;
  lookupTokenHash: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  description: string;
  status: RequestStatus;
  createdAt: Date;
  updatedAt: Date;
}

const requestSchema = new Schema<RequestMongoDocument>(
  {
    protocolCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
    },
    lookupTokenHash: {
      type: String,
      required: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    customerPhone: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: REQUEST_STATUSES,
      default: 'PENDING',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

requestSchema.index({ status: 1, createdAt: -1 });

export const RequestModel = mongoose.model<RequestMongoDocument>('Request', requestSchema);
