import multer from 'multer';
import { BadRequestError } from '../utils/errors.js';

const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export const uploadProductPhoto = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB limit
  },
  fileFilter: (_req, file, cb) => {
    if (allowedMimes.includes(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new BadRequestError('Only JPG, PNG, and WebP images up to 2MB are supported.'));
    }
  },
});
