import {
  CreateBucketCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { NotFoundError, StorageError } from '../../shared/errors/app-error';
import type {
  StorageProvider,
  StorageProviderName,
  StoredFile,
  UploadFileInput,
} from './storage.provider';

export interface S3CompatibleConfig {
  region: string;
  bucket: string;
  endpoint?: string;
  forcePathStyle?: boolean;
  accessKeyId?: string;
  secretAccessKey?: string;
  signedUrlExpiresSeconds: number;
  autoCreateBucket?: boolean;
}

function isNotFoundS3Error(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }
  const err = error as { name?: string; Code?: string; $metadata?: { httpStatusCode?: number } };
  return (
    err.name === 'NoSuchKey' ||
    err.name === 'NotFound' ||
    err.Code === 'NoSuchKey' ||
    err.$metadata?.httpStatusCode === 404
  );
}

export abstract class S3CompatibleStorageProvider implements StorageProvider {
  public abstract readonly providerName: StorageProviderName;
  protected readonly client: S3Client;
  private bucketReadyPromise: Promise<void> | null = null;

  constructor(
    protected readonly config: S3CompatibleConfig,
    clientOverride?: S3Client,
  ) {
    if (clientOverride) {
      this.client = clientOverride;
      return;
    }

    const clientConfig: S3ClientConfig = {
      region: config.region,
      forcePathStyle: config.forcePathStyle ?? false,
    };

    if (config.endpoint) {
      clientConfig.endpoint = config.endpoint;
    }

    if (config.accessKeyId && config.secretAccessKey) {
      clientConfig.credentials = {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      };
    }

    this.client = new S3Client(clientConfig);
  }

  async ensureBucket(): Promise<void> {
    if (!this.bucketReadyPromise) {
      this.bucketReadyPromise = this.verifyOrCreateBucket().catch((err) => {
        this.bucketReadyPromise = null;
        throw err;
      });
    }
    return this.bucketReadyPromise;
  }

  private async verifyOrCreateBucket(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.config.bucket }));
    } catch (error) {
      if (isNotFoundS3Error(error) && this.config.autoCreateBucket) {
        try {
          await this.client.send(new CreateBucketCommand({ Bucket: this.config.bucket }));
          return;
        } catch (createError) {
          // Ignora conflito se outro processo criou o bucket simultaneamente
          const code = (createError as { name?: string })?.name;
          if (code === 'BucketAlreadyOwnedByYou' || code === 'BucketAlreadyExists') {
            return;
          }
          throw new StorageError(
            `Falha ao criar bucket "${this.config.bucket}" no storage (${this.providerName}).`,
          );
        }
      }
      throw new StorageError(
        `Serviço de armazenamento (${this.providerName}) indisponível ou bucket inacessível.`,
      );
    }
  }

  async upload(file: UploadFileInput): Promise<StoredFile> {
    if (this.config.autoCreateBucket) {
      await this.ensureBucket();
    }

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
      throw new StorageError(`Falha ao enviar arquivo para o storage (${this.providerName}).`);
    }
  }

  async download(key: string): Promise<Buffer> {
    try {
      const response = await this.client.send(
        new GetObjectCommand({
          Bucket: this.config.bucket,
          Key: key,
        }),
      );

      if (!response.Body) {
        throw new NotFoundError('Arquivo não encontrado no armazenamento.');
      }

      const bytes = await response.Body.transformToByteArray();
      return Buffer.from(bytes);
    } catch (error) {
      if (error instanceof NotFoundError) {
        throw error;
      }
      if (isNotFoundS3Error(error)) {
        throw new NotFoundError('Arquivo não encontrado no armazenamento.');
      }
      throw new StorageError(`Falha ao baixar arquivo do storage (${this.providerName}).`);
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
      throw new StorageError(`Falha ao remover arquivo do storage (${this.providerName}).`);
    }
  }

  async getSignedUrl(key: string, expiresIn?: number): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
      });
      return await getSignedUrl(this.client, command, {
        expiresIn: expiresIn ?? this.config.signedUrlExpiresSeconds,
      });
    } catch {
      throw new StorageError(
        `Falha ao gerar URL pré-assinada no storage (${this.providerName}).`,
      );
    }
  }
}
