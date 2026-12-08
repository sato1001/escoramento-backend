export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INVALID_STATUS_TRANSITION'
  | 'INVALID_FILE'
  | 'FILE_LIMIT_EXCEEDED'
  | 'STORAGE_ERROR'
  | 'CONFLICT'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number,
    code: ErrorCode,
    details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Dados inválidos.', details?: unknown) {
    super(message, 400, 'VALIDATION_ERROR', details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Recurso não encontrado.') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Não autorizado.') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Acesso negado.') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class InvalidStatusTransitionError extends AppError {
  constructor(message = 'Transição de status não permitida.', details?: unknown) {
    super(message, 422, 'INVALID_STATUS_TRANSITION', details);
  }
}

export class InvalidFileError extends AppError {
  constructor(message = 'Arquivo inválido.', details?: unknown) {
    super(message, 400, 'INVALID_FILE', details);
  }
}

export class FileLimitExceededError extends AppError {
  constructor(message = 'Limite de arquivos excedido.') {
    super(message, 400, 'FILE_LIMIT_EXCEEDED');
  }
}

export class StorageError extends AppError {
  constructor(message = 'Falha no serviço de armazenamento.') {
    super(message, 502, 'STORAGE_ERROR');
  }
}
