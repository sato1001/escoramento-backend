import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { StorageError } from '../../shared/errors/app-error';
import type { StorageProvider, StoredFile, UploadFileInput } from './storage.provider';

export interface LocalStorageConfig {
  baseDir: string;
  signedUrlSecret: string;
  expiresInSeconds: number;
  baseUrl?: string;
}

export class LocalStorageProvider implements StorageProvider {
  public readonly providerName = 'local' as const;
  private readonly resolvedBaseDir: string;

  constructor(private readonly config: LocalStorageConfig) {
    this.resolvedBaseDir = path.resolve(config.baseDir);
  }

  private resolveSafePath(key: string): string {
    const targetPath = path.resolve(this.resolvedBaseDir, key);
    if (!targetPath.startsWith(this.resolvedBaseDir + path.sep)) {
      throw new StorageError('Chave de armazenamento inválida.');
    }
    return targetPath;
  }

  async upload(file: UploadFileInput): Promise<StoredFile> {
    try {
      const targetPath = this.resolveSafePath(file.key);
      await fs.mkdir(path.dirname(targetPath), { recursive: true });
      await fs.writeFile(targetPath, file.buffer);
      return { key: file.key, provider: this.providerName };
    } catch (error) {
      if (error instanceof StorageError) {
        throw error;
      }
      throw new StorageError('Falha ao gravar arquivo no armazenamento local.');
    }
  }

  async delete(key: string): Promise<void> {
    try {
      const targetPath = this.resolveSafePath(key);
      await fs.rm(targetPath, { force: true });
    } catch (error) {
      if (error instanceof StorageError) {
        throw error;
      }
      throw new StorageError('Falha ao remover arquivo do armazenamento local.');
    }
  }

  async getSignedUrl(key: string): Promise<string> {
    const expires = Math.floor(Date.now() / 1000) + this.config.expiresInSeconds;
    const signature = this.sign(key, expires);
    const params = new URLSearchParams({
      key,
      expires: String(expires),
      sig: signature,
    });
    const prefix = this.config.baseUrl ?? '';
    return `${prefix}/api/documents/local-download?${params.toString()}`;
  }

  sign(key: string, expires: number): string {
    return crypto
      .createHmac('sha256', this.config.signedUrlSecret)
      .update(`${key}:${expires}`)
      .digest('hex');
  }

  verifySignature(key: string, expires: number, signature: string): boolean {
    if (!Number.isFinite(expires) || expires < Math.floor(Date.now() / 1000)) {
      return false;
    }
    const expected = this.sign(key, expires);
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(signature, 'hex');
    if (a.length !== b.length) {
      return false;
    }
    return crypto.timingSafeEqual(a, b);
  }

  async readFile(key: string): Promise<Buffer> {
    try {
      const targetPath = this.resolveSafePath(key);
      return await fs.readFile(targetPath);
    } catch {
      throw new StorageError('Arquivo não encontrado no armazenamento local.');
    }
  }

  async download(key: string): Promise<Buffer> {
    return this.readFile(key);
  }
}
