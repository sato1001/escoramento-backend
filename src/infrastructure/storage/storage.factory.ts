import { env } from '../../shared/config/env';
import { LocalStorageProvider } from './local-storage.provider';
import { S3StorageProvider } from './s3-storage.provider';
import type { StorageProvider } from './storage.provider';

export function createStorageProvider(): StorageProvider {
  if (env.STORAGE_PROVIDER === 's3') {
    return new S3StorageProvider({
      region: env.AWS_REGION,
      bucket: env.AWS_S3_BUCKET,
      accessKeyId: env.AWS_ACCESS_KEY_ID,
      secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
      signedUrlExpiresSeconds: env.AWS_S3_SIGNED_URL_EXPIRES_SECONDS,
    });
  }

  return new LocalStorageProvider({
    baseDir: env.LOCAL_STORAGE_DIR,
    signedUrlSecret: env.LOCAL_SIGNED_URL_SECRET,
    expiresInSeconds: env.AWS_S3_SIGNED_URL_EXPIRES_SECONDS,
  });
}
