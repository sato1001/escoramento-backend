import multer from 'multer';
import { MAX_FILE_SIZE_BYTES, MAX_FILES_PER_REQUEST } from './file-validator';

export const uploadDocumentsMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: MAX_FILES_PER_REQUEST,
  },
}).array('documents', MAX_FILES_PER_REQUEST);
