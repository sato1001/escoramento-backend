import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    CORS_ORIGIN: z.string().default('http://localhost:3000'),
    MONGODB_URI: z.string().min(1, 'MONGODB_URI é obrigatória').default('mongodb://localhost:27017/escoramento'),
    STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
    LOCAL_STORAGE_DIR: z.string().default('./uploads'),
    LOCAL_SIGNED_URL_SECRET: z.string().min(8).default('dev-local-signed-url-secret-change-in-prod'),
    AWS_REGION: z.string().default('us-east-1'),
    AWS_S3_BUCKET: z.string().optional().default(''),
    AWS_ACCESS_KEY_ID: z.string().optional().default(''),
    AWS_SECRET_ACCESS_KEY: z.string().optional().default(''),
    AWS_S3_SIGNED_URL_EXPIRES_SECONDS: z.coerce.number().int().positive().default(300),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET deve ter ao menos 16 caracteres').default('dev-jwt-secret-change-in-production-min-16-chars'),
    JWT_EXPIRES_IN: z.string().default('8h'),
    ADMIN_EMAIL: z.string().email().default('admin@escoramento.com'),
    ADMIN_PASSWORD_HASH: z.string().min(1).default('$2b$10$dummyhashfordevonlyreplaceinprod'),
  })
  .superRefine((data, ctx) => {
    if (data.STORAGE_PROVIDER === 's3') {
      if (!data.AWS_S3_BUCKET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AWS_S3_BUCKET'],
          message: 'AWS_S3_BUCKET é obrigatório quando STORAGE_PROVIDER=s3',
        });
      }
      if (!data.AWS_ACCESS_KEY_ID) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AWS_ACCESS_KEY_ID'],
          message: 'AWS_ACCESS_KEY_ID é obrigatório quando STORAGE_PROVIDER=s3',
        });
      }
      if (!data.AWS_SECRET_ACCESS_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['AWS_SECRET_ACCESS_KEY'],
          message: 'AWS_SECRET_ACCESS_KEY é obrigatório quando STORAGE_PROVIDER=s3',
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Configuração de ambiente inválida: ${formatted}`);
  }
  return parsed.data;
}

export const env = loadEnv();
