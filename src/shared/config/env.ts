import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    CORS_ORIGIN: z.string().default('http://localhost:3000'),
    MONGODB_URI: z
      .string()
      .min(1, 'MONGODB_URI é obrigatória')
      .default('mongodb://localhost:27017/escoramento'),
    STORAGE_PROVIDER: z.enum(['minio', 's3', 'local']).default('minio'),
    LOCAL_STORAGE_DIR: z.string().default('./uploads'),
    LOCAL_SIGNED_URL_SECRET: z
      .string()
      .min(8)
      .default('dev-local-signed-url-secret-change-in-prod'),
    S3_REGION: z.string().default('us-east-1'),
    S3_BUCKET: z.string().default('escoramento-documents'),
    S3_ENDPOINT: z.string().optional().default('http://localhost:9000'),
    S3_ACCESS_KEY: z.string().optional().default('minioadmin'),
    S3_SECRET_KEY: z.string().optional().default('change-this-local-password'),
    S3_SIGNED_URL_EXPIRES_SECONDS: z.coerce.number().int().positive().default(300),
    MINIO_ROOT_USER: z.string().optional().default('minioadmin'),
    MINIO_ROOT_PASSWORD: z.string().optional().default('change-this-local-password'),
    JWT_SECRET: z
      .string()
      .min(16, 'JWT_SECRET deve ter ao menos 16 caracteres')
      .default('dev-jwt-secret-change-in-production-min-16-chars'),
    JWT_EXPIRES_IN: z.string().default('8h'),
    ADMIN_EMAIL: z.string().email().default('admin@escoramento.com'),
    ADMIN_PASSWORD_HASH: z.string().min(1).default('$2b$10$dummyhashfordevonlyreplaceinprod'),
  })
  .superRefine((data, ctx) => {
    if (data.STORAGE_PROVIDER === 'minio') {
      if (!data.S3_BUCKET) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['S3_BUCKET'],
          message: 'S3_BUCKET é obrigatório quando STORAGE_PROVIDER=minio',
        });
      }
      if (!data.S3_ENDPOINT) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['S3_ENDPOINT'],
          message: 'S3_ENDPOINT é obrigatório quando STORAGE_PROVIDER=minio',
        });
      }
      if (!data.S3_ACCESS_KEY || !data.S3_SECRET_KEY) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['S3_ACCESS_KEY'],
          message: 'S3_ACCESS_KEY e S3_SECRET_KEY são obrigatórios quando STORAGE_PROVIDER=minio',
        });
      }
    }

    if (data.STORAGE_PROVIDER === 's3' && !data.S3_BUCKET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['S3_BUCKET'],
        message: 'S3_BUCKET é obrigatório quando STORAGE_PROVIDER=s3',
      });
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
