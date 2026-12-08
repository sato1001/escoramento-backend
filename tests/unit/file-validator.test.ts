import { describe, expect, it } from 'vitest';
import {
  detectMimeByMagicBytes,
  MAX_FILE_SIZE_BYTES,
  validateUploadedFile,
} from '../../src/modules/documents/file-validator';
import { InvalidFileError } from '../../src/shared/errors/app-error';

const PDF_BUFFER = Buffer.from('%PDF-1.4\n%test-pdf-content');
const PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const JPEG_BUFFER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

describe('File Validator - Magic bytes e limites', () => {
  it('aceita PDF, PNG e JPEG válidos', () => {
    expect(detectMimeByMagicBytes(PDF_BUFFER)).toBe('application/pdf');
    expect(detectMimeByMagicBytes(PNG_BUFFER)).toBe('image/png');
    expect(detectMimeByMagicBytes(JPEG_BUFFER)).toBe('image/jpeg');

    const validatedPdf = validateUploadedFile({
      originalname: 'projeto.pdf',
      mimetype: 'application/pdf',
      size: PDF_BUFFER.length,
      buffer: PDF_BUFFER,
    });
    expect(validatedPdf.mimeType).toBe('application/pdf');
    expect(validatedPdf.canonicalExt).toBe('pdf');
  });

  it('rejeita arquivo vazio', () => {
    expect(() =>
      validateUploadedFile({
        originalname: 'vazio.pdf',
        mimetype: 'application/pdf',
        size: 0,
        buffer: Buffer.alloc(0),
      }),
    ).toThrow(InvalidFileError);
  });

  it('rejeita arquivo acima de 10 MB', () => {
    expect(() =>
      validateUploadedFile({
        originalname: 'grande.pdf',
        mimetype: 'application/pdf',
        size: MAX_FILE_SIZE_BYTES + 1,
        buffer: PDF_BUFFER,
      }),
    ).toThrow(InvalidFileError);
  });

  it('rejeita arquivo .pdf cujo conteúdo é texto falso (magic bytes inválidos)', () => {
    const fakePdf = Buffer.from('isso nao e um pdf');
    expect(() =>
      validateUploadedFile({
        originalname: 'falso.pdf',
        mimetype: 'application/pdf',
        size: fakePdf.length,
        buffer: fakePdf,
      }),
    ).toThrow(InvalidFileError);
  });

  it('rejeita extensão incompatível com a assinatura binária', () => {
    expect(() =>
      validateUploadedFile({
        originalname: 'imagem-disfarcada.pdf',
        mimetype: 'application/pdf',
        size: PNG_BUFFER.length,
        buffer: PNG_BUFFER,
      }),
    ).toThrow(InvalidFileError);
  });
});
