import { type Env, env } from '../../shared/config/env';
import { LocalStorageProvider } from './local-storage.provider';
import { MinioStorageProvider } from './minio-storage.provider';
import { S3StorageProvider } from './s3-storage.provider';
import type { StorageProvider } from './storage.provider';

export function createStorageProvider(config: Env = env): StorageProvider {
  if (config.STORAGE_PROVIDER === 's3') {
    return new S3StorageProvider({
      region: config.S3_REGION,
      bucket: config.S3_BUCKET,
      endpoint: config.S3_ENDPOINT || undefined,
      accessKeyId: config.S3_ACCESS_KEY || undefined,
      secretAccessKey: config.S3_SECRET_KEY || undefined,
      signedUrlExpiresSeconds: config.S3_SIGNED_URL_EXPIRES_SECONDS,
    });
  }

  if (config.STORAGE_PROVIDER === 'minio') {
    return new MinioStorageProvider({
      region: config.S3_REGION,
      bucket: config.S3_BUCKET,
      endpoint: config.S3_ENDPOINT,
      accessKeyId: config.S3_ACCESS_KEY,
      secretAccessKey: config.S3_SECRET_KEY,
      signedUrlExpiresSeconds: config.S3_SIGNED_URL_EXPIRES_SECONDS,
    });
  }

  return new LocalStorageProvider({
    baseDir: config.LOCAL_STORAGE_DIR,
    signedUrlSecret: config.LOCAL_SIGNED_URL_SECRET,
    expiresInSeconds: config.S3_SIGNED_URL_EXPIRES_SECONDS,
  });
}
