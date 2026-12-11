import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const UPLOAD_ROOT = path.resolve(ROOT_DIR, 'uploads');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

const MAX_FILES = 5;
const MAX_FILE_BYTES = 4 * 1024 * 1024; // 4 MB per file
const BATCH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const BATCH_ID_RE = /^[A-Za-z0-9_-]{16,64}$/;
const FILE_ID_RE = /^[A-Za-z0-9_-]{8,40}$/;

type AllowedMime = 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';

interface StoredFileMeta {
  fileId: string;
  originalName: string;
  storedName: string;
  mimeType: AllowedMime;
  sizeBytes: number;
}

interface StoredBatchMeta {
  batchId: string;
  referenceId: string;
  name: string;
  phone: string;
  serviceId: string;
  serviceLabel: string;
  village: string;
  notes: string;
  createdAt: string;
  expiresAt: string;
  files: StoredFileMeta[];
}

interface UploadFilePayload {
  name?: unknown;
  type?: unknown;
  dataBase64?: unknown;
}

interface UploadRequestBody {
  name?: unknown;
  phone?: unknown;
  serviceId?: unknown;
  serviceLabel?: unknown;
  village?: unknown;
  notes?: unknown;
  files?: unknown;
}

const MIME_TO_EXT: Record<AllowedMime, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const ipWindowCounts = new Map<string, { count: number; resetAt: number }>();

function checkUploadRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxRequests = 25;

  const entry = ipWindowCounts.get(ip);
  if (!entry || entry.resetAt <= now) {
    ipWindowCounts.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

function resolveInsideUploadRoot(...segments: string[]): string | null {
  const resolved = path.resolve(UPLOAD_ROOT, ...segments);
  if (resolved !== UPLOAD_ROOT && !resolved.startsWith(UPLOAD_ROOT + path.sep)) {
    return null;
  }
  return resolved;
}

function sanitizeDisplayFileName(rawName: string, fallbackExt: string): string {
  const base = path.basename(rawName || 'document').replace(/[\u0000-\u001f\u007f"\\/<>:|?*]/g, '_').trim();
  const sliced = base.slice(0, 80) || `document${fallbackExt}`;
  return sliced;
}

function sanitizeAsciiDownloadName(rawName: string, fallbackExt: string): string {
  const cleaned = rawName.replace(/[^A-Za-z0-9._-]/g, '_').replace(/_{2,}/g, '_').slice(0, 64);
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return `document${fallbackExt}`;
  }
  return cleaned.endsWith(fallbackExt) ? cleaned : `${cleaned}${fallbackExt}`;
}

function verifyMagicBytes(buf: Buffer, declaredMime: string): AllowedMime | null {
  if (buf.length < 12) {
    return null;
  }
  // PDF: %PDF-
  if (
    declaredMime === 'application/pdf' &&
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d
  ) {
    return 'application/pdf';
  }
  // JPEG: FF D8 FF
  if (declaredMime === 'image/jpeg' && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    declaredMime === 'image/png' &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WEBP: RIFF....WEBP
  if (
    declaredMime === 'image/webp' &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

async function cleanupExpiredBatches(): Promise<void> {
  try {
    await fs.mkdir(UPLOAD_ROOT, { recursive: true });
    const entries = await fs.readdir(UPLOAD_ROOT, { withFileTypes: true });
    const now = Date.now();

    for (const entry of entries) {
      if (!entry.isDirectory() || !BATCH_ID_RE.test(entry.name)) continue;
      const batchDir = resolveInsideUploadRoot(entry.name);
      if (!batchDir) continue;
      const metaPath = resolveInsideUploadRoot(entry.name, 'meta.json');
      if (!metaPath) continue;

      try {
        const raw = await fs.readFile(metaPath, 'utf8');
        const meta = JSON.parse(raw) as StoredBatchMeta;
        if (!meta.expiresAt || new Date(meta.expiresAt).getTime() <= now) {
          await fs.rm(batchDir, { recursive: true, force: true });
        }
      } catch {
        const stat = await fs.stat(batchDir).catch(() => null);
        if (stat && now - stat.mtimeMs > BATCH_TTL_MS) {
          await fs.rm(batchDir, { recursive: true, force: true });
        }
      }
    }
  } catch {
    // ignore cleanup failures
  }
}

async function createApp() {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  await cleanupExpiredBatches();
  const cleanupTimer = setInterval(() => {
    void cleanupExpiredBatches();
  }, 6 * 60 * 60 * 1000);
  cleanupTimer.unref();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '28mb' }));

  // Upload client documents & application metadata
  app.post('/api/documents/upload', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkUploadRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many uploads. Please try again shortly.' });
      return;
    }

    const body = (req.body ?? {}) as UploadRequestBody;
    const cleanName = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : '';
    const rawPhone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '') : '';
    const cleanPhone =
      rawPhone.length === 12 && rawPhone.startsWith('91') ? rawPhone.slice(2) : rawPhone;
    const serviceId =
      typeof body.serviceId === 'string' ? body.serviceId.trim().slice(0, 60) : '';
    const serviceLabel =
      typeof body.serviceLabel === 'string' ? body.serviceLabel.trim().slice(0, 180) : '';
    const village =
      typeof body.village === 'string' ? body.village.trim().slice(0, 120) : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 800) : '';

    if (!cleanName || cleanPhone.length !== 10 || !serviceLabel) {
      res.status(400).json({ error: 'Valid applicant name, 10-digit phone, and service are required.' });
      return;
    }

    if (!Array.isArray(body.files) || body.files.length === 0 || body.files.length > MAX_FILES) {
      res.status(400).json({ error: `Please attach 1 to ${MAX_FILES} valid documents (PDF, JPG, PNG, WEBP).` });
      return;
    }

    const parsedFiles: Array<{
      originalName: string;
      mimeType: AllowedMime;
      buffer: Buffer;
    }> = [];

    for (const item of body.files as UploadFilePayload[]) {
      const fileName = typeof item.name === 'string' ? item.name : 'document';
      const fileType = typeof item.type === 'string' ? item.type.toLowerCase() : '';
      const rawBase64 = typeof item.dataBase64 === 'string' ? item.dataBase64 : '';

      if (!rawBase64 || rawBase64.length > Math.ceil(MAX_FILE_BYTES * 1.4)) {
        res.status(400).json({ error: 'Each file must be 4 MB or smaller.' });
        return;
      }

      const buffer = Buffer.from(rawBase64, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
        res.status(400).json({ error: 'Each file must be non-empty and under 4 MB.' });
        return;
      }

      const verifiedMime = verifyMagicBytes(buffer, fileType);
      if (!verifiedMime) {
        res.status(400).json({
          error: 'Only genuine PDF, JPG, PNG, or WEBP documents are supported.',
        });
        return;
      }

      const ext = MIME_TO_EXT[verifiedMime];
      parsedFiles.push({
        originalName: sanitizeDisplayFileName(fileName, ext),
        mimeType: verifiedMime,
        buffer,
      });
    }

    const batchId = crypto.randomBytes(18).toString('base64url');
    const referenceId = `DE-${crypto.randomInt(1000, 9999)}`;
    const batchDir = resolveInsideUploadRoot(batchId);
    if (!batchDir) {
      res.status(500).json({ error: 'Unable to prepare storage directory.' });
      return;
    }

    try {
      await fs.mkdir(batchDir, { recursive: true });
      const storedFiles: StoredFileMeta[] = [];

      for (const pf of parsedFiles) {
        const fileId = crypto.randomBytes(10).toString('base64url');
        const ext = MIME_TO_EXT[pf.mimeType];
        const storedName = `${fileId}${ext}`;
        const filePath = resolveInsideUploadRoot(batchId, storedName);
        if (!filePath) {
          throw new Error('Invalid file path');
        }
        await fs.writeFile(filePath, pf.buffer);
        storedFiles.push({
          fileId,
          originalName: pf.originalName,
          storedName,
          mimeType: pf.mimeType,
          sizeBytes: pf.buffer.length,
        });
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + BATCH_TTL_MS);
      const batchMeta: StoredBatchMeta = {
        batchId,
        referenceId,
        name: cleanName,
        phone: cleanPhone,
        serviceId,
        serviceLabel,
        village,
        notes,
        createdAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
        files: storedFiles,
      };

      const metaPath = resolveInsideUploadRoot(batchId, 'meta.json');
      if (!metaPath) {
        throw new Error('Invalid meta path');
      }
      await fs.writeFile(metaPath, JSON.stringify(batchMeta, null, 2), 'utf8');

      res.status(201).json({
        batchId,
        referenceId,
        createdAt: batchMeta.createdAt,
        expiresAt: batchMeta.expiresAt,
        files: storedFiles.map((f) => ({
          fileId: f.fileId,
          originalName: f.originalName,
          mimeType: f.mimeType,
          sizeBytes: f.sizeBytes,
        })),
      });
    } catch {
      await fs.rm(batchDir, { recursive: true, force: true }).catch(() => undefined);
      res.status(500).json({ error: 'Could not save documents. Please try again.' });
    }
  });

  // Fetch batch metadata for /d/:batchId viewer
  app.get('/api/documents/:batchId', async (req: Request, res: Response) => {
    const batchId = String(req.params.batchId || '');
    if (!BATCH_ID_RE.test(batchId)) {
      res.status(404).json({ error: 'Document link not found.' });
      return;
    }

    const metaPath = resolveInsideUploadRoot(batchId, 'meta.json');
    if (!metaPath) {
      res.status(404).json({ error: 'Document link not found.' });
      return;
    }

    try {
      const raw = await fs.readFile(metaPath, 'utf8');
      const meta = JSON.parse(raw) as StoredBatchMeta;
      if (new Date(meta.expiresAt).getTime() <= Date.now()) {
        const batchDir = resolveInsideUploadRoot(batchId);
        if (batchDir) {
          await fs.rm(batchDir, { recursive: true, force: true }).catch(() => undefined);
        }
        res.status(410).json({ error: 'This document link has expired.' });
        return;
      }

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        batchId: meta.batchId,
        referenceId: meta.referenceId,
        name: meta.name,
        phone: meta.phone,
        serviceId: meta.serviceId,
        serviceLabel: meta.serviceLabel,
        village: meta.village,
        notes: meta.notes,
        createdAt: meta.createdAt,
        expiresAt: meta.expiresAt,
        files: meta.files.map((f) => ({
          fileId: f.fileId,
          originalName: f.originalName,
          mimeType: f.mimeType,
          sizeBytes: f.sizeBytes,
        })),
      });
    } catch {
      res.status(404).json({ error: 'Document link not found or expired.' });
    }
  });

  // Stream / download an individual document securely
  app.get('/api/documents/:batchId/file/:fileId', async (req: Request, res: Response) => {
    const batchId = String(req.params.batchId || '');
    const fileId = String(req.params.fileId || '');

    if (!BATCH_ID_RE.test(batchId) || !FILE_ID_RE.test(fileId)) {
      res.status(404).send('Not found');
      return;
    }

    const metaPath = resolveInsideUploadRoot(batchId, 'meta.json');
    if (!metaPath) {
      res.status(404).send('Not found');
      return;
    }

    try {
      const raw = await fs.readFile(metaPath, 'utf8');
      const meta = JSON.parse(raw) as StoredBatchMeta;
      if (new Date(meta.expiresAt).getTime() <= Date.now()) {
        res.status(410).send('Expired');
        return;
      }

      const fileMeta = meta.files.find((f) => f.fileId === fileId);
      if (!fileMeta) {
        res.status(404).send('File not found');
        return;
      }

      const filePath = resolveInsideUploadRoot(batchId, fileMeta.storedName);
      if (!filePath) {
        res.status(404).send('Not found');
        return;
      }

      const ext = MIME_TO_EXT[fileMeta.mimeType];
      const safeName = sanitizeAsciiDownloadName(fileMeta.originalName, ext);
      const isInlineImage =
        req.query.inline === '1' &&
        (fileMeta.mimeType === 'image/jpeg' ||
          fileMeta.mimeType === 'image/png' ||
          fileMeta.mimeType === 'image/webp');

      res.setHeader('Content-Type', fileMeta.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader(
        'Content-Disposition',
        `${isInlineImage ? 'inline' : 'attachment'}; filename="${safeName}"`
      );
      res.sendFile(filePath);
    } catch {
      res.status(404).send('File not found');
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dhanya Enterprises server running on port ${PORT}`);
  });
}

void createApp();
