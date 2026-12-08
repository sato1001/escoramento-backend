import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedRequest } from './auth.middleware';
import type { LoginInput } from './auth.schemas';
import { AuthService } from './auth.service';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email, password } = req.body as LoginInput;
      const result = await this.authService.login(email, password);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  me = (req: AuthenticatedRequest, res: Response): void => {
    res.status(200).json({
      admin: {
        email: req.admin?.sub,
        role: req.admin?.role,
      },
    });
  };
}
