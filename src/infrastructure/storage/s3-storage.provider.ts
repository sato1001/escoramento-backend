import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { StorageError } from '../../shared/errors/app-error';
import type { StorageProvider, StoredFile, UploadFileInput } from './storage.provider';

export interface S3StorageConfig {
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  signedUrlExpiresSeconds: number;
}

export class S3StorageProvider implements StorageProvider {
  public readonly providerName = 's3' as const;
  private readonly client: S3Client;

  constructor(private readonly config: S3StorageConfig) {
    this.client = new S3Client({
      region: config.region,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  async upload(file: UploadFileInput): Promise<StoredFile> {
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.config.bucket,
          Key: file.key,
          Body: file.buffer,
          ContentType: file.mimeType,
        }),
      );
      return { key: file.key, provider: this.providerName };
    } catch {
      throw new StorageError('Falha ao enviar arquivo para o AWS S3.');
    }
  }

  async delete(key: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
        }),
      );
    } catch {
      throw new StorageError('Falha ao remover arquivo do AWS S3.');
    }
  }

  async getSignedUrl(key: string): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
      });
      return await getSignedUrl(this.client, command, {
        expiresIn: this.config.signedUrlExpiresSeconds,
      });
    } catch {
      throw new StorageError('Falha ao gerar URL pré-assinada do AWS S3.');
    }
  }
}
