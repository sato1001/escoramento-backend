import crypto from 'node:crypto';
import path from 'node:path';
import { InvalidFileError } from '../../shared/errors/app-error';

export const MAX_FILES_PER_REQUEST = 5;
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export type AllowedMimeType = 'application/pdf' | 'image/png' | 'image/jpeg';

interface FileTypeSignature {
  mimeType: AllowedMimeType;
  extensions: readonly string[];
  canonicalExt: string;
}

const ALLOWED_TYPES: readonly FileTypeSignature[] = [
  {
    mimeType: 'application/pdf',
    extensions: ['.pdf'],
    canonicalExt: 'pdf',
  },
  {
    mimeType: 'image/png',
    extensions: ['.png'],
    canonicalExt: 'png',
  },
  {
    mimeType: 'image/jpeg',
    extensions: ['.jpg', '.jpeg'],
    canonicalExt: 'jpg',
  },
];

export interface RawUploadedFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface ValidatedFile {
  originalName: string;
  mimeType: AllowedMimeType;
  size: number;
  buffer: Buffer;
  canonicalExt: string;
}

export function detectMimeByMagicBytes(buffer: Buffer): AllowedMimeType | null {
  if (buffer.length < 4) {
    return null;
  }

  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'application/pdf';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  return null;
}

export function sanitizeDisplayFilename(filename: string): string {
  const base = path.basename(filename).replace(/[^\w.\- ()]/g, '_').trim();
  return base.slice(0, 120) || 'documento';
}

export function generateStorageKey(requestId: string, canonicalExt: string): string {
  return `requests/${requestId}/${crypto.randomUUID()}.${canonicalExt}`;
}

export function validateUploadedFile(file: RawUploadedFile): ValidatedFile {
  if (!file.buffer || file.size <= 0) {
    throw new InvalidFileError(`O arquivo "${file.originalname}" está vazio.`);
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new InvalidFileError(
      `O arquivo "${file.originalname}" excede o limite de 10 MB.`,
    );
  }

  const detectedMime = detectMimeByMagicBytes(file.buffer);
  if (!detectedMime) {
    throw new InvalidFileError(
      `O arquivo "${file.originalname}" não possui assinatura válida de PDF, PNG ou JPEG.`,
    );
  }

  const signature = ALLOWED_TYPES.find((item) => item.mimeType === detectedMime);
  if (!signature) {
    throw new InvalidFileError(`Tipo de arquivo não permitido: ${file.originalname}.`);
  }

  const ext = path.extname(file.originalname).toLowerCase();
  if (!signature.extensions.includes(ext)) {
    throw new InvalidFileError(
      `A extensão de "${file.originalname}" não corresponde ao conteúdo real (${detectedMime}).`,
    );
  }

  if (file.mimetype !== detectedMime && !(detectedMime === 'image/jpeg' && file.mimetype === 'image/jpg')) {
    throw new InvalidFileError(
      `O tipo MIME informado para "${file.originalname}" não corresponde ao conteúdo do arquivo.`,
    );
  }

  return {
    originalName: sanitizeDisplayFilename(file.originalname),
    mimeType: detectedMime,
    size: file.size,
    buffer: file.buffer,
    canonicalExt: signature.canonicalExt,
  };
}
