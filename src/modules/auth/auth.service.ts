import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../shared/config/env';
import { UnauthorizedError } from '../../shared/errors/app-error';

export interface AdminTokenPayload {
  sub: string;
  role: 'ADMIN';
}

export class AuthService {
  async login(
    email: string,
    password: string,
  ): Promise<{ token: string; expiresIn: string; admin: { email: string; role: 'ADMIN' } }> {
    const normalizedEmail = email.trim().toLowerCase();
    const configuredEmail = env.ADMIN_EMAIL.trim().toLowerCase();

    if (normalizedEmail !== configuredEmail) {
      throw new UnauthorizedError('Credenciais inválidas.');
    }

    const passwordMatches = await bcrypt.compare(password, env.ADMIN_PASSWORD_HASH);
    if (!passwordMatches) {
      throw new UnauthorizedError('Credenciais inválidas.');
    }

    const payload: AdminTokenPayload = {
      sub: configuredEmail,
      role: 'ADMIN',
    };

    const token = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
    });

    return {
      token,
      expiresIn: env.JWT_EXPIRES_IN,
      admin: {
        email: configuredEmail,
        role: 'ADMIN',
      },
    };
  }

  verifyToken(token: string): AdminTokenPayload {
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
      if (!decoded || typeof decoded.sub !== 'string' || decoded.role !== 'ADMIN') {
        throw new UnauthorizedError('Token administrativo inválido.');
      }
      return {
        sub: decoded.sub,
        role: 'ADMIN',
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError('Token administrativo inválido ou expirado.');
    }
  }
}
