import { describe, expect, it } from 'vitest';
import {
  assertValidStatusTransition,
  canTransitionStatus,
  getAllowedNextStatuses,
} from '../../src/modules/requests/request.domain';
import { createRequestBodySchema } from '../../src/modules/requests/request.schemas';
import { InvalidStatusTransitionError } from '../../src/shared/errors/app-error';

describe('Request Domain - Regras de transição de status', () => {
  it('permite PENDING -> UNDER_REVIEW', () => {
    expect(canTransitionStatus('PENDING', 'UNDER_REVIEW')).toBe(true);
    expect(() => assertValidStatusTransition('PENDING', 'UNDER_REVIEW')).not.toThrow();
  });

  it('permite PENDING -> CANCELLED', () => {
    expect(canTransitionStatus('PENDING', 'CANCELLED')).toBe(true);
    expect(() => assertValidStatusTransition('PENDING', 'CANCELLED')).not.toThrow();
  });

  it('permite UNDER_REVIEW -> APPROVED', () => {
    expect(canTransitionStatus('UNDER_REVIEW', 'APPROVED')).toBe(true);
    expect(() => assertValidStatusTransition('UNDER_REVIEW', 'APPROVED')).not.toThrow();
  });

  it('permite UNDER_REVIEW -> CANCELLED', () => {
    expect(canTransitionStatus('UNDER_REVIEW', 'CANCELLED')).toBe(true);
    expect(() => assertValidStatusTransition('UNDER_REVIEW', 'CANCELLED')).not.toThrow();
  });

  it('rejeita PENDING -> APPROVED diretamente', () => {
    expect(canTransitionStatus('PENDING', 'APPROVED')).toBe(false);
    expect(() => assertValidStatusTransition('PENDING', 'APPROVED')).toThrow(
      InvalidStatusTransitionError,
    );
  });

  it('rejeita qualquer alteração a partir de APPROVED (estado final)', () => {
    expect(getAllowedNextStatuses('APPROVED')).toEqual([]);
    expect(canTransitionStatus('APPROVED', 'PENDING')).toBe(false);
    expect(canTransitionStatus('APPROVED', 'UNDER_REVIEW')).toBe(false);
    expect(canTransitionStatus('APPROVED', 'CANCELLED')).toBe(false);
    expect(() => assertValidStatusTransition('APPROVED', 'PENDING')).toThrow(
      InvalidStatusTransitionError,
    );
  });

  it('rejeita qualquer alteração a partir de CANCELLED (estado final)', () => {
    expect(getAllowedNextStatuses('CANCELLED')).toEqual([]);
    expect(canTransitionStatus('CANCELLED', 'APPROVED')).toBe(false);
    expect(canTransitionStatus('CANCELLED', 'PENDING')).toBe(false);
    expect(canTransitionStatus('CANCELLED', 'UNDER_REVIEW')).toBe(false);
    expect(() => assertValidStatusTransition('CANCELLED', 'APPROVED')).toThrow(
      InvalidStatusTransitionError,
    );
  });

  it('rejeita dados inválidos no schema de criação', () => {
    const result = createRequestBodySchema.safeParse({
      customerName: 'A',
      customerEmail: 'email-invalido',
      customerPhone: '123',
      description: 'curta',
    });
    expect(result.success).toBe(false);
  });
});
