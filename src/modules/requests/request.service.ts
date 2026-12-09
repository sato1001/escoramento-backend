import {
  InvalidStatusTransitionError,
  NotFoundError,
  UnauthorizedError,
} from '../../shared/errors/app-error';
import {
  generateLookupToken,
  generateProtocolCode,
  hashLookupToken,
  verifyLookupToken,
} from '../../shared/utils/crypto';
import {
  assertValidStatusTransition,
  getAllowedNextStatuses,
  type RequestStatus,
} from './request.domain';
import type { RequestEntity } from './request.model';
import { RequestRepository } from './request.repository';
import type {
  CreateRequestInput,
  ListRequestsQuery,
  UpdateRequestInput,
} from './request.schemas';

export interface PublicRequestDTO {
  id: string;
  protocolCode: string;
  status: RequestStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminRequestDTO {
  id: string;
  protocolCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  description: string;
  status: RequestStatus;
  allowedNextStatuses: readonly RequestStatus[];
  createdAt: Date;
  updatedAt: Date;
}

function toAdminDTO(entity: RequestEntity): AdminRequestDTO {
  return {
    id: entity.id,
    protocolCode: entity.protocolCode,
    customerName: entity.customerName,
    customerEmail: entity.customerEmail,
    customerPhone: entity.customerPhone,
    description: entity.description,
    status: entity.status,
    allowedNextStatuses: getAllowedNextStatuses(entity.status),
    createdAt: entity.createdAt,
    updatedAt: entity.updatedAt,
  };
}

export class RequestService {
  constructor(private readonly requestRepository: RequestRepository) {}

  async createRequest(input: CreateRequestInput): Promise<{
    request: AdminRequestDTO;
    lookupToken: string;
  }> {
    const lookupToken = generateLookupToken();
    const lookupTokenHash = hashLookupToken(lookupToken);
    const protocolCode = generateProtocolCode();

    const created = await this.requestRepository.create({
      protocolCode,
      lookupTokenHash,
      customerName: input.customerName,
      customerEmail: input.customerEmail,
      customerPhone: input.customerPhone,
      description: input.description,
    });

    return {
      request: toAdminDTO(created),
      lookupToken,
    };
  }

  async rollbackCreatedRequest(id: string): Promise<void> {
    await this.requestRepository.deleteById(id);
  }

  async getPublicStatus(identifier: string, token: string): Promise<PublicRequestDTO> {
    const request = await this.requestRepository.findByIdentifier(identifier);
    if (!request) {
      throw new NotFoundError('Solicitação não encontrada.');
    }

    const valid = verifyLookupToken(token, request.lookupTokenHash);
    if (!valid) {
      throw new UnauthorizedError('Token de consulta inválido.');
    }

    return {
      id: request.id,
      protocolCode: request.protocolCode,
      status: request.status,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
    };
  }

  async listAdminRequests(query: ListRequestsQuery) {
    const result = await this.requestRepository.findPaginated(query);
    return {
      items: result.items.map(toAdminDTO),
      meta: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
      },
    };
  }

  async getAdminRequestById(id: string): Promise<AdminRequestDTO> {
    const request = await this.requestRepository.findById(id);
    if (!request) {
      throw new NotFoundError('Solicitação não encontrada.');
    }
    return toAdminDTO(request);
  }

  async updateAdminRequest(id: string, input: UpdateRequestInput): Promise<AdminRequestDTO> {
    const updated = await this.requestRepository.updateFields(id, input);
    if (!updated) {
      throw new NotFoundError('Solicitação não encontrada.');
    }
    return toAdminDTO(updated);
  }

  async updateAdminRequestStatus(
    id: string,
    nextStatus: RequestStatus,
  ): Promise<AdminRequestDTO> {
    const existing = await this.requestRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Solicitação não encontrada.');
    }

    assertValidStatusTransition(existing.status, nextStatus);

    const updated = await this.requestRepository.updateStatusIfCurrent(
      id,
      existing.status,
      nextStatus,
    );
    if (!updated) {
      throw new InvalidStatusTransitionError(
        'Conflito de concorrência: o status da solicitação foi alterado simultaneamente.',
      );
    }
    return toAdminDTO(updated);
  }
}
