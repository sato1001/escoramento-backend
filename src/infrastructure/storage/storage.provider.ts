export type StorageProviderName = 'local' | 's3';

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
  delete(key: string): Promise<void>;
  getSignedUrl(key: string): Promise<string>;
}
