export type StorageProviderName = 'local' | 'minio' | 's3';

export interface UploadFileInput {
  key: string;
  buffer: Buffer;
  mimeType: string;
}

export interface StoredFile {
  key: string;
  provider: StorageProviderName;
}

export interface StorageProvider {
  readonly providerName: StorageProviderName;
  upload(file: UploadFileInput): Promise<StoredFile>;
  download(key: string): Promise<Buffer>;
  delete(key: string): Promise<void>;
  getSignedUrl(key: string, expiresIn?: number): Promise<string>;
}
