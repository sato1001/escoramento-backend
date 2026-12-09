import { z } from 'zod';
import { REQUEST_STATUSES } from './request.domain';

const phoneSchema = z
  .string()
  .trim()
  .min(8, 'Telefone deve ter pelo menos 8 caracteres')
  .max(30, 'Telefone deve ter no máximo 30 caracteres')
  .regex(
    /^[+\d\s()-]+$/,
    'Telefone deve conter apenas números, espaços, parênteses, hífen ou +',
  )
  .refine(
    (val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 8 && digits.length <= 15;
    },
    { message: 'Telefone deve conter entre 8 e 15 dígitos numéricos' },
  );

export const createRequestBodySchema = z.object({
  customerName: z.string().trim().min(2, 'Nome deve ter pelo menos 2 caracteres').max(120),
  customerEmail: z.string().trim().toLowerCase().email('E-mail inválido').max(160),
  customerPhone: phoneSchema,
  description: z
    .string()
    .trim()
    .min(10, 'Descrição deve ter pelo menos 10 caracteres')
    .max(3000),
});

export const publicStatusParamsSchema = z.object({
  identifier: z.string().trim().min(1, 'Identificador é obrigatório'),
});

export const publicStatusBodySchema = z.object({
  token: z.string().trim().min(10, 'Token de consulta inválido'),
});

export const requestIdParamSchema = z.object({
  id: z.string().trim().regex(/^[0-9a-fA-F]{24}$/, 'ID de solicitação inválido'),
});

export const listRequestsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(REQUEST_STATUSES).optional(),
});

export const updateRequestBodySchema = z
  .object({
    customerName: z.string().trim().min(2).max(120).optional(),
    customerEmail: z.string().trim().toLowerCase().email().max(160).optional(),
    customerPhone: phoneSchema.optional(),
    description: z.string().trim().min(10).max(3000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualização.',
  });

export const updateRequestStatusBodySchema = z.object({
  status: z.enum(REQUEST_STATUSES),
});

export type CreateRequestInput = z.infer<typeof createRequestBodySchema>;
export type UpdateRequestInput = z.infer<typeof updateRequestBodySchema>;
export type ListRequestsQuery = z.infer<typeof listRequestsQuerySchema>;
