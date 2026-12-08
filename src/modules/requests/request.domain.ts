import { InvalidStatusTransitionError } from '../../shared/errors/app-error';

export const REQUEST_STATUSES = [
  'PENDING',
  'UNDER_REVIEW',
  'APPROVED',
  'CANCELLED',
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

const ALLOWED_TRANSITIONS: Record<RequestStatus, readonly RequestStatus[]> = {
  PENDING: ['UNDER_REVIEW', 'CANCELLED'],
  UNDER_REVIEW: ['APPROVED', 'CANCELLED'],
  APPROVED: [],
  CANCELLED: [],
};

export function getAllowedNextStatuses(current: RequestStatus): readonly RequestStatus[] {
  return ALLOWED_TRANSITIONS[current];
}

export function canTransitionStatus(from: RequestStatus, to: RequestStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertValidStatusTransition(from: RequestStatus, to: RequestStatus): void {
  if (!canTransitionStatus(from, to)) {
    throw new InvalidStatusTransitionError(
      `Não é permitido alterar o status de ${from} para ${to}.`,
      {
        currentStatus: from,
        attemptedStatus: to,
        allowedNextStatuses: getAllowedNextStatuses(from),
      },
    );
  }
}
