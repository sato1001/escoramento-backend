import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../shared/errors/app-error';
import { type AdminTokenPayload, AuthService } from './auth.service';

export interface AuthenticatedRequest extends Request {
  admin?: AdminTokenPayload;
}

export function createRequireAdminAuth(authService: AuthService) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(new UnauthorizedError('Token de autenticação ausente.'));
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      next(new UnauthorizedError('Token de autenticação inválido.'));
      return;
    }

    try {
      req.admin = authService.verifyToken(token);
      next();
    } catch (error) {
      next(error);
    }
  };
}
