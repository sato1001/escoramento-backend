import type { S3Client } from '@aws-sdk/client-s3';
import { describe, expect, it, vi } from 'vitest';
import { LocalStorageProvider } from '../../src/infrastructure/storage/local-storage.provider';
import { MinioStorageProvider } from '../../src/infrastructure/storage/minio-storage.provider';
import { S3StorageProvider } from '../../src/infrastructure/storage/s3-storage.provider';
import { createStorageProvider } from '../../src/infrastructure/storage/storage.factory';
import { loadEnv } from '../../src/shared/config/env';
import { NotFoundError, StorageError } from '../../src/shared/errors/app-error';

describe('StorageProvider - Seleção por ambiente e operações S3/MinIO', () => {
  it('seleciona MinioStorageProvider por padrão ou quando STORAGE_PROVIDER=minio', () => {
    const envMinio = loadEnv({ STORAGE_PROVIDER: 'minio' });
    const provider = createStorageProvider(envMinio);
    expect(provider).toBeInstanceOf(MinioStorageProvider);
    expect(provider.providerName).toBe('minio');
  });

  it('seleciona S3StorageProvider quando STORAGE_PROVIDER=s3 sem exigir access key (IAM Role)', () => {
    const envS3 = loadEnv({
      STORAGE_PROVIDER: 's3',
      S3_BUCKET: 'meu-bucket-aws',
      S3_ENDPOINT: '',
      S3_ACCESS_KEY: '',
      S3_SECRET_KEY: '',
    });
    const provider = createStorageProvider(envS3);
    expect(provider).toBeInstanceOf(S3StorageProvider);
    expect(provider.providerName).toBe('s3');
  });

  it('seleciona LocalStorageProvider quando STORAGE_PROVIDER=local', () => {
    const envLocal = loadEnv({ STORAGE_PROVIDER: 'local' });
    const provider = createStorageProvider(envLocal);
    expect(provider).toBeInstanceOf(LocalStorageProvider);
    expect(provider.providerName).toBe('local');
  });

  it('cria bucket automaticamente no MinIO quando HeadBucket retorna 404 e faz upload/download/delete', async () => {
    const sendMock = vi
      .fn()
      // 1. HeadBucket -> 404
      .mockRejectedValueOnce({ name: 'NotFound', $metadata: { httpStatusCode: 404 } })
      // 2. CreateBucket -> ok
      .mockResolvedValueOnce({})
      // 3. PutObject -> ok
      .mockResolvedValueOnce({})
      // 4. GetObject -> retorna bytes
      .mockResolvedValueOnce({
        Body: {
          transformToByteArray: async () => Uint8Array.from(Buffer.from('conteudo-pdf')),
        },
      })
      // 5. DeleteObject -> ok
      .mockResolvedValueOnce({});

    const fakeClient = { send: sendMock } as unknown as S3Client;
    const provider = new MinioStorageProvider(
      {
        region: 'us-east-1',
        bucket: 'escoramento-documents',
        endpoint: 'http://localhost:9000',
        accessKeyId: 'minioadmin',
        secretAccessKey: 'change-this-local-password',
        signedUrlExpiresSeconds: 300,
      },
      fakeClient,
    );

    const stored = await provider.upload({
      key: 'requests/1/teste.pdf',
      buffer: Buffer.from('conteudo-pdf'),
      mimeType: 'application/pdf',
    });
    expect(stored).toEqual({ key: 'requests/1/teste.pdf', provider: 'minio' });

    const downloaded = await provider.download('requests/1/teste.pdf');
    expect(downloaded.toString('utf8')).toBe('conteudo-pdf');

    await expect(provider.delete('requests/1/teste.pdf')).resolves.toBeUndefined();
    expect(sendMock).toHaveBeenCalledTimes(5);
  });

  it('lança NotFoundError ao baixar arquivo inexistente', async () => {
    const sendMock = vi.fn().mockRejectedValueOnce({
      name: 'NoSuchKey',
      $metadata: { httpStatusCode: 404 },
    });

    const fakeClient = { send: sendMock } as unknown as S3Client;
    const provider = new S3StorageProvider(
      {
        region: 'us-east-1',
        bucket: 'escoramento-documents',
        signedUrlExpiresSeconds: 300,
      },
      fakeClient,
    );

    await expect(provider.download('requests/1/nao-existe.pdf')).rejects.toThrow(NotFoundError);
  });

  it('lança StorageError quando o armazenamento está indisponível', async () => {
    const sendMock = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    const fakeClient = { send: sendMock } as unknown as S3Client;

    const provider = new MinioStorageProvider(
      {
        region: 'us-east-1',
        bucket: 'escoramento-documents',
        endpoint: 'http://localhost:9000',
        accessKeyId: 'minioadmin',
        secretAccessKey: 'change-this-local-password',
        signedUrlExpiresSeconds: 300,
      },
      fakeClient,
    );

    await expect(
      provider.upload({
        key: 'requests/1/teste.pdf',
        buffer: Buffer.from('abc'),
        mimeType: 'application/pdf',
      }),
    ).rejects.toThrow(StorageError);
  });
});
