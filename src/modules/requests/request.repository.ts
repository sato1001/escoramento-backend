import mongoose from 'mongoose';
import type { RequestStatus } from './request.domain';
import { type RequestEntity, type RequestMongoDocument, RequestModel } from './request.model';

export interface CreateRequestPersistenceInput {
  protocolCode: string;
  lookupTokenHash: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  description: string;
}

export interface UpdateRequestPersistenceInput {
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  description?: string;
}

export interface PaginatedRequestsResult {
  items: RequestEntity[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function toEntity(doc: RequestMongoDocument): RequestEntity {
  return {
    id: doc._id.toString(),
    protocolCode: doc.protocolCode,
    lookupTokenHash: doc.lookupTokenHash,
    customerName: doc.customerName,
    customerEmail: doc.customerEmail,
    customerPhone: doc.customerPhone,
    description: doc.description,
    status: doc.status,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export class RequestRepository {
  async create(input: CreateRequestPersistenceInput): Promise<RequestEntity> {
    const doc = await RequestModel.create({
      ...input,
      status: 'PENDING',
    });
    return toEntity(doc);
  }

  async findById(id: string): Promise<RequestEntity | null> {
    if (!mongoose.isValidObjectId(id)) {
      return null;
    }
    const doc = await RequestModel.findById(id).exec();
    return doc ? toEntity(doc) : null;
  }

  async findByIdentifier(identifier: string): Promise<RequestEntity | null> {
    if (mongoose.isValidObjectId(identifier)) {
      const byId = await RequestModel.findById(identifier).exec();
      if (byId) {
        return toEntity(byId);
      }
    }
    const byProtocol = await RequestModel.findOne({ protocolCode: identifier }).exec();
    return byProtocol ? toEntity(byProtocol) : null;
  }

  async findPaginated(params: {
    page: number;
    limit: number;
    status?: RequestStatus;
  }): Promise<PaginatedRequestsResult> {
    const filter: Record<string, unknown> = {};
    if (params.status) {
      filter.status = params.status;
    }

    const skip = (params.page - 1) * params.limit;
    const [docs, total] = await Promise.all([
      RequestModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(params.limit)
        .exec(),
      RequestModel.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map(toEntity),
      total,
      page: params.page,
      limit: params.limit,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    };
  }

  async updateFields(
    id: string,
    input: UpdateRequestPersistenceInput,
  ): Promise<RequestEntity | null> {
    const doc = await RequestModel.findByIdAndUpdate(
      id,
      { $set: input },
      { new: true, runValidators: true },
    ).exec();
    return doc ? toEntity(doc) : null;
  }

  async updateStatusIfCurrent(
    id: string,
    expectedStatus: RequestStatus,
    nextStatus: RequestStatus,
  ): Promise<RequestEntity | null> {
    const doc = await RequestModel.findOneAndUpdate(
      { _id: id, status: expectedStatus },
      { $set: { status: nextStatus } },
      { new: true, runValidators: true },
    ).exec();
    return doc ? toEntity(doc) : null;
  }

  async deleteById(id: string): Promise<void> {
    await RequestModel.findByIdAndDelete(id).exec();
  }
}
