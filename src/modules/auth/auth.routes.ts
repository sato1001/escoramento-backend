import { type RequestHandler, Router } from 'express';
import { validate } from '../../shared/middleware/validate';
import { AuthController } from './auth.controller';
import { loginBodySchema } from './auth.schemas';

export function createAuthRouter(
  controller: AuthController,
  requireAdminAuth: RequestHandler,
): Router {
  const router = Router();

  router.post('/login', validate({ body: loginBodySchema }), controller.login);
  router.get('/me', requireAdminAuth, controller.me);

  return router;
}
