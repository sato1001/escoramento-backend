import type { S3Client } from '@aws-sdk/client-s3';
import { S3CompatibleStorageProvider } from './s3-compatible.provider';

export interface MinioStorageConfig {
  region: string;
  bucket: string;
  endpoint: string;
  accessKeyId: string;
  secretAccessKey: string;
  signedUrlExpiresSeconds: number;
}

export class MinioStorageProvider extends S3CompatibleStorageProvider {
  public readonly providerName = 'minio' as const;

  constructor(config: MinioStorageConfig, clientOverride?: S3Client) {
    super(
      {
        region: config.region,
        bucket: config.bucket,
        endpoint: config.endpoint,
        forcePathStyle: true,
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
        signedUrlExpiresSeconds: config.signedUrlExpiresSeconds,
        autoCreateBucket: true,
      },
      clientOverride,
    );
  }
}
