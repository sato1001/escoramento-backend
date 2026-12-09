import type { S3Client } from '@aws-sdk/client-s3';
import { S3CompatibleStorageProvider } from './s3-compatible.provider';

export interface S3StorageConfig {
  region: string;
  bucket: string;
  endpoint?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  signedUrlExpiresSeconds: number;
}

export class S3StorageProvider extends S3CompatibleStorageProvider {
  public readonly providerName = 's3' as const;

  constructor(config: S3StorageConfig, clientOverride?: S3Client) {
    super(
      {
        region: config.region,
        bucket: config.bucket,
        endpoint: config.endpoint || undefined,
        forcePathStyle: false,
        accessKeyId: config.accessKeyId || undefined,
        secretAccessKey: config.secretAccessKey || undefined,
        signedUrlExpiresSeconds: config.signedUrlExpiresSeconds,
        autoCreateBucket: false,
      },
      clientOverride,
    );
  }
}
