import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { config } from '../config/index.js';
import { prisma } from '../repositories/prisma/client.js';
import { BadRequestError } from '../utils/errors.js';

export interface UploadedImageInput {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
  size: number;
}

export interface StoredImageResult {
  url: string;
  contentType: string;
  sizeBytes: number;
}

export interface StorageProvider {
  saveProductImage(file: UploadedImageInput): Promise<StoredImageResult>;
  deleteByUrl?(url: string): Promise<void>;
}

const ALLOWED_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

async function validateAndOptimizeToWebp(file: UploadedImageInput) {
  if (!ALLOWED_MIMES.has(file.mimetype.toLowerCase())) {
    throw new BadRequestError('Only JPG, PNG, and WebP images up to 2MB are supported.');
  }
  if (!file.buffer || file.buffer.length === 0) {
    throw new BadRequestError('Uploaded image file is empty.');
  }
  if (file.buffer.length > MAX_IMAGE_BYTES) {
    throw new BadRequestError('Image exceeds maximum allowed size of 2 MB.');
  }

  const webpBuffer = await sharp(file.buffer)
    .rotate()
    .resize(800, 800, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  const sha256 = crypto.createHash('sha256').update(webpBuffer).digest('hex');

  return {
    data: webpBuffer,
    contentType: 'image/webp',
    sizeBytes: webpBuffer.length,
    sha256,
  };
}

export class DatabaseStorageProvider implements StorageProvider {
  async saveProductImage(file: UploadedImageInput): Promise<StoredImageResult> {
    const processed = await validateAndOptimizeToWebp(file);
    const created = await prisma.productImage.create({
      data: {
        data: processed.data,
        contentType: processed.contentType,
        sizeBytes: processed.sizeBytes,
        sha256: processed.sha256,
      },
      select: { id: true, contentType: true, sizeBytes: true },
    });

    return {
      url: `/api/v1/images/${created.id}`,
      contentType: created.contentType,
      sizeBytes: created.sizeBytes,
    };
  }

  async deleteByUrl(url: string): Promise<void> {
    const match = url.match(/\/api\/v1\/images\/([^/?#]+)/);
    if (match?.[1]) {
      await prisma.productImage.deleteMany({ where: { id: match[1] } }).catch(() => {});
    }
  }
}

export class LocalStorageProvider implements StorageProvider {
  private readonly dir = path.join(process.cwd(), 'uploads', 'products');

  async saveProductImage(file: UploadedImageInput): Promise<StoredImageResult> {
    const processed = await validateAndOptimizeToWebp(file);
    if (!fs.existsSync(this.dir)) {
      fs.mkdirSync(this.dir, { recursive: true });
    }
    const filename = `prod-${Date.now()}-${Math.round(Math.random() * 1e9)}.webp`;
    fs.writeFileSync(path.join(this.dir, filename), processed.data);
    return {
      url: `/uploads/products/${filename}`,
      contentType: processed.contentType,
      sizeBytes: processed.sizeBytes,
    };
  }

  async deleteByUrl(url: string): Promise<void> {
    if (!url.startsWith('/uploads/products/')) return;
    const filename = path.basename(url);
    const target = path.join(this.dir, filename);
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  }
}

export const storageProvider: StorageProvider =
  config.storageDriver === 'local' ? new LocalStorageProvider() : new DatabaseStorageProvider();
