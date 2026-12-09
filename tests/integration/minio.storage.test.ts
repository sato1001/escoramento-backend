import { describe, expect, it } from 'vitest';
import { MinioStorageProvider } from '../../src/infrastructure/storage/minio-storage.provider';
import { NotFoundError } from '../../src/shared/errors/app-error';

const MINIO_ENDPOINT = process.env.S3_ENDPOINT || 'http://localhost:9000';
const MINIO_BUCKET = process.env.S3_BUCKET || 'escoramento-documents';
const MINIO_ACCESS_KEY = process.env.S3_ACCESS_KEY || 'minioadmin';
const MINIO_SECRET_KEY = process.env.S3_SECRET_KEY || 'change-this-local-password';

async function isMinioReachable(): Promise<boolean> {
  try {
    const res = await fetch(`${MINIO_ENDPOINT}/minio/health/live`);
    return res.ok;
  } catch {
    return false;
  }
}

describe('MinIO Integration (Docker real)', () => {
  it('executa ensureBucket, upload, download, URL assinada e delete no MinIO local', async () => {
    const reachable = await isMinioReachable();
    if (!reachable) {
      console.warn(
        `[MinIO Integration] MinIO indisponível em ${MINIO_ENDPOINT}. Inicie com "docker compose up -d minio" para executar este teste.`,
      );
      return;
    }

    const provider = new MinioStorageProvider({
      region: 'us-east-1',
      bucket: MINIO_BUCKET,
      endpoint: MINIO_ENDPOINT,
      accessKeyId: MINIO_ACCESS_KEY,
      secretAccessKey: MINIO_SECRET_KEY,
      signedUrlExpiresSeconds: 60,
    });

    const key = `integration-test/${Date.now()}-sample.pdf`;
    const content = Buffer.from('%PDF-1.4\n%minio-real-integration-test');

    // Upload (inclui ensureBucket idempotente)
    const stored = await provider.upload({
      key,
      buffer: content,
      mimeType: 'application/pdf',
    });
    expect(stored).toEqual({ key, provider: 'minio' });

    // Download direto via SDK
    const downloaded = await provider.download(key);
    expect(downloaded.equals(content)).toBe(true);

    // URL assinada temporária (e confirmação de que o objeto está acessível via URL assinada)
    const signedUrl = await provider.getSignedUrl(key, 60);
    expect(signedUrl).toContain(MINIO_BUCKET);
    const httpRes = await fetch(signedUrl);
    expect(httpRes.status).toBe(200);
    const fetchedBuffer = Buffer.from(await httpRes.arrayBuffer());
    expect(fetchedBuffer.equals(content)).toBe(true);

    // Exclusão e verificação de NotFoundError
    await provider.delete(key);
    await expect(provider.download(key)).rejects.toThrow(NotFoundError);
  });
});
