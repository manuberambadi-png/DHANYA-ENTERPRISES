import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth as getFirebaseAdminAuth } from 'firebase-admin/auth';
import nodemailer from 'nodemailer';
import PDFDocument from 'pdfkit';

// Audio TTS requires v1beta (SDK 3.0+ defaults to v1).
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

let cachedFirebaseProjectId: string | null | undefined = undefined;
async function getFirebaseAuthVerifier() {
  if (cachedFirebaseProjectId === undefined) {
    try {
      const rawCfg = await fs.readFile(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
      const parsed = JSON.parse(rawCfg) as { projectId?: string };
      cachedFirebaseProjectId =
        typeof parsed.projectId === 'string' &&
        parsed.projectId &&
        parsed.projectId !== 'remixed-project-id'
          ? parsed.projectId
          : null;
    } catch {
      cachedFirebaseProjectId = null;
    }
  }
  if (!cachedFirebaseProjectId) {
    throw new Error('Cloud database authentication is not configured.');
  }
  const app = getApps().length
    ? getApp()
    : initializeApp({ projectId: cachedFirebaseProjectId });
  return getFirebaseAdminAuth(app);
}

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const UPLOAD_ROOT = path.resolve(ROOT_DIR, 'uploads');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const ADMIN_AUTH_FILE = path.resolve(UPLOAD_ROOT, '.admin-auth.json');

const SESSION_SIGNING_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const RAZORPAY_ORDER_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const RAZORPAY_RECEIPT_TTL_MS = 60 * 60 * 1000; // 1 hour
const CASHFREE_API_VERSION = '2023-08-01';
const CASHFREE_ORDER_ID_RE = /^de_cf_[0-9]+_[a-f0-9]{8}$/;

const razorpayOrderStore = new Map<
  string,
  { amountRupees: number; serviceId: string; createdAt: number }
>();

const cashfreeOrderStore = new Map<
  string,
  {
    amountRupees: number;
    serviceId: string;
    env: 'production' | 'sandbox';
    createdAt: number;
  }
>();

function getCashfreeEnv(): 'production' | 'sandbox' {
  return (process.env.CASHFREE_ENV || '').trim().toLowerCase() === 'sandbox'
    ? 'sandbox'
    : 'production';
}

function getCashfreeBaseUrl(env: 'production' | 'sandbox'): string {
  return env === 'sandbox'
    ? 'https://sandbox.cashfree.com/pg'
    : 'https://api.cashfree.com/pg';
}

function pruneRazorpayOrders() {
  const cutoff = Date.now() - RAZORPAY_ORDER_TTL_MS;
  for (const [id, entry] of razorpayOrderStore.entries()) {
    if (entry.createdAt < cutoff) razorpayOrderStore.delete(id);
  }
}

function pruneCashfreeOrders() {
  const cutoff = Date.now() - RAZORPAY_ORDER_TTL_MS;
  for (const [id, entry] of cashfreeOrderStore.entries()) {
    if (entry.createdAt < cutoff) cashfreeOrderStore.delete(id);
  }
}

interface VerifiedRazorpayReceipt {
  method?: 'razorpay' | 'cashfree';
  orderId: string;
  paymentId: string;
  amount: number;
  verifiedAt: string;
  exp: number;
}

function signRazorpayReceiptToken(payload: Omit<VerifiedRazorpayReceipt, 'exp'>): string {
  const full: VerifiedRazorpayReceipt = {
    ...payload,
    exp: Date.now() + RAZORPAY_RECEIPT_TTL_MS,
  };
  const bodyB64 = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(`rz_receipt:${bodyB64}`)
    .digest('base64url');
  return `${bodyB64}.${sig}`;
}

function verifyRazorpayReceiptToken(token: string): VerifiedRazorpayReceipt | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [bodyB64, sig] = parts;
  if (!bodyB64 || !sig) return null;
  const expected = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(`rz_receipt:${bodyB64}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf8')) as VerifiedRazorpayReceipt;
    const method: 'razorpay' | 'cashfree' =
      parsed?.method === 'cashfree' ? 'cashfree' : 'razorpay';
    const validOrderAndPayment =
      method === 'cashfree'
        ? typeof parsed.orderId === 'string' &&
          CASHFREE_ORDER_ID_RE.test(parsed.orderId) &&
          typeof parsed.paymentId === 'string' &&
          /^[A-Za-z0-9_-]{4,64}$/.test(parsed.paymentId)
        : typeof parsed.orderId === 'string' &&
          /^order_[A-Za-z0-9]+$/.test(parsed.orderId) &&
          typeof parsed.paymentId === 'string' &&
          /^pay_[A-Za-z0-9]+$/.test(parsed.paymentId);
    if (
      !parsed ||
      !validOrderAndPayment ||
      typeof parsed.amount !== 'number' ||
      !Number.isFinite(parsed.amount) ||
      parsed.amount <= 0 ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      return null;
    }
    return { ...parsed, method };
  } catch {
    return null;
  }
}

const MAX_FILES = 6;
const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB per file
const BATCH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const CLIENT_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 45 * 1000; // 45 seconds
const OTP_PROOF_TTL_MS = 20 * 60 * 1000; // 20 minutes
const SMS_WALLET_RECHECK_MS = 2 * 60 * 1000; // 2 minutes
const CLIENTS_DB_FILE = path.resolve(UPLOAD_ROOT, '.clients.json');
const SMS_GATEWAY_STATE_FILE = path.resolve(UPLOAD_ROOT, '.sms-gateway-state.json');
const PAN_PORTAL_CONFIG_FILE = path.resolve(UPLOAD_ROOT, '.pan-portal-config.json');
const INSTANT_PORTALS_CONFIG_FILE = path.resolve(UPLOAD_ROOT, '.instant-portals.json');
const ADMIN_BIOMETRIC_FILE = path.resolve(UPLOAD_ROOT, '.admin-biometric.json');
const REVIEWS_FILE = path.resolve(UPLOAD_ROOT, '.reviews.json');
const VISITOR_STATS_FILE = path.resolve(UPLOAD_ROOT, '.visitor-stats.json');

interface StoredVisitorStats {
  totalVisits: number;
  todayVisits: number;
  todayDate: string;
  updatedAt: string;
}

const visitorIpCooldown = new Map<string, number>();
let visitorWriteChain: Promise<void> = Promise.resolve();

function getIstDateKey(): string {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

const VISITOR_BASE_COUNT = 100;

async function readVisitorStats(): Promise<StoredVisitorStats> {
  const today = getIstDateKey();
  try {
    const raw = await fs.readFile(VISITOR_STATS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredVisitorStats>;
    const rawTotal =
      typeof parsed.totalVisits === 'number' && Number.isFinite(parsed.totalVisits) && parsed.totalVisits >= 0
        ? Math.floor(parsed.totalVisits)
        : 0;
    const totalVisits = Math.max(VISITOR_BASE_COUNT, rawTotal);
    const todayDate = typeof parsed.todayDate === 'string' ? parsed.todayDate : today;
    const todayVisits =
      todayDate === today &&
      typeof parsed.todayVisits === 'number' &&
      Number.isFinite(parsed.todayVisits) &&
      parsed.todayVisits >= 0
        ? Math.floor(parsed.todayVisits)
        : 0;
    return {
      totalVisits,
      todayVisits,
      todayDate: today,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return {
      totalVisits: VISITOR_BASE_COUNT,
      todayVisits: 0,
      todayDate: today,
      updatedAt: new Date().toISOString(),
    };
  }
}

async function writeVisitorStatsAtomic(stats: StoredVisitorStats): Promise<void> {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  const tmpFile = `${VISITOR_STATS_FILE}.tmp.${process.pid}.${Date.now()}`;
  await fs.writeFile(tmpFile, JSON.stringify(stats), 'utf8');
  await fs.rename(tmpFile, VISITOR_STATS_FILE);
}

function getClientIpKey(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : typeof fwd === 'string' ? fwd.split(',')[0] : req.ip || 'unknown';
  return raw.trim().slice(0, 64) || 'unknown';
}

const BATCH_ID_RE = /^[A-Za-z0-9_-]{16,64}$/;
const FILE_ID_RE = /^[A-Za-z0-9_-]{8,40}$/;
const REVIEW_ID_RE = /^[A-Za-z0-9_-]{8,40}$/;
const USER_ID_RE = /^[A-Za-z0-9_.-]{4,32}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OTP_CODE_RE = /^\d{6}$/;

type AllowedMime = 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
type BatchStatus = 'pending' | 'completed';
type OtpChannel = 'mobile' | 'email';
type OtpPurpose =
  | 'client_register'
  | 'client_login'
  | 'client_forgot'
  | 'owner_login'
  | 'owner_setup'
  | 'cibil_verify';

type InstantServiceKey =
  | 'ration-print'
  | 'voter-print'
  | 'aadhaar-pan-find'
  | 'birth-cert'
  | 'death-cert'
  | 'cibil-score'
  | 'rtc-print'
  | 'ec-print'
  | 'mr-print'
  | 'abha-card';

const INSTANT_SERVICE_DEFAULT_FEES: Record<InstantServiceKey, number> = {
  'ration-print': 30,
  'voter-print': 30,
  'aadhaar-pan-find': 50,
  'birth-cert': 40,
  'death-cert': 40,
  'cibil-score': 100,
  'rtc-print': 30,
  'ec-print': 50,
  'mr-print': 40,
  'abha-card': 30,
};

const INSTANT_SERVICE_LABELS: Record<InstantServiceKey, string> = {
  'ration-print': 'Ration Card Print (ರೇಷನ್ ಕಾರ್ಡ್ ಪ್ರಿಂಟ್)',
  'voter-print': 'Voter ID Print (ವೋಟರ್ ಐಡಿ ಪ್ರಿಂಟ್)',
  'aadhaar-pan-find': 'Aadhaar to PAN Find (ಆಧಾರ್‌ನಿಂದ ಪ್ಯಾನ್ ಪತ್ತೆ)',
  'birth-cert': 'Birth Certificate (ಜನನ ಪ್ರಮಾಣ ಪತ್ರ)',
  'death-cert': 'Death Certificate (ಮರಣ ಪ್ರಮಾಣ ಪತ್ರ)',
  'cibil-score': 'Credit / CIBIL Score Report PDF (ಕ್ರೆಡಿಟ್ ಸ್ಕೋರ್ ವರದಿ)',
  'rtc-print': 'Bhoomi RTC / Pahani Print (ಭೂಮಿ ಪಹಣಿ / RTC)',
  'ec-print': 'Encumbrance Certificate EC (ಇಸಿ / ಋಣಭಾರ ಪ್ರಮಾಣ ಪತ್ರ)',
  'mr-print': 'Mutation Register Extract MR (ಮ್ಯುಟೇಶನ್ ರಿಜಿಸ್ಟರ್ ಪ್ರತಿ)',
  'abha-card': 'ABHA Health Card PDF (ABHA ಹೆಲ್ತ್ ಕಾರ್ಡ್)',
};

interface StoredFileMeta {
  fileId: string;
  originalName: string;
  storedName: string;
  mimeType: AllowedMime;
  sizeBytes: number;
  slotIndex?: number;
  isDeliveredResult?: boolean;
  isPreviewOnly?: boolean;
}

interface InstantServiceDetails {
  serviceKey: InstantServiceKey;
  lookupNumber: string;
  extraInfo?: string;
  dob?: string;
  aadhaarNumber?: string;
  email?: string;
  creditConsent?: boolean;
}

function maskAadhaarNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length !== 12) return raw ? 'XXXX-XXXX-XXXX' : '';
  return `XXXX-XXXX-${digits.slice(-4)}`;
}

function sanitizeInstantDetailsForClient(
  details?: InstantServiceDetails
): InstantServiceDetails | undefined {
  if (!details) return undefined;
  return {
    ...details,
    ...(details.serviceKey === 'abha-card' && details.lookupNumber
      ? { lookupNumber: maskAadhaarNumber(details.lookupNumber) }
      : {}),
    ...(details.aadhaarNumber
      ? { aadhaarNumber: maskAadhaarNumber(details.aadhaarNumber) }
      : {}),
  };
}

const EMAIL_SIMPLE_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DOB_ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidDob(dob: string): boolean {
  if (!DOB_ISO_RE.test(dob)) return false;
  const parsed = new Date(`${dob}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  const [y, m, d] = dob.split('-').map(Number);
  if (
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() + 1 !== m ||
    parsed.getUTCDate() !== d
  ) {
    return false;
  }
  const today = new Date();
  return parsed.getTime() <= today.getTime() && y >= 1900;
}

interface InstantPortalOtpState {
  required: boolean;
  promptMessage?: string;
  maskedTarget?: string;
  otpSessionId?: string;
  citizenOtp?: string;
  requestedAt?: string;
  submittedAt?: string;
}

interface PreviewResultInfo {
  summaryText?: string;
  fileId?: string;
  generatedAt: string;
}

interface DeliveredResultInfo {
  resultText?: string;
  fileId?: string;
  deliveredAt: string;
}

interface PanApplicationDetails {
  applicationType: 'new' | 'correction';
  dob?: string;
  fatherName?: string;
  existingPan?: string;
  correctionDetails?: string;
}

interface PaymentSubmissionInfo {
  method: 'paytm_qr' | 'paytm_swipe' | 'razorpay' | 'cashfree';
  amount: number;
  transactionId: string;
  orderId?: string;
  status: 'submitted' | 'verified';
  paidAt: string;
}

interface StoredPanPortalConfig {
  newPanFee: number;
  correctionPanFee: number;
  photoDigitalFee: number;
  photoPrintFee: number;
  otherServiceDefaultFee?: number;
  serviceFees?: Record<string, number>;
  upiId: string;
  merchantName: string;
  agentPanPortalUrl: string;
  qrStoredName?: string;
  qrMimeType?: 'image/jpeg' | 'image/png' | 'image/webp';
  updatedAt?: string;
}

interface StoredInstantPortalsConfig {
  rationPortalUrl: string;
  voterPortalUrl: string;
  panFindPortalUrl: string;
  birthPortalUrl: string;
  deathPortalUrl: string;
  cibilPortalUrl: string;
  rtcPortalUrl: string;
  ecPortalUrl: string;
  mrPortalUrl: string;
  abhaPortalUrl: string;
  autoFulfillWebhookUrl: string;
  autoFulfillApiKey: string;
  relayToken?: string;
  lastRelayPollAt?: string;
  updatedAt?: string;
}

type AutoFetchStatus =
  | 'completed'
  | 'otp_required'
  | 'relay_queued'
  | 'portal_unreachable'
  | 'operator_required';

interface StoredBatchMeta {
  batchId: string;
  referenceId: string;
  clientUserId?: string;
  name: string;
  phone: string;
  email?: string;
  serviceId: string;
  serviceLabel: string;
  village: string;
  notes: string;
  panDetails?: PanApplicationDetails;
  instantDetails?: InstantServiceDetails;
  portalOtp?: InstantPortalOtpState;
  autoFetchStatus?: AutoFetchStatus;
  autoFetchMessage?: string;
  previewResult?: PreviewResultInfo;
  deliveredResult?: DeliveredResultInfo;
  payment?: PaymentSubmissionInfo;
  status?: BatchStatus;
  createdAt: string;
  expiresAt: string;
  files: StoredFileMeta[];
}

interface StoredClientAccount {
  clientId: string;
  userId: string;
  userIdNormalized: string;
  name: string;
  phone: string;
  email: string;
  mobileVerified?: boolean;
  emailVerified?: boolean;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface StoredAdminCredential {
  salt: string;
  hash: string;
  ownerEmail?: string;
  createdAt: string;
}

interface StoredAdminBiometricCredential {
  credentialId: string;
  publicKeySpkiBase64: string;
  alg: number;
  rpId: string;
  deviceLabel: string;
  counter: number;
  createdAt: string;
  lastUsedAt?: string;
}

interface WebAuthnChallengeEntry {
  challenge: string;
  type: 'register' | 'login';
  rpId: string;
  expectedOrigin: string;
  expiresAt: number;
}

interface StoredReviewItem {
  reviewId: string;
  reviewerName: string;
  village: string;
  serviceUsed: string;
  rating: number;
  comment: string;
  createdAt: string;
}

interface OtpChallengeRecord {
  challengeId: string;
  purpose: OtpPurpose;
  channel: OtpChannel;
  target: string;
  userIdNormalized?: string;
  salt: string;
  codeHash: string;
  attempts: number;
  createdAt: number;
  expiresAt: number;
}

interface UploadFilePayload {
  name?: unknown;
  type?: unknown;
  dataBase64?: unknown;
  slotIndex?: unknown;
}

interface UploadRequestBody {
  name?: unknown;
  phone?: unknown;
  email?: unknown;
  serviceId?: unknown;
  serviceLabel?: unknown;
  village?: unknown;
  notes?: unknown;
  panDetails?: {
    applicationType?: unknown;
    dob?: unknown;
    fatherName?: unknown;
    existingPan?: unknown;
    correctionDetails?: unknown;
  };
  payment?: {
    method?: unknown;
    amount?: unknown;
    transactionId?: unknown;
  };
  files?: unknown;
}

const MIME_TO_EXT: Record<AllowedMime, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const ipWindowCounts = new Map<string, { count: number; resetAt: number }>();
const adminAuthWindowCounts = new Map<string, { count: number; resetAt: number }>();
const adminFailedLockouts = new Map<string, { failures: number; lockedUntil: number }>();
const clientAuthWindowCounts = new Map<string, { count: number; resetAt: number }>();
const otpSendWindowCounts = new Map<string, { count: number; resetAt: number }>();
const otpSendCooldowns = new Map<string, number>();
const otpChallenges = new Map<string, OtpChallengeRecord>();
const usedOtpProofJtis = new Map<string, number>();
const biometricChallenges = new Map<string, WebAuthnChallengeEntry>();
const reviewSubmitWindowCounts = new Map<string, { count: number; resetAt: number }>();

function checkReviewRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 60 * 60 * 1000;
  const maxSubmissions = 5;

  const entry = reviewSubmitWindowCounts.get(ip);
  if (!entry || entry.resetAt <= now) {
    reviewSubmitWindowCounts.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxSubmissions) {
    return false;
  }
  entry.count += 1;
  return true;
}

function checkUploadRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxRequests = 40;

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

function checkAdminAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 12;

  const entry = adminAuthWindowCounts.get(ip);
  if (!entry || entry.resetAt <= now) {
    adminAuthWindowCounts.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

function getAdminLockoutRemainingMs(ip: string): number {
  const entry = adminFailedLockouts.get(ip);
  if (!entry) return 0;
  const now = Date.now();
  if (entry.lockedUntil > now) {
    return entry.lockedUntil - now;
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    adminFailedLockouts.delete(ip);
  }
  return 0;
}

function recordAdminAuthFailure(ip: string): number {
  const now = Date.now();
  const existing = adminFailedLockouts.get(ip);
  const failures = (existing ? existing.failures : 0) + 1;
  const lockedUntil = failures >= 5 ? now + 30 * 60 * 1000 : 0;
  adminFailedLockouts.set(ip, { failures, lockedUntil });
  return Math.max(0, 5 - failures);
}

function clearAdminAuthFailure(ip: string): void {
  adminFailedLockouts.delete(ip);
}

function checkClientAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 24;

  const entry = clientAuthWindowCounts.get(ip);
  if (!entry || entry.resetAt <= now) {
    clientAuthWindowCounts.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

function checkOtpSendRateLimit(key: string): boolean {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxSends = 8;

  const entry = otpSendWindowCounts.get(key);
  if (!entry || entry.resetAt <= now) {
    otpSendWindowCounts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxSends) {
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

function getEnvAdminPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function getEnvOwnerEmail(): string {
  const raw = (process.env.OWNER_EMAIL || '').trim().toLowerCase();
  return EMAIL_RE.test(raw) ? raw : '';
}

function resolveSmtpHost(): string {
  const explicit = process.env.SMTP_HOST?.trim();
  if (explicit) return explicit;
  const user = (process.env.SMTP_USER || '').trim().toLowerCase();
  if (user.endsWith('@gmail.com') || user.endsWith('@googlemail.com')) {
    return 'smtp.gmail.com';
  }
  return '';
}

function isBrevoConfigured(): boolean {
  const sender =
    process.env.BREVO_SENDER_EMAIL?.trim() ||
    process.env.SMTP_FROM?.trim() ||
    process.env.OWNER_EMAIL?.trim() ||
    process.env.SMTP_USER?.trim();
  return Boolean(process.env.BREVO_API_KEY?.trim() && sender && EMAIL_RE.test(sender));
}

function isSmtpConfigured(): boolean {
  return Boolean(
    resolveSmtpHost() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

function isEmailOtpConfigured(): boolean {
  return isBrevoConfigured() || isSmtpConfigured();
}

function isFast2SmsConfigured(): boolean {
  return Boolean(process.env.FAST2SMS_API_KEY?.trim());
}

function isTwilioConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_PHONE_NUMBER?.trim()
  );
}

interface SmsGatewayRuntimeState {
  balanceDepleted: boolean;
  usingQuickRoute: boolean;
  lastWalletCheckAt: number;
  lastKnownBalance: number | null;
  depletedAt: number | null;
}

const smsGatewayState: SmsGatewayRuntimeState = {
  balanceDepleted: false,
  usingQuickRoute: false,
  lastWalletCheckAt: 0,
  lastKnownBalance: null,
  depletedAt: null,
};

let smsGatewayStateLoaded = false;

async function ensureSmsGatewayStateLoaded(): Promise<void> {
  if (smsGatewayStateLoaded) return;
  smsGatewayStateLoaded = true;
  try {
    const raw = await fs.readFile(SMS_GATEWAY_STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<SmsGatewayRuntimeState>;
    if (typeof parsed.balanceDepleted === 'boolean') {
      smsGatewayState.balanceDepleted = parsed.balanceDepleted;
    }
    if (typeof parsed.usingQuickRoute === 'boolean') {
      smsGatewayState.usingQuickRoute = parsed.usingQuickRoute;
    }
    if (typeof parsed.lastKnownBalance === 'number') {
      smsGatewayState.lastKnownBalance = parsed.lastKnownBalance;
    }
    if (typeof parsed.depletedAt === 'number') {
      smsGatewayState.depletedAt = parsed.depletedAt;
    }
  } catch {
    // No persisted SMS state yet
  }
}

async function persistSmsGatewayState(): Promise<void> {
  try {
    await fs.mkdir(UPLOAD_ROOT, { recursive: true });
    await fs.writeFile(
      SMS_GATEWAY_STATE_FILE,
      JSON.stringify(smsGatewayState, null, 2),
      { encoding: 'utf8', mode: 0o600 }
    );
  } catch {
    // Ignore persistence errors
  }
}

function isSmsLowBalanceError(message: string): boolean {
  return /insufficient|low\s*balance|no\s*balance|not\s*enough\s*(?:balance|fund|credit|money)|recharge|wallet\s*(?:is\s*)?(?:empty|low)|minimum.*(?:rs|inr|balance|amount)|balance.*(?:low|zero|0)/i.test(
    message
  );
}

async function markSmsBalanceDepleted(depleted: boolean): Promise<void> {
  await ensureSmsGatewayStateLoaded();
  smsGatewayState.balanceDepleted = depleted;
  smsGatewayState.depletedAt = depleted ? Date.now() : null;
  await persistSmsGatewayState();
}

async function refreshFast2SmsWalletBalanceIfDue(): Promise<void> {
  await ensureSmsGatewayStateLoaded();
  const fast2SmsKey = process.env.FAST2SMS_API_KEY?.trim();
  if (!fast2SmsKey) return;

  const now = Date.now();
  if (now - smsGatewayState.lastWalletCheckAt < SMS_WALLET_RECHECK_MS) {
    return;
  }
  smsGatewayState.lastWalletCheckAt = now;

  try {
    const res = await fetch('https://www.fast2sms.com/dev/wallet', {
      method: 'POST',
      headers: {
        authorization: fast2SmsKey,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(3500),
    });
    const payload = (await res.json().catch(() => ({}))) as {
      return?: boolean;
      wallet?: unknown;
    };
    if (!res.ok || payload.return !== true) {
      return;
    }
    const numericBalance = Number(payload.wallet);
    if (!Number.isFinite(numericBalance)) {
      return;
    }
    smsGatewayState.lastKnownBalance = numericBalance;
    const explicitQuick = process.env.FAST2SMS_ROUTE?.trim().toLowerCase() === 'q';
    const minNeeded = explicitQuick || smsGatewayState.usingQuickRoute ? 7 : 0.25;
    if (numericBalance < minNeeded) {
      smsGatewayState.balanceDepleted = true;
      smsGatewayState.depletedAt = smsGatewayState.depletedAt || now;
    } else {
      smsGatewayState.balanceDepleted = false;
      smsGatewayState.depletedAt = null;
    }
    await persistSmsGatewayState();
  } catch {
    // Ignore transient wallet check errors
  }
}

// Owner pause flag: keeps SMS OTP off (Email OTP only) during testing until re-enabled.
const SMS_OTP_PAUSED_BY_OWNER = true;

function isSmsOtpConfigured(): boolean {
  return isFast2SmsConfigured() || isTwilioConfigured();
}

async function isSmsOtpEffectivelyActive(): Promise<boolean> {
  if (SMS_OTP_PAUSED_BY_OWNER) return false;
  if (!isSmsOtpConfigured()) return false;
  await refreshFast2SmsWalletBalanceIfDue();
  return !smsGatewayState.balanceDepleted;
}

function maskPhone(phone10: string): string {
  if (phone10.length !== 10) return '******';
  return `******${phone10.slice(-4)}`;
}

function maskEmail(email: string): string {
  const atIdx = email.indexOf('@');
  if (atIdx <= 1) return `***${email.slice(Math.max(0, atIdx))}`;
  const local = email.slice(0, atIdx);
  const domain = email.slice(atIdx + 1);
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, Math.max(2, local.length - 2)))}@${domain}`;
}

function normalizeTenDigitPhone(raw: unknown): string {
  const digits = typeof raw === 'string' ? raw.replace(/\D/g, '') : '';
  return digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function hashSecretScrypt(secret: string, salt: string): string {
  return crypto.scryptSync(secret, salt, 64).toString('hex');
}

function verifySecretScrypt(candidate: string, salt: string, expectedHex: string): boolean {
  const derivedHex = hashSecretScrypt(candidate, salt);
  const derivedBuf = Buffer.from(derivedHex, 'hex');
  const storedBuf = Buffer.from(expectedHex, 'hex');
  if (derivedBuf.length !== storedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derivedBuf, storedBuf);
}

function cleanupExpiredOtpState(): void {
  const now = Date.now();
  for (const [id, ch] of otpChallenges.entries()) {
    if (ch.expiresAt <= now) {
      otpChallenges.delete(id);
    }
  }
  for (const [key, until] of otpSendCooldowns.entries()) {
    if (until <= now) {
      otpSendCooldowns.delete(key);
    }
  }
  for (const [jti, exp] of usedOtpProofJtis.entries()) {
    if (exp <= now) {
      usedOtpProofJtis.delete(jti);
    }
  }
}

async function dispatchEmailOtp(toEmail: string, code: string, label: string): Promise<void> {
  const textBody = [
    `Dhanya Enterprises Citizen e-Seva Portal`,
    ``,
    `Your 6-digit verification OTP for ${label} is: ${code}`,
    `This OTP expires in 10 minutes. Never share this code with anyone.`,
  ].join('\n');

  const htmlBody = `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#0A1E3D;color:#ffffff;padding:18px 22px;border-bottom:3px solid #fbbf24;">
          <div style="font-size:12px;color:#fcd34d;font-weight:bold;">DHANYA ENTERPRISES · CITIZEN E-SEVA PORTAL</div>
          <div style="font-size:18px;font-weight:bold;margin-top:4px;">${label}</div>
        </div>
        <div style="padding:22px;background:#ffffff;color:#0f172a;">
          <p style="margin:0 0 12px 0;font-size:14px;">Use the 6-digit verification code below to verify your email address:</p>
          <div style="font-family:monospace;font-size:28px;font-weight:bold;letter-spacing:6px;background:#f3f6fa;border:1px solid #cbd5e1;border-radius:10px;padding:14px 18px;text-align:center;color:#0A1E3D;">
            ${code}
          </div>
          <p style="margin:14px 0 0 0;font-size:12px;color:#475569;">Valid for 10 minutes. If you did not request this verification code, please ignore this email.</p>
        </div>
      </div>
    `;

  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const brevoSender =
    process.env.BREVO_SENDER_EMAIL?.trim() ||
    process.env.SMTP_FROM?.trim() ||
    process.env.OWNER_EMAIL?.trim() ||
    process.env.SMTP_USER?.trim() ||
    '';

  if (brevoKey && brevoSender && EMAIL_RE.test(brevoSender)) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'Dhanya Enterprises e-Seva', email: brevoSender },
        to: [{ email: toEmail }],
        subject: `${code} is your Dhanya Enterprises OTP (${label})`,
        textContent: textBody,
        htmlContent: htmlBody,
      }),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { message?: unknown };
      const reason =
        typeof errBody.message === 'string'
          ? errBody.message.replace(/\s+/g, ' ').trim().slice(0, 140)
          : `HTTP ${res.status}`;
      throw new Error(`Email OTP rejected by Brevo: ${reason}`);
    }
    return;
  }

  const host = resolveSmtpHost();
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  const from = process.env.SMTP_FROM?.trim() || user;

  if (!host || !user || !pass) {
    throw new Error('EMAIL_PROVIDER_NOT_CONFIGURED');
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"Dhanya Enterprises e-Seva" <${from}>`,
    to: toEmail,
    subject: `${code} is your Dhanya Enterprises OTP (${label})`,
    text: textBody,
    html: htmlBody,
  });
}

function escapeHtmlServer(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendClientPortalEmail(params: {
  toEmail: string;
  subject: string;
  textBody: string;
  htmlBody: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const toEmail = params.toEmail.trim().toLowerCase();
  if (!EMAIL_RE.test(toEmail)) {
    return { sent: false, reason: 'Invalid recipient email address.' };
  }

  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const brevoSender =
    process.env.BREVO_SENDER_EMAIL?.trim() ||
    process.env.SMTP_FROM?.trim() ||
    process.env.OWNER_EMAIL?.trim() ||
    process.env.SMTP_USER?.trim() ||
    '';

  if (brevoKey && brevoSender && EMAIL_RE.test(brevoSender)) {
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: 'Dhanya Enterprises e-Seva', email: brevoSender },
          to: [{ email: toEmail }],
          subject: params.subject,
          textContent: params.textBody,
          htmlContent: params.htmlBody,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) {
        return { sent: false, reason: `Brevo HTTP ${res.status}` };
      }
      return { sent: true };
    } catch {
      return { sent: false, reason: 'Brevo request failed.' };
    }
  }

  const host = resolveSmtpHost();
  const port = Number(process.env.SMTP_PORT) || 587;
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  const from = process.env.SMTP_FROM?.trim() || user;

  if (!host || !user || !pass) {
    return { sent: false, reason: 'Email provider not configured.' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    await transporter.sendMail({
      from: `"Dhanya Enterprises e-Seva" <${from}>`,
      to: toEmail,
      subject: params.subject,
      text: params.textBody,
      html: params.htmlBody,
    });
    return { sent: true };
  } catch {
    return { sent: false, reason: 'SMTP send failed.' };
  }
}

async function sendFast2SmsRequest(
  fast2SmsKey: string,
  route: 'otp' | 'q',
  phone10: string,
  code: string
): Promise<{ ok: boolean; errorReason: string }> {
  const requestBody =
    route === 'q'
      ? {
          route: 'q',
          message: `Your Dhanya Enterprises Citizen e-Seva verification OTP is ${code}. Valid for 10 minutes.`,
          numbers: phone10,
        }
      : {
          route: 'otp',
          variables_values: code,
          numbers: phone10,
        };

  const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
    method: 'POST',
    headers: {
      authorization: fast2SmsKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
  });
  const payload = (await res.json().catch(() => ({}))) as {
    return?: boolean;
    message?: unknown;
  };
  if (!res.ok || payload.return === false) {
    const rawMsg = Array.isArray(payload.message)
      ? payload.message.filter((m): m is string => typeof m === 'string').join(', ')
      : typeof payload.message === 'string'
      ? payload.message
      : `HTTP ${res.status}`;
    const safeReason =
      rawMsg.replace(/\s+/g, ' ').trim().slice(0, 160) || 'Gateway rejected request';
    return { ok: false, errorReason: safeReason };
  }
  return { ok: true, errorReason: '' };
}

async function dispatchSmsOtp(phone10: string, code: string): Promise<void> {
  const fast2SmsKey = process.env.FAST2SMS_API_KEY?.trim();
  if (fast2SmsKey) {
    const explicitRoute = process.env.FAST2SMS_ROUTE?.trim().toLowerCase();
    const initialRoute: 'otp' | 'q' = explicitRoute === 'q' ? 'q' : 'otp';
    const firstAttempt = await sendFast2SmsRequest(fast2SmsKey, initialRoute, phone10, code);
    if (firstAttempt.ok) {
      smsGatewayState.usingQuickRoute = initialRoute === 'q';
      if (smsGatewayState.balanceDepleted) {
        await markSmsBalanceDepleted(false);
      } else {
        await persistSmsGatewayState();
      }
      return;
    }

    if (
      initialRoute === 'otp' &&
      !explicitRoute &&
      /website verification|otp message/i.test(firstAttempt.errorReason)
    ) {
      const fallbackAttempt = await sendFast2SmsRequest(fast2SmsKey, 'q', phone10, code);
      if (fallbackAttempt.ok) {
        smsGatewayState.usingQuickRoute = true;
        if (smsGatewayState.balanceDepleted) {
          await markSmsBalanceDepleted(false);
        } else {
          await persistSmsGatewayState();
        }
        return;
      }
      if (isSmsLowBalanceError(fallbackAttempt.errorReason)) {
        smsGatewayState.usingQuickRoute = true;
        await markSmsBalanceDepleted(true);
        const balErr = new Error(`SMS Gateway (Fast2SMS): ${fallbackAttempt.errorReason}`);
        balErr.name = 'SmsBalanceExhaustedError';
        throw balErr;
      }
      throw new Error(`SMS Gateway (Fast2SMS): ${fallbackAttempt.errorReason}`);
    }

    if (isSmsLowBalanceError(firstAttempt.errorReason)) {
      await markSmsBalanceDepleted(true);
      const balErr = new Error(`SMS Gateway (Fast2SMS): ${firstAttempt.errorReason}`);
      balErr.name = 'SmsBalanceExhaustedError';
      throw balErr;
    }

    throw new Error(`SMS Gateway (Fast2SMS): ${firstAttempt.errorReason}`);
  }

  const twSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twFrom = process.env.TWILIO_PHONE_NUMBER?.trim();
  if (twSid && twToken && twFrom) {
    const body = new URLSearchParams({
      To: `+91${phone10}`,
      From: twFrom,
      Body: `Your Dhanya Enterprises Citizen e-Seva verification OTP is ${code}. Valid for 10 minutes.`,
    });
    const basicAuth = Buffer.from(`${twSid}:${twToken}`).toString('base64');
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twSid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );
    if (!res.ok) {
      throw new Error('SMS_DISPATCH_FAILED');
    }
    return;
  }

  throw new Error('SMS_PROVIDER_NOT_CONFIGURED');
}

async function createAndSendOtpChallenge(params: {
  purpose: OtpPurpose;
  channel: OtpChannel;
  target: string;
  userIdNormalized?: string;
  emailSubjectLabel?: string;
}): Promise<{ challengeId: string; maskedTarget: string; expiresInSeconds: number }> {
  cleanupExpiredOtpState();

  const cooldownKey = `${params.purpose}:${params.channel}:${params.target}`;
  const now = Date.now();
  const nextAllowedAt = otpSendCooldowns.get(cooldownKey) || 0;
  if (nextAllowedAt > now) {
    const waitSec = Math.ceil((nextAllowedAt - now) / 1000);
    const err = new Error(`Please wait ${waitSec} seconds before requesting another OTP.`);
    err.name = 'OtpCooldownError';
    throw err;
  }

  if (!checkOtpSendRateLimit(cooldownKey)) {
    const err = new Error('Too many OTP requests for this contact. Please try again in 15 minutes.');
    err.name = 'OtpRateLimitError';
    throw err;
  }

  if (params.channel === 'email' && !isEmailOtpConfigured()) {
    const err = new Error(
      'Email OTP service is not configured yet (add BREVO_API_KEY + OWNER_EMAIL, or SMTP settings).'
    );
    err.name = 'OtpProviderMissingError';
    throw err;
  }
  if (params.channel === 'mobile' && !isSmsOtpConfigured()) {
    const err = new Error(
      'Mobile SMS OTP service is not configured yet (FAST2SMS_API_KEY or TWILIO_*).'
    );
    err.name = 'OtpProviderMissingError';
    throw err;
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(16).toString('hex');
  const codeHash = hashSecretScrypt(code, salt);
  const challengeId = crypto.randomBytes(16).toString('base64url');

  if (params.channel === 'email') {
    await dispatchEmailOtp(
      params.target,
      code,
      params.emailSubjectLabel || 'Citizen Account Verification'
    );
  } else {
    await dispatchSmsOtp(params.target, code);
  }

  otpChallenges.set(challengeId, {
    challengeId,
    purpose: params.purpose,
    channel: params.channel,
    target: params.target,
    userIdNormalized: params.userIdNormalized,
    salt,
    codeHash,
    attempts: 0,
    createdAt: now,
    expiresAt: now + OTP_TTL_MS,
  });
  otpSendCooldowns.set(cooldownKey, now + OTP_RESEND_COOLDOWN_MS);

  return {
    challengeId,
    maskedTarget: params.channel === 'email' ? maskEmail(params.target) : maskPhone(params.target),
    expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
  };
}

function issueOtpProofToken(challenge: OtpChallengeRecord): string {
  const jti = crypto.randomBytes(12).toString('base64url');
  return signPayloadToken({
    type: 'otp_proof',
    jti,
    purpose: challenge.purpose,
    channel: challenge.channel,
    target: challenge.target,
    userIdNormalized: challenge.userIdNormalized,
    exp: Date.now() + OTP_PROOF_TTL_MS,
  });
}

function verifyOtpChallengeCode(challengeId: string, code: string): OtpChallengeRecord {
  cleanupExpiredOtpState();
  const challenge = otpChallenges.get(challengeId);
  if (!challenge || challenge.expiresAt <= Date.now()) {
    otpChallenges.delete(challengeId);
    throw new Error('OTP has expired or is invalid. Please request a new OTP.');
  }
  if (!OTP_CODE_RE.test(code)) {
    throw new Error('Please enter a valid 6-digit numeric OTP.');
  }
  if (challenge.attempts >= 5) {
    otpChallenges.delete(challengeId);
    throw new Error('Too many incorrect OTP attempts. Please request a new OTP.');
  }

  const ok = verifySecretScrypt(code, challenge.salt, challenge.codeHash);
  if (!ok) {
    challenge.attempts += 1;
    if (challenge.attempts >= 5) {
      otpChallenges.delete(challengeId);
      throw new Error('Too many incorrect OTP attempts. Please request a new OTP.');
    }
    throw new Error('Incorrect OTP code. Please check and try again.');
  }

  otpChallenges.delete(challengeId);
  return challenge;
}

function verifyAndConsumeOtpProofToken(
  token: string,
  expected: {
    purpose: OtpPurpose;
    channel: OtpChannel;
    target: string;
    userIdNormalized?: string;
  }
): boolean {
  cleanupExpiredOtpState();
  const decoded = verifySignedPayload(`Bearer ${token}`);
  if (!decoded || decoded.type !== 'otp_proof') return false;
  if (
    decoded.purpose !== expected.purpose ||
    decoded.channel !== expected.channel ||
    decoded.target !== expected.target
  ) {
    return false;
  }
  if (
    expected.userIdNormalized &&
    decoded.userIdNormalized !== expected.userIdNormalized
  ) {
    return false;
  }
  if (typeof decoded.jti !== 'string' || typeof decoded.exp !== 'number') {
    return false;
  }
  if (usedOtpProofJtis.has(decoded.jti)) {
    return false;
  }
  usedOtpProofJtis.set(decoded.jti, decoded.exp);
  return true;
}

async function readClientsStore(): Promise<StoredClientAccount[]> {
  try {
    const raw = await fs.readFile(CLIENTS_DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredClientAccount[]) : [];
  } catch {
    return [];
  }
}

async function writeClientsStore(clients: StoredClientAccount[]): Promise<void> {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  const tempPath = `${CLIENTS_DB_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(clients, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  await fs.rename(tempPath, CLIENTS_DB_FILE);
}

const DEFAULT_AGENT_PAN_PORTAL_URL = 'https://ruraleservices.com/agent/register_pan';

function sanitizePortalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 300);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid url
  }
  return '';
}

function sanitizeServiceFeesInput(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const cleaned: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const key = k.trim().slice(0, 60);
    const num = Number(v);
    if (key && /^[a-zA-Z0-9_-]{2,60}$/.test(key) && Number.isFinite(num) && num >= 1 && num <= 50000) {
      cleaned[key] = Math.round(num);
    }
  }
  return cleaned;
}

const DEFAULT_PAN_PORTAL_CONFIG: StoredPanPortalConfig = {
  newPanFee: 200,
  correctionPanFee: 200,
  photoDigitalFee: 20,
  photoPrintFee: 50,
  otherServiceDefaultFee: 0,
  serviceFees: {},
  upiId: '',
  merchantName: 'Dhanya Enterprises',
  agentPanPortalUrl: DEFAULT_AGENT_PAN_PORTAL_URL,
};

async function readPanPortalConfig(): Promise<StoredPanPortalConfig> {
  try {
    const raw = await fs.readFile(PAN_PORTAL_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredPanPortalConfig>;
    return {
      newPanFee:
        typeof parsed.newPanFee === 'number' && parsed.newPanFee >= 1 && parsed.newPanFee <= 50000
          ? Math.round(parsed.newPanFee)
          : DEFAULT_PAN_PORTAL_CONFIG.newPanFee,
      correctionPanFee:
        typeof parsed.correctionPanFee === 'number' &&
        parsed.correctionPanFee >= 1 &&
        parsed.correctionPanFee <= 50000
          ? Math.round(parsed.correctionPanFee)
          : DEFAULT_PAN_PORTAL_CONFIG.correctionPanFee,
      photoDigitalFee:
        typeof parsed.photoDigitalFee === 'number' &&
        parsed.photoDigitalFee >= 1 &&
        parsed.photoDigitalFee <= 5000
          ? Math.round(parsed.photoDigitalFee)
          : DEFAULT_PAN_PORTAL_CONFIG.photoDigitalFee,
      photoPrintFee:
        typeof parsed.photoPrintFee === 'number' &&
        parsed.photoPrintFee >= 1 &&
        parsed.photoPrintFee <= 5000
          ? Math.round(parsed.photoPrintFee)
          : DEFAULT_PAN_PORTAL_CONFIG.photoPrintFee,
      otherServiceDefaultFee:
        typeof parsed.otherServiceDefaultFee === 'number' &&
        parsed.otherServiceDefaultFee >= 0 &&
        parsed.otherServiceDefaultFee <= 50000
          ? Math.round(parsed.otherServiceDefaultFee)
          : 0,
      serviceFees: sanitizeServiceFeesInput(parsed.serviceFees),
      upiId: typeof parsed.upiId === 'string' ? parsed.upiId.trim().slice(0, 120) : '',
      merchantName:
        typeof parsed.merchantName === 'string' && parsed.merchantName.trim()
          ? parsed.merchantName.trim().slice(0, 120)
          : DEFAULT_PAN_PORTAL_CONFIG.merchantName,
      agentPanPortalUrl:
        sanitizePortalUrl(parsed.agentPanPortalUrl) || DEFAULT_AGENT_PAN_PORTAL_URL,
      qrStoredName:
        typeof parsed.qrStoredName === 'string' && /^[A-Za-z0-9._-]+$/.test(parsed.qrStoredName)
          ? parsed.qrStoredName
          : undefined,
      qrMimeType:
        parsed.qrMimeType === 'image/jpeg' ||
        parsed.qrMimeType === 'image/png' ||
        parsed.qrMimeType === 'image/webp'
          ? parsed.qrMimeType
          : undefined,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
    };
  } catch {
    return { ...DEFAULT_PAN_PORTAL_CONFIG };
  }
}

async function writePanPortalConfig(config: StoredPanPortalConfig): Promise<void> {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  const tempPath = `${PAN_PORTAL_CONFIG_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(config, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  await fs.rename(tempPath, PAN_PORTAL_CONFIG_FILE);
}

const DEFAULT_INSTANT_PORTALS: StoredInstantPortalsConfig = {
  rationPortalUrl: 'https://ahara.karnataka.gov.in/Home/EServices',
  voterPortalUrl: 'https://voters.eci.gov.in/',
  panFindPortalUrl: 'https://eportal.incometax.gov.in/iec/foservices/#/pre-login/verifyYourPAN',
  birthPortalUrl: 'https://ejanma.karnataka.gov.in/',
  deathPortalUrl: 'https://ejanma.karnataka.gov.in/',
  cibilPortalUrl: 'https://cir.crifhighmark.com/free-credit-report/freeflow',
  rtcPortalUrl: 'https://landrecords.karnataka.gov.in/Service2/',
  ecPortalUrl: 'https://kaveri.karnataka.gov.in/',
  mrPortalUrl: 'https://landrecords.karnataka.gov.in/Service2/',
  abhaPortalUrl: 'https://abha.abdm.gov.in/abha/v3/',
  autoFulfillWebhookUrl: '',
  autoFulfillApiKey: '',
};

function isSafeExternalWebhookUrl(raw: unknown): string {
  const cleaned = sanitizePortalUrl(raw);
  if (!cleaned) return '';
  try {
    const parsed = new URL(cleaned);
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

function isRelayOnline(cfg: StoredInstantPortalsConfig): boolean {
  if (!cfg.lastRelayPollAt) return false;
  const ts = new Date(cfg.lastRelayPollAt).getTime();
  return Number.isFinite(ts) && Date.now() - ts < 25_000;
}

async function readInstantPortalsConfig(): Promise<StoredInstantPortalsConfig> {
  try {
    const raw = await fs.readFile(INSTANT_PORTALS_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredInstantPortalsConfig>;
    const existingRelayToken =
      typeof parsed.relayToken === 'string' && parsed.relayToken.trim().length >= 16
        ? parsed.relayToken.trim()
        : '';
    const relayToken = existingRelayToken || crypto.randomBytes(24).toString('base64url');
    const cfg: StoredInstantPortalsConfig = {
      rationPortalUrl: sanitizePortalUrl(parsed.rationPortalUrl) || DEFAULT_INSTANT_PORTALS.rationPortalUrl,
      voterPortalUrl: sanitizePortalUrl(parsed.voterPortalUrl) || DEFAULT_INSTANT_PORTALS.voterPortalUrl,
      panFindPortalUrl: sanitizePortalUrl(parsed.panFindPortalUrl) || DEFAULT_INSTANT_PORTALS.panFindPortalUrl,
      birthPortalUrl: sanitizePortalUrl(parsed.birthPortalUrl) || DEFAULT_INSTANT_PORTALS.birthPortalUrl,
      deathPortalUrl: sanitizePortalUrl(parsed.deathPortalUrl) || DEFAULT_INSTANT_PORTALS.deathPortalUrl,
      cibilPortalUrl: sanitizePortalUrl(parsed.cibilPortalUrl) || DEFAULT_INSTANT_PORTALS.cibilPortalUrl,
      rtcPortalUrl: sanitizePortalUrl(parsed.rtcPortalUrl) || DEFAULT_INSTANT_PORTALS.rtcPortalUrl,
      ecPortalUrl: sanitizePortalUrl(parsed.ecPortalUrl) || DEFAULT_INSTANT_PORTALS.ecPortalUrl,
      mrPortalUrl: sanitizePortalUrl(parsed.mrPortalUrl) || DEFAULT_INSTANT_PORTALS.mrPortalUrl,
      abhaPortalUrl: sanitizePortalUrl(parsed.abhaPortalUrl) || DEFAULT_INSTANT_PORTALS.abhaPortalUrl,
      autoFulfillWebhookUrl: isSafeExternalWebhookUrl(parsed.autoFulfillWebhookUrl),
      autoFulfillApiKey:
        typeof parsed.autoFulfillApiKey === 'string'
          ? parsed.autoFulfillApiKey.trim().slice(0, 240)
          : '',
      relayToken,
      ...(typeof parsed.lastRelayPollAt === 'string' ? { lastRelayPollAt: parsed.lastRelayPollAt } : {}),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
    };
    if (!existingRelayToken) {
      await writeInstantPortalsConfig(cfg).catch(() => undefined);
    }
    return cfg;
  } catch {
    const fresh: StoredInstantPortalsConfig = {
      ...DEFAULT_INSTANT_PORTALS,
      relayToken: crypto.randomBytes(24).toString('base64url'),
    };
    await writeInstantPortalsConfig(fresh).catch(() => undefined);
    return fresh;
  }
}

async function writeInstantPortalsConfig(config: StoredInstantPortalsConfig): Promise<void> {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  const tempPath = `${INSTANT_PORTALS_CONFIG_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(config, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  await fs.rename(tempPath, INSTANT_PORTALS_CONFIG_FILE);
}

// ---------------- AUTHORIZED CREDIT BUREAU API (DECENTRO) & PDF BUILDER ----------------

function isCreditBureauApiConfigured(): boolean {
  return Boolean(
    process.env.DECENTRO_CLIENT_ID?.trim() &&
      process.env.DECENTRO_CLIENT_SECRET?.trim() &&
      process.env.DECENTRO_MODULE_SECRET?.trim()
  );
}

function buildCreditScoreHoldPdfBuffer(data: {
  referenceId: string;
  name: string;
  dob: string;
  phone: string;
  pan: string;
  aadhaarMasked: string;
  email: string;
  fee: number;
  otpSubmitted?: boolean;
  createdAt: string;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header band
    doc.rect(0, 0, doc.page.width, 98).fill('#071923');
    doc.fillColor('#FBBF24').fontSize(11).font('Helvetica-Bold').text('DHANYA ENTERPRISES', 48, 26);
    doc
      .fillColor('#FFFFFF')
      .fontSize(17)
      .font('Helvetica-Bold')
      .text('Credit Score Request Verification Dossier', 48, 44);
    doc
      .fillColor('#93C5FD')
      .fontSize(9)
      .font('Helvetica')
      .text(
        'Ooty-Mysore Main Road, Opp. KSRTC Bus Stand, Gundlupet - 571111  |  Tel: 08229-450417',
        48,
        72
      );

    // Status banner
    doc.rect(48, 122, doc.page.width - 96, 44).fillAndStroke('#FEF3C7', '#D97706');
    doc
      .fillColor('#92400E')
      .fontSize(11)
      .font('Helvetica-Bold')
      .text('REQUEST STATUS: REGISTERED — REPORT HELD PENDING VERIFICATION & PAYMENT', 62, 134);
    doc
      .fillColor('#78350F')
      .fontSize(9)
      .font('Helvetica')
      .text(
        `Service Fee: Rs. ${data.fee}  |  Reference ID: ${data.referenceId}  |  Submitted: ${new Date(
          data.createdAt
        ).toLocaleString('en-IN')}`,
        62,
        150
      );

    // Applicant details table
    const rows: Array<[string, string]> = [
      ['Reference ID', data.referenceId],
      ['Applicant Full Name', data.name],
      ['Date of Birth (DOB)', data.dob],
      ['PAN Card Number', data.pan],
      ['Aadhaar Number (Masked)', data.aadhaarMasked],
      ['Mobile Number', data.phone],
      ['Email ID', data.email],
      ['Applicant Consent', 'YES — Explicit consent recorded online'],
      ['OTP Verification', data.otpSubmitted ? 'OTP Submitted by Applicant' : 'Pending / As Required'],
      ['Credit Score Status', 'Awaiting Authorized Credit Bureau API / Operator Verification'],
    ];

    let y = 192;
    rows.forEach(([label, val], idx) => {
      doc.rect(48, y, doc.page.width - 96, 30).fill(idx % 2 === 0 ? '#F8FAFC' : '#FFFFFF');
      doc.rect(48, y, doc.page.width - 96, 30).stroke('#CBD5E1');
      doc.fillColor('#334155').fontSize(9.5).font('Helvetica-Bold').text(label, 60, y + 10);
      doc.fillColor('#0F172A').fontSize(9.5).font('Helvetica').text(val, 240, y + 10, {
        width: doc.page.width - 300,
      });
      y += 30;
    });

    doc.moveDown(2);
    doc
      .fillColor('#475569')
      .fontSize(8.5)
      .font('Helvetica')
      .text(
        'Important Notice: This document confirms your official request submission at Dhanya Enterprises. It does not display a credit score until verified through an authorized credit bureau response or operator-uploaded report.',
        48,
        y + 26,
        { width: doc.page.width - 96 }
      );
    doc
      .fillColor('#64748B')
      .fontSize(8)
      .text('Dhanya Enterprises — Digital Citizen e-Seva Portal | Gundlupet', 48, 760, {
        align: 'center',
        width: doc.page.width - 96,
      });

    doc.end();
  });
}

function buildCreditScorePdfBuffer(data: {
  referenceId: string;
  name: string;
  phone: string;
  pan: string;
  bureau: string;
  score: string;
  summaryLines: string[];
  fetchedAt: string;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header band
    doc.rect(0, 0, doc.page.width, 96).fill('#071923');
    doc.fillColor('#FBBF24').fontSize(11).font('Helvetica-Bold').text('DHANYA ENTERPRISES', 48, 28);
    doc.fillColor('#FFFFFF').fontSize(19).font('Helvetica-Bold').text('Official Credit Score Report', 48, 46);
    doc.fillColor('#93C5FD').fontSize(9).font('Helvetica').text(
      'Ooty-Mysore Main Road, Opp. KSRTC Bus Stand, Gundlupet - 571111  |  Tel: 08229-450417',
      48,
      73
    );

    doc.moveDown(2.6);
    doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold').text(`Reference ID: ${data.referenceId}`);
    doc.fontSize(9.5).font('Helvetica').fillColor('#475569').text(`Generated At: ${data.fetchedAt}`);
    doc.text(`Bureau Source: ${data.bureau}`);

    doc.moveDown(1);
    doc.rect(48, doc.y, doc.page.width - 96, 84).fill('#EFF6FF');
    const boxTop = doc.y + 14;
    doc.fillColor('#0B3C8C').fontSize(10).font('Helvetica-Bold').text('CREDIT SCORE', 68, boxTop);
    doc.fillColor('#072257').fontSize(34).font('Helvetica-Bold').text(data.score, 68, boxTop + 16);
    doc.fillColor('#1E293B').fontSize(10).font('Helvetica-Bold').text(`Applicant: ${data.name}`, 250, boxTop + 6);
    doc.font('Helvetica').fontSize(9.5).text(`PAN: ${data.pan}`, 250, boxTop + 24);
    doc.text(`Mobile: ${data.phone}`, 250, boxTop + 40);

    doc.y = boxTop + 86;
    doc.moveDown(0.8);
    doc.fillColor('#0B3C8C').fontSize(12).font('Helvetica-Bold').text('Bureau Report Summary');
    doc.moveTo(48, doc.y + 4).lineTo(doc.page.width - 48, doc.y + 4).strokeColor('#CBD5E1').stroke();
    doc.moveDown(0.9);

    doc.fillColor('#1E293B').fontSize(10).font('Helvetica');
    for (const line of data.summaryLines) {
      doc.text(`• ${line}`, { lineGap: 4 });
    }

    doc.moveDown(2);
    doc.fillColor('#64748B').fontSize(8.5).font('Helvetica').text(
      'This PDF summary was generated directly from an authorized RBI-licensed credit bureau API response with explicit applicant consent. For full dispute or correction inquiries, contact info@dhanyaenterprises.co.in.',
      { align: 'left' }
    );

    doc.end();
  });
}

async function fetchCreditReportFromDecentro(params: {
  referenceId: string;
  name: string;
  phone: string;
  pan: string;
  dob?: string;
  aadhaarNumber?: string;
  email?: string;
  extraInfo?: string;
}): Promise<
  | {
      ok: true;
      score: string;
      bureau: string;
      summaryText: string;
      pdfBuffer: Buffer;
    }
  | { ok: false; message: string }
> {
  const clientId = process.env.DECENTRO_CLIENT_ID?.trim() || '';
  const clientSecret = process.env.DECENTRO_CLIENT_SECRET?.trim() || '';
  const moduleSecret = process.env.DECENTRO_MODULE_SECRET?.trim() || '';
  if (!clientId || !clientSecret || !moduleSecret) {
    return { ok: false, message: 'Credit bureau API credentials are not configured yet.' };
  }

  const isStaging = (process.env.DECENTRO_ENV || 'production').trim().toLowerCase() === 'staging';
  const endpoint = isStaging
    ? 'https://in.staging.decentro.tech/v2/credit/report/summary'
    : 'https://in.decentro.tech/v2/credit/report/summary';

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        client_id: clientId,
        client_secret: clientSecret,
        module_secret: moduleSecret,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        reference_id: params.referenceId,
        consent: true,
        consent_purpose: 'Consumer requested personal credit score and summary report via Dhanya Enterprises.',
        name: params.name,
        mobile: params.phone,
        id_number: params.pan,
        id_type: 'PAN',
        ...(params.dob ? { date_of_birth: params.dob } : {}),
        ...(params.email ? { email: params.email } : {}),
      }),
      signal: AbortSignal.timeout(15000),
    });

    const json = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (!response.ok || !json) {
      const apiErr =
        typeof json?.message === 'string' && json.message.trim()
          ? json.message.trim()
          : `Bureau API returned status ${response.status}.`;
      return { ok: false, message: apiErr };
    }

    const dataObj = (json.data && typeof json.data === 'object'
      ? json.data
      : json) as Record<string, unknown>;
    const scoreRaw =
      dataObj.creditScore ??
      dataObj.credit_score ??
      dataObj.score ??
      (dataObj.cCRResponse && typeof dataObj.cCRResponse === 'object'
        ? (dataObj.cCRResponse as Record<string, unknown>).score
        : undefined);

    const scoreStr =
      typeof scoreRaw === 'number' || (typeof scoreRaw === 'string' && scoreRaw.trim())
        ? String(scoreRaw).trim()
        : '';

    if (!scoreStr) {
      return {
        ok: false,
        message: 'Bureau API responded without a credit score value. Queued for operator verification.',
      };
    }

    const bureau =
      typeof dataObj.bureau === 'string' && dataObj.bureau.trim()
        ? dataObj.bureau.trim()
        : 'Authorized Credit Bureau (via Decentro)';

    const summaryLines: string[] = [
      `Credit Score: ${scoreStr}`,
      `Bureau: ${bureau}`,
      `Applicant Name: ${params.name}`,
      ...(params.dob ? [`Date of Birth: ${params.dob}`] : []),
      `PAN Number: ${params.pan}`,
      ...(params.aadhaarNumber
        ? [`Aadhaar Number: ${maskAadhaarNumber(params.aadhaarNumber)}`]
        : []),
      `Mobile Number: ${params.phone}`,
      ...(params.email ? [`Email ID: ${params.email}`] : []),
    ];
    if (params.extraInfo) summaryLines.push(`Submitted Details: ${params.extraInfo}`);

    const summaryKeys = [
      ['activeAccounts', 'Active Accounts'],
      ['totalAccounts', 'Total Accounts'],
      ['closedAccounts', 'Closed Accounts'],
      ['overdueAccounts', 'Overdue Accounts'],
      ['enquiries', 'Recent Enquiries'],
    ] as const;
    for (const [key, label] of summaryKeys) {
      const val = dataObj[key];
      if (typeof val === 'number' || (typeof val === 'string' && val.trim())) {
        summaryLines.push(`${label}: ${String(val)}`);
      }
    }

    const fetchedAt = new Date().toISOString();
    const pdfBuffer = await buildCreditScorePdfBuffer({
      referenceId: params.referenceId,
      name: params.name,
      phone: params.phone,
      pan: params.pan,
      bureau,
      score: scoreStr,
      summaryLines,
      fetchedAt,
    });

    return {
      ok: true,
      score: scoreStr,
      bureau,
      summaryText: `Credit Score: ${scoreStr} (${bureau})`,
      pdfBuffer,
    };
  } catch (err) {
    console.error('[credit-bureau] Decentro request failed:', err);
    return { ok: false, message: 'Unable to reach credit bureau API right now.' };
  }
}

async function tryAutoFulfillInstantBatch(
  cfg: StoredInstantPortalsConfig,
  payload: {
    action?: 'lookup' | 'verify_otp' | 'fulfill';
    serviceId: InstantServiceKey;
    lookupNumber: string;
    extraInfo?: string;
    applicantName: string;
    phone: string;
    referenceId: string;
    otpCode?: string;
    otpSessionId?: string;
  }
): Promise<{
  status?: 'otp_required' | 'preview_ready' | 'completed';
  autoFetchStatus: AutoFetchStatus;
  autoFetchMessage?: string;
  completed: boolean;
  otpRequired?: boolean;
  otpSessionId?: string;
  maskedTarget?: string;
  promptMessage?: string;
  previewSummary?: string;
  resultText?: string;
  file?: { originalName: string; mimeType: AllowedMime; buffer: Buffer };
}> {
  const relayOnline = isRelayOnline(cfg);
  const webhookUrl = isSafeExternalWebhookUrl(cfg.autoFulfillWebhookUrl);

  if (webhookUrl) {
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(cfg.autoFulfillApiKey ? { 'X-Api-Key': cfg.autoFulfillApiKey } : {}),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(12000),
      });
      if (response.ok) {
        const data = (await response.json().catch(() => null)) as {
          status?: unknown;
          otpRequired?: unknown;
          otpSessionId?: unknown;
          maskedTarget?: unknown;
          message?: unknown;
          promptMessage?: unknown;
          previewSummary?: unknown;
          resultText?: unknown;
          fileBase64?: unknown;
          fileName?: unknown;
          mimeType?: unknown;
        } | null;

        if (data) {
          const rawStatus = typeof data.status === 'string' ? data.status.trim() : '';
          if (rawStatus === 'otp_required' || data.otpRequired === true) {
            return {
              status: 'otp_required',
              autoFetchStatus: 'otp_required',
              completed: false,
              otpRequired: true,
              ...(typeof data.otpSessionId === 'string'
                ? { otpSessionId: data.otpSessionId.trim().slice(0, 120) }
                : {}),
              ...(typeof data.maskedTarget === 'string'
                ? { maskedTarget: data.maskedTarget.trim().slice(0, 80) }
                : {}),
              ...(typeof data.promptMessage === 'string' || typeof data.message === 'string'
                ? {
                    promptMessage: String(data.promptMessage || data.message)
                      .trim()
                      .slice(0, 240),
                  }
                : {}),
            };
          }

          const resultText =
            typeof data.resultText === 'string' ? data.resultText.trim().slice(0, 600) : '';
          const previewSummary =
            typeof data.previewSummary === 'string'
              ? data.previewSummary.trim().slice(0, 600)
              : resultText;
          let deliveredFile:
            | { originalName: string; mimeType: AllowedMime; buffer: Buffer }
            | undefined;

          if (
            typeof data.fileBase64 === 'string' &&
            data.fileBase64.length > 0 &&
            data.fileBase64.length <= Math.ceil(MAX_FILE_BYTES * 1.4)
          ) {
            const buf = Buffer.from(data.fileBase64, 'base64');
            const declaredMime =
              typeof data.mimeType === 'string' ? data.mimeType.toLowerCase() : '';
            const verifiedMime =
              verifyMagicBytes(buf, declaredMime) || verifyMagicBytes(buf, '');
            if (buf.length > 0 && buf.length <= MAX_FILE_BYTES && verifiedMime) {
              const ext = MIME_TO_EXT[verifiedMime];
              deliveredFile = {
                originalName: sanitizeDisplayFileName(
                  typeof data.fileName === 'string'
                    ? data.fileName
                    : `${payload.serviceId}-print${ext}`,
                  ext
                ),
                mimeType: verifiedMime,
                buffer: buf,
              };
            }
          }

          if (rawStatus === 'preview_ready') {
            return {
              status: 'preview_ready',
              autoFetchStatus: relayOnline ? 'relay_queued' : 'operator_required',
              completed: false,
              ...(previewSummary ? { previewSummary } : {}),
              ...(deliveredFile ? { file: deliveredFile } : {}),
            };
          }

          if (rawStatus === 'completed' && (resultText || deliveredFile)) {
            return {
              status: 'completed',
              autoFetchStatus: 'completed',
              completed: true,
              ...(resultText ? { resultText } : {}),
              ...(previewSummary ? { previewSummary } : {}),
              ...(deliveredFile ? { file: deliveredFile } : {}),
            };
          }
        }
      }
    } catch {
      // fall through to direct portal probe / relay status
    }
  }

  // Probe Ahara directly when no external webhook answered for Ration Card Print
  if (payload.serviceId === 'ration-print') {
    try {
      const probeRes = await fetch('https://ahara.karnataka.gov.in/WebForms/Show_RationCard.aspx', {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; DhanyaEnterprisesPortal/1.0)',
        },
        signal: AbortSignal.timeout(3500),
      });
      if (probeRes.ok) {
        const html = await probeRes.text().catch(() => '');
        if (/captcha|otp|__VIEWSTATE|ddldistrict/i.test(html)) {
          return {
            completed: false,
            autoFetchStatus: relayOnline ? 'relay_queued' : 'operator_required',
            autoFetchMessage: relayOnline
              ? 'Ahara portal requires District/Captcha/OTP — queued for Dhanya Shop-PC Relay.'
              : 'Ahara portal requires District/Captcha/OTP verification on operator portal before PDF unlocks.',
          };
        }
      }
      return {
        completed: false,
        autoFetchStatus: relayOnline ? 'relay_queued' : 'portal_unreachable',
        autoFetchMessage: relayOnline
          ? 'Queued for Indian Shop-PC Ahara Relay to download PDF.'
          : 'Ahara portal returned an error from the cloud server. Assigned to Dhanya Enterprises operator desk.',
      };
    } catch {
      return {
        completed: false,
        autoFetchStatus: relayOnline ? 'relay_queued' : 'portal_unreachable',
        autoFetchMessage: relayOnline
          ? 'Cloud server is outside India; queued for Indian Shop-PC Ahara Relay.'
          : 'Karnataka Ahara (ahara.karnataka.gov.in) blocks non-Indian cloud servers and requires Captcha/OTP. Assigned to Dhanya Enterprises operator desk.',
      };
    }
  }

  return {
    completed: false,
    autoFetchStatus: relayOnline ? 'relay_queued' : 'operator_required',
    autoFetchMessage: relayOnline
      ? 'Queued for Indian Shop-PC Relay.'
      : 'Assigned to Dhanya Enterprises operator desk for official portal verification & upload.',
  };
}

async function readAdminBiometrics(): Promise<StoredAdminBiometricCredential[]> {
  try {
    const raw = await fs.readFile(ADMIN_BIOMETRIC_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredAdminBiometricCredential =>
        Boolean(item) &&
        typeof item.credentialId === 'string' &&
        typeof item.publicKeySpkiBase64 === 'string' &&
        (item.alg === -7 || item.alg === -257) &&
        typeof item.rpId === 'string' &&
        typeof item.counter === 'number'
    );
  } catch {
    return [];
  }
}

async function writeAdminBiometrics(list: StoredAdminBiometricCredential[]): Promise<void> {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  const tempPath = `${ADMIN_BIOMETRIC_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(list, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  await fs.rename(tempPath, ADMIN_BIOMETRIC_FILE);
}

function sanitizeReviewText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\x00-\x1F\x7F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

async function readReviewsStore(): Promise<StoredReviewItem[]> {
  try {
    const raw = await fs.readFile(REVIEWS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StoredReviewItem =>
        Boolean(item) &&
        typeof item.reviewId === 'string' &&
        REVIEW_ID_RE.test(item.reviewId) &&
        typeof item.reviewerName === 'string' &&
        typeof item.village === 'string' &&
        typeof item.serviceUsed === 'string' &&
        typeof item.rating === 'number' &&
        item.rating >= 1 &&
        item.rating <= 5 &&
        typeof item.comment === 'string' &&
        typeof item.createdAt === 'string'
    );
  } catch {
    return [];
  }
}

async function writeReviewsStore(reviews: StoredReviewItem[]): Promise<void> {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });
  const tempPath = `${REVIEWS_FILE}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(reviews, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
  await fs.rename(tempPath, REVIEWS_FILE);
}

function cleanupExpiredBiometricChallenges(): void {
  const now = Date.now();
  for (const [id, entry] of biometricChallenges.entries()) {
    if (entry.expiresAt <= now) {
      biometricChallenges.delete(id);
    }
  }
}

function resolveWebAuthnRp(req: Request): { rpId: string; expectedOrigin: string } | null {
  const rawHostHeader =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host']
      : req.get('host') || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
  const hostHostname = rawHostHeader.replace(/:\d+$/, '');
  if (!hostHostname || !/^[a-z0-9.-]{1,253}$/.test(hostHostname)) {
    return null;
  }

  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  if (originHeader) {
    try {
      const parsedOrigin = new URL(originHeader);
      const isLocalHost =
        parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1';
      if (parsedOrigin.protocol !== 'https:' && !(parsedOrigin.protocol === 'http:' && isLocalHost)) {
        return null;
      }
      if (parsedOrigin.hostname.toLowerCase() !== hostHostname) {
        return null;
      }
      return {
        rpId: hostHostname,
        expectedOrigin: parsedOrigin.origin,
      };
    } catch {
      return null;
    }
  }

  const proto =
    req.protocol === 'https' || hostHostname === 'localhost' || hostHostname === '127.0.0.1'
      ? req.protocol
      : 'https';
  return {
    rpId: hostHostname,
    expectedOrigin: `${proto}://${rawHostHeader}`,
  };
}

function verifyWebAuthnAuthData(
  authDataBuf: Buffer,
  expectedRpId: string
): { counter: number } | null {
  if (authDataBuf.length < 37) {
    return null;
  }
  const rpIdHash = authDataBuf.subarray(0, 32);
  const expectedRpIdHash = crypto.createHash('sha256').update(expectedRpId, 'utf8').digest();
  if (!crypto.timingSafeEqual(rpIdHash, expectedRpIdHash)) {
    return null;
  }
  const flags = authDataBuf[32];
  const userPresent = (flags & 0x01) !== 0;
  const userVerified = (flags & 0x04) !== 0;
  if (!userPresent || !userVerified) {
    return null;
  }
  const counter = authDataBuf.readUInt32BE(33);
  return { counter };
}

async function readClaimedAdminCredential(): Promise<StoredAdminCredential | null> {
  try {
    const raw = await fs.readFile(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredAdminCredential;
    if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

async function getEffectiveOwnerEmail(): Promise<string> {
  const envEmail = getEnvOwnerEmail();
  if (envEmail) return envEmail;
  const claimed = await readClaimedAdminCredential();
  if (claimed?.ownerEmail && EMAIL_RE.test(claimed.ownerEmail)) {
    return claimed.ownerEmail.toLowerCase();
  }
  return '';
}

async function isAdminConfigured(): Promise<{
  configured: boolean;
  usingEnv: boolean;
  twoFactorRequired: boolean;
  maskedOwnerEmail?: string;
}> {
  const envPass = getEnvAdminPasscode();
  const claimed = await readClaimedAdminCredential();
  const configured = envPass.length > 0 || Boolean(claimed);
  const ownerEmail = await getEffectiveOwnerEmail();
  const twoFactorRequired = Boolean(ownerEmail && isEmailOtpConfigured());
  return {
    configured,
    usingEnv: envPass.length > 0,
    twoFactorRequired,
    maskedOwnerEmail: ownerEmail ? maskEmail(ownerEmail) : undefined,
  };
}

async function verifyAdminPasscode(candidate: string): Promise<boolean> {
  const envPasscode = getEnvAdminPasscode();
  if (envPasscode.length > 0) {
    return constantTimeCompareStrings(candidate, envPasscode);
  }

  const claimed = await readClaimedAdminCredential();
  if (!claimed) {
    return false;
  }
  return verifySecretScrypt(candidate, claimed.salt, claimed.hash);
}

function signPayloadToken(payloadObj: Record<string, unknown>): string {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedPayload(authHeader: string | undefined): Record<string, unknown> | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) {
    return null;
  }

  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) {
    return null;
  }

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as Record<string, unknown>;
    if (typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function issueAdminToken(): { token: string; expiresAt: string } {
  const exp = Date.now() + ADMIN_SESSION_TTL_MS;
  return {
    token: signPayloadToken({ role: 'admin', iat: Date.now(), exp }),
    expiresAt: new Date(exp).toISOString(),
  };
}

interface VerifiedClientClaims {
  clientId: string;
  userId: string;
  userIdNormalized: string;
}

function issueClientToken(client: StoredClientAccount): { token: string; expiresAt: string } {
  const exp = Date.now() + CLIENT_SESSION_TTL_MS;
  return {
    token: signPayloadToken({
      role: 'client',
      clientId: client.clientId,
      userId: client.userId,
      userIdNormalized: client.userIdNormalized,
      iat: Date.now(),
      exp,
    }),
    expiresAt: new Date(exp).toISOString(),
  };
}

function extractVerifiedClient(authHeader: string | undefined): VerifiedClientClaims | null {
  const decoded = verifySignedPayload(authHeader);
  if (!decoded || decoded.role !== 'client') return null;
  if (
    typeof decoded.clientId !== 'string' ||
    typeof decoded.userId !== 'string' ||
    typeof decoded.userIdNormalized !== 'string'
  ) {
    return null;
  }
  return {
    clientId: decoded.clientId,
    userId: decoded.userId,
    userIdNormalized: decoded.userIdNormalized,
  };
}

function verifyAdminTokenHeader(authHeader: string | undefined): boolean {
  const decoded = verifySignedPayload(authHeader);
  return Boolean(decoded && decoded.role === 'admin');
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!verifyAdminTokenHeader(req.headers.authorization)) {
    res.status(401).json({ error: 'Unauthorized. Please log in to the owner portal.' });
    return;
  }
  next();
}

interface ClientAuthedRequest extends Request {
  verifiedClient?: VerifiedClientClaims;
}

function requireClient(req: ClientAuthedRequest, res: Response, next: NextFunction): void {
  const verified = extractVerifiedClient(req.headers.authorization);
  if (!verified) {
    res.status(401).json({ error: 'Unauthorized. Please sign in with your User ID and Password.' });
    return;
  }
  req.verifiedClient = verified;
  next();
}

function sanitizeDisplayFileName(rawName: string, fallbackExt: string): string {
  const base = path
    .basename(rawName || 'document')
    .replace(/[\u0000-\u001f\u007f"\\/<>:|?*]/g, '_')
    .trim();
  const sliced = base.slice(0, 80) || `document${fallbackExt}`;
  return sliced;
}

function sanitizeAsciiDownloadName(rawName: string, fallbackExt: string): string {
  const cleaned = rawName
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 64);
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return `document${fallbackExt}`;
  }
  return cleaned.endsWith(fallbackExt) ? cleaned : `${cleaned}${fallbackExt}`;
}

function verifyMagicBytes(buf: Buffer, declaredMime: string): AllowedMime | null {
  if (buf.length < 12) {
    return null;
  }
  const normalizedDeclared = declaredMime.trim().toLowerCase();
  const isDeclaredGenericOrEmpty =
    !normalizedDeclared ||
    normalizedDeclared === 'application/octet-stream' ||
    normalizedDeclared === 'image/jpg' ||
    normalizedDeclared === 'image/pjpeg';

  // PDF: %PDF-
  if (
    (normalizedDeclared === 'application/pdf' || isDeclaredGenericOrEmpty) &&
    buf[0] === 0x25 &&
    buf[1] === 0x50 &&
    buf[2] === 0x44 &&
    buf[3] === 0x46 &&
    buf[4] === 0x2d
  ) {
    return 'application/pdf';
  }
  // JPEG: FF D8 FF
  if (
    (normalizedDeclared === 'image/jpeg' || isDeclaredGenericOrEmpty) &&
    buf[0] === 0xff &&
    buf[1] === 0xd8 &&
    buf[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    (normalizedDeclared === 'image/png' || isDeclaredGenericOrEmpty) &&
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
    (normalizedDeclared === 'image/webp' || isDeclaredGenericOrEmpty) &&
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
  app.use(express.json({ limit: '55mb' }));

  // Upload client documents (up to 6 files) & application metadata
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
    const rawEmail = typeof body.email === 'string' ? body.email.trim().slice(0, 120) : '';
    const cleanEmail = EMAIL_RE.test(rawEmail) ? rawEmail.toLowerCase() : '';
    const verifiedClient = extractVerifiedClient(req.headers.authorization);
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
      res.status(400).json({
        error: `Please attach 1 to ${MAX_FILES} valid documents (PDF, JPG, PNG, WEBP).`,
      });
      return;
    }

    const parsedFiles: Array<{
      originalName: string;
      mimeType: AllowedMime;
      buffer: Buffer;
      slotIndex?: number;
    }> = [];

    for (const item of body.files as UploadFilePayload[]) {
      const fileName = typeof item.name === 'string' ? item.name : 'document';
      const fileType = typeof item.type === 'string' ? item.type.toLowerCase() : '';
      const rawBase64 = typeof item.dataBase64 === 'string' ? item.dataBase64 : '';
      const rawSlot =
        typeof item.slotIndex === 'number' &&
        Number.isInteger(item.slotIndex) &&
        item.slotIndex >= 0 &&
        item.slotIndex < MAX_FILES
          ? item.slotIndex
          : undefined;

      if (!rawBase64 || rawBase64.length > Math.ceil(MAX_FILE_BYTES * 1.4)) {
        res.status(400).json({ error: 'Each file must be 8 MB or smaller.' });
        return;
      }

      const buffer = Buffer.from(rawBase64, 'base64');
      if (buffer.length === 0 || buffer.length > MAX_FILE_BYTES) {
        res.status(400).json({ error: 'Each file must be non-empty and under 8 MB.' });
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
        slotIndex: rawSlot,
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

      for (let i = 0; i < parsedFiles.length; i++) {
        const pf = parsedFiles[i];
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
          slotIndex: pf.slotIndex ?? i,
        });
      }

      let parsedPanDetails: PanApplicationDetails | undefined;
      if (body.panDetails && typeof body.panDetails === 'object') {
        const appType = body.panDetails.applicationType === 'correction' ? 'correction' : 'new';
        const dob =
          typeof body.panDetails.dob === 'string' ? body.panDetails.dob.trim().slice(0, 20) : '';
        const fatherName =
          typeof body.panDetails.fatherName === 'string'
            ? body.panDetails.fatherName.trim().slice(0, 120)
            : '';
        const existingPan =
          typeof body.panDetails.existingPan === 'string'
            ? body.panDetails.existingPan.trim().toUpperCase().slice(0, 20)
            : '';
        const correctionDetails =
          typeof body.panDetails.correctionDetails === 'string'
            ? body.panDetails.correctionDetails.trim().slice(0, 240)
            : '';
        parsedPanDetails = {
          applicationType: appType,
          ...(dob ? { dob } : {}),
          ...(fatherName ? { fatherName } : {}),
          ...(existingPan ? { existingPan } : {}),
          ...(correctionDetails ? { correctionDetails } : {}),
        };
      }

      let parsedPayment: PaymentSubmissionInfo | undefined;
      if (body.payment && typeof body.payment === 'object') {
        const payMethod: 'paytm_qr' | 'paytm_swipe' | 'razorpay' | 'cashfree' =
          body.payment.method === 'cashfree'
            ? 'cashfree'
            : body.payment.method === 'razorpay'
            ? 'razorpay'
            : body.payment.method === 'paytm_swipe'
            ? 'paytm_swipe'
            : 'paytm_qr';
        const receiptToken =
          typeof (body.payment as { receiptToken?: unknown }).receiptToken === 'string'
            ? (body.payment as { receiptToken: string }).receiptToken.trim()
            : '';

        if (payMethod === 'razorpay' || payMethod === 'cashfree') {
          const verifiedReceipt = verifyRazorpayReceiptToken(receiptToken);
          const resolvedMethod: 'razorpay' | 'cashfree' =
            verifiedReceipt?.method === 'cashfree' ? 'cashfree' : 'razorpay';
          if (!verifiedReceipt || resolvedMethod !== payMethod) {
            res.status(400).json({
              error: 'Unable to verify online payment receipt. Please retry payment.',
            });
            await fs.rm(batchDir, { recursive: true, force: true }).catch(() => undefined);
            return;
          }
          parsedPayment = {
            method: resolvedMethod,
            amount: verifiedReceipt.amount,
            transactionId: verifiedReceipt.paymentId,
            orderId: verifiedReceipt.orderId,
            status: 'verified',
            paidAt: verifiedReceipt.verifiedAt,
          };
        } else {
          const txnId =
            typeof body.payment.transactionId === 'string'
              ? body.payment.transactionId.trim().slice(0, 64)
              : '';
          if (txnId.length < 6) {
            res.status(400).json({
              error: 'Please enter a valid Paytm / UPI Transaction ID (UTR number).',
            });
            await fs.rm(batchDir, { recursive: true, force: true }).catch(() => undefined);
            return;
          }
          const panCfg = await readPanPortalConfig();
          const instantDefaultFee =
            serviceId in INSTANT_SERVICE_DEFAULT_FEES
              ? INSTANT_SERVICE_DEFAULT_FEES[serviceId as InstantServiceKey]
              : undefined;
          const customFee = panCfg.serviceFees?.[serviceId];
          const serverFee =
            serviceId === 'pan-correction'
              ? panCfg.correctionPanFee
              : serviceId === 'pan-new'
              ? panCfg.newPanFee
              : serviceId === 'photo-studio-digital'
              ? panCfg.photoDigitalFee
              : serviceId === 'photo-studio-print'
              ? panCfg.photoPrintFee
              : typeof customFee === 'number' && customFee > 0
              ? customFee
              : instantDefaultFee !== undefined
              ? instantDefaultFee
              : typeof body.payment.amount === 'number' &&
                Number.isFinite(body.payment.amount) &&
                body.payment.amount > 0
              ? Math.round(body.payment.amount)
              : 200;

          parsedPayment = {
            method: payMethod === 'paytm_swipe' ? 'paytm_swipe' : 'paytm_qr',
            amount: serverFee,
            transactionId: txnId,
            status: 'submitted',
            paidAt: new Date().toISOString(),
          };
        }
      }

      const now = new Date();
      const expiresAt = new Date(now.getTime() + BATCH_TTL_MS);
      const batchMeta: StoredBatchMeta = {
        batchId,
        referenceId,
        clientUserId: verifiedClient?.userId,
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail || undefined,
        serviceId,
        serviceLabel,
        village,
        notes,
        ...(parsedPanDetails ? { panDetails: parsedPanDetails } : {}),
        ...(parsedPayment ? { payment: parsedPayment } : {}),
        status: 'pending',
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
          slotIndex: f.slotIndex,
          downloadPath: `/api/documents/${encodeURIComponent(batchId)}/file/${encodeURIComponent(f.fileId)}`,
          viewPath: `/api/documents/${encodeURIComponent(batchId)}/file/${encodeURIComponent(f.fileId)}?inline=1`,
        })),
      });
    } catch {
      await fs.rm(batchDir, { recursive: true, force: true }).catch(() => undefined);
      res.status(500).json({ error: 'Could not save documents. Please try again.' });
    }
  });

  // Fetch single batch metadata for /d/:batchId link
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
          slotIndex: f.slotIndex,
        })),
      });
    } catch {
      res.status(404).json({ error: 'Document link not found or expired.' });
    }
  });

  // Stream / download a single batch document for /d/:batchId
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

  // ---------------- OTP CONFIGURATION STATUS ----------------

  app.get('/api/otp/config-status', async (_req: Request, res: Response) => {
    const emailConfigured = isEmailOtpConfigured();
    const smsConfigured = isSmsOtpConfigured();
    const smsActive = await isSmsOtpEffectivelyActive();
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      emailConfigured,
      smsConfigured,
      smsActive,
      smsPaused: SMS_OTP_PAUSED_BY_OWNER,
      smsDepleted: Boolean(!SMS_OTP_PAUSED_BY_OWNER && smsConfigured && !smsActive),
      owner2faConfigured: Boolean(getEnvOwnerEmail() && emailConfigured),
    });
  });

  // ---------------- PAN PORTAL & PAYTM QR CONFIGURATION ----------------

  app.get('/api/pan-portal/config', async (_req: Request, res: Response) => {
    const cfg = await readPanPortalConfig();
    let hasQrImage = false;
    if (cfg.qrStoredName && cfg.qrMimeType) {
      const qrPath = resolveInsideUploadRoot(cfg.qrStoredName);
      if (qrPath) {
        const stat = await fs.stat(qrPath).catch(() => null);
        hasQrImage = Boolean(stat && stat.isFile());
      }
    }
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      newPanFee: cfg.newPanFee,
      correctionPanFee: cfg.correctionPanFee,
      photoDigitalFee: cfg.photoDigitalFee,
      photoPrintFee: cfg.photoPrintFee,
      otherServiceDefaultFee: cfg.otherServiceDefaultFee ?? 0,
      serviceFees: cfg.serviceFees ?? {},
      upiId: cfg.upiId,
      merchantName: cfg.merchantName,
      agentPanPortalUrl: cfg.agentPanPortalUrl,
      hasQrImage,
      updatedAt: cfg.updatedAt || null,
    });
  });

  // Shared server-side fee resolver for online payment orders
  function resolveOrderAmountRupees(
    serviceId: string,
    customAmount: unknown,
    panCfg: StoredPanPortalConfig
  ): number {
    const instantDefaultFee =
      serviceId in INSTANT_SERVICE_DEFAULT_FEES
        ? INSTANT_SERVICE_DEFAULT_FEES[serviceId as InstantServiceKey]
        : undefined;
    const customFee = panCfg.serviceFees?.[serviceId];

    if (serviceId === 'pan-correction') {
      return panCfg.correctionPanFee;
    }
    if (serviceId === 'pan-new') {
      return panCfg.newPanFee;
    }
    if (serviceId === 'photo-studio-digital') {
      return panCfg.photoDigitalFee;
    }
    if (serviceId === 'photo-studio-print') {
      return panCfg.photoPrintFee;
    }
    if (typeof customFee === 'number' && customFee > 0) {
      return Math.round(customFee);
    }
    if (instantDefaultFee !== undefined) {
      return instantDefaultFee;
    }
    if (
      typeof customAmount === 'number' &&
      Number.isFinite(customAmount) &&
      customAmount >= 1 &&
      customAmount <= 100000
    ) {
      return Math.round(customAmount);
    }
    return 0;
  }

  // Public payment gateway capabilities (NEVER returns secret keys or CASHFREE_APP_ID)
  app.get('/api/payments/config', async (_req: Request, res: Response) => {
    const cashfreeAppId = (process.env.CASHFREE_APP_ID || '').trim();
    const cashfreeSecret = (process.env.CASHFREE_SECRET_KEY || '').trim();
    const cashfreeEnabled = Boolean(cashfreeAppId && cashfreeSecret);
    const cashfreeEnv = getCashfreeEnv();

    const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    const razorpayEnabled = Boolean(keyId && keySecret);

    const activeGateway: 'cashfree' | 'razorpay' | null = cashfreeEnabled
      ? 'cashfree'
      : razorpayEnabled
      ? 'razorpay'
      : null;

    const panCfg = await readPanPortalConfig().catch(() => null);
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      onlineGatewayEnabled: Boolean(activeGateway),
      activeGateway,
      cashfreeEnabled,
      cashfreeEnv,
      razorpayKeyId: razorpayEnabled ? keyId : null,
      methods: ['upi', 'card'],
      currency: 'INR',
      merchantName: panCfg?.merchantName || 'Dhanya Enterprises',
    });
  });

  // Create Cashfree PG order (API v2023-08-01 — UPI, Cards, NetBanking)
  app.post('/api/payments/cashfree/order', async (req: Request, res: Response) => {
    try {
      pruneCashfreeOrders();
      const appId = (process.env.CASHFREE_APP_ID || '').trim();
      const secretKey = (process.env.CASHFREE_SECRET_KEY || '').trim();
      if (!appId || !secretKey) {
        res.status(503).json({
          error: 'Cashfree online payment gateway is not configured yet. Please use UPI QR.',
        });
        return;
      }

      const body = (req.body || {}) as {
        serviceId?: unknown;
        customAmount?: unknown;
        description?: unknown;
        customerName?: unknown;
        customerPhone?: unknown;
        customerEmail?: unknown;
      };
      const serviceId =
        typeof body.serviceId === 'string' && body.serviceId.trim()
          ? body.serviceId.trim().slice(0, 60)
          : 'custom';
      const panCfg = await readPanPortalConfig();
      const amountRupees = resolveOrderAmountRupees(serviceId, body.customAmount, panCfg);

      if (!amountRupees || amountRupees < 1 || amountRupees > 100000) {
        res.status(400).json({ error: 'Please provide a valid amount between ₹1 and ₹1,00,000.' });
        return;
      }

      const rawName =
        typeof body.customerName === 'string'
          ? body.customerName.trim().replace(/[^\p{L}\p{N}\s.'-]/gu, '').slice(0, 80)
          : '';
      const customerName = rawName.length >= 2 ? rawName : 'Citizen Customer';

      const phoneDigits =
        typeof body.customerPhone === 'string'
          ? body.customerPhone.replace(/\D/g, '').slice(-10)
          : '';
      const customerPhone = phoneDigits.length === 10 ? phoneDigits : '9999999999';

      const rawEmail =
        typeof body.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 120) : '';
      const customerEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : undefined;

      const env = getCashfreeEnv();
      const baseUrl = getCashfreeBaseUrl(env);
      const orderId = `de_cf_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const customerId = `cust_${crypto.createHash('sha256').update(customerPhone).digest('hex').slice(0, 16)}`;
      const description =
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim().slice(0, 120)
          : `Dhanya Enterprises (${serviceId})`;

      const cfRes = await fetch(`${baseUrl}/orders`, {
        method: 'POST',
        headers: {
          'x-client-id': appId,
          'x-client-secret': secretKey,
          'x-api-version': CASHFREE_API_VERSION,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          order_id: orderId,
          order_amount: amountRupees,
          order_currency: 'INR',
          customer_details: {
            customer_id: customerId,
            customer_name: customerName,
            customer_phone: customerPhone,
            ...(customerEmail ? { customer_email: customerEmail } : {}),
          },
          order_note: description,
        }),
      });

      const cfData = (await cfRes.json().catch(() => ({}))) as {
        order_id?: string;
        payment_session_id?: string;
        order_currency?: string;
        message?: string;
      };

      if (!cfRes.ok || !cfData.payment_session_id || !cfData.order_id) {
        res.status(502).json({
          error: cfData.message || 'Unable to create Cashfree payment order.',
        });
        return;
      }

      cashfreeOrderStore.set(orderId, {
        amountRupees,
        serviceId,
        env,
        createdAt: Date.now(),
      });

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        orderId,
        paymentSessionId: cfData.payment_session_id,
        amountRupees,
        currency: cfData.order_currency || 'INR',
        env,
        merchantName: panCfg.merchantName || 'Dhanya Enterprises',
        description,
      });
    } catch {
      res.status(500).json({ error: 'Unable to start Cashfree online payment.' });
    }
  });

  // Verify Cashfree PG order & payment status server-to-server
  app.post('/api/payments/cashfree/verify', async (req: Request, res: Response) => {
    try {
      pruneCashfreeOrders();
      const appId = (process.env.CASHFREE_APP_ID || '').trim();
      const secretKey = (process.env.CASHFREE_SECRET_KEY || '').trim();
      if (!appId || !secretKey) {
        res.status(503).json({ error: 'Cashfree online payment gateway is not configured.' });
        return;
      }

      const body = (req.body || {}) as { orderId?: unknown };
      const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
      if (!CASHFREE_ORDER_ID_RE.test(orderId)) {
        res.status(400).json({ error: 'Invalid Cashfree order reference.' });
        return;
      }

      const tracked = cashfreeOrderStore.get(orderId);
      if (!tracked || tracked.amountRupees <= 0) {
        res.status(400).json({
          error: 'Order record expired or already verified. Please contact support.',
        });
        return;
      }

      const baseUrl = getCashfreeBaseUrl(tracked.env);
      const cfHeaders = {
        'x-client-id': appId,
        'x-client-secret': secretKey,
        'x-api-version': CASHFREE_API_VERSION,
      };

      const [orderRes, paymentsRes] = await Promise.all([
        fetch(`${baseUrl}/orders/${encodeURIComponent(orderId)}`, { headers: cfHeaders }),
        fetch(`${baseUrl}/orders/${encodeURIComponent(orderId)}/payments`, { headers: cfHeaders }),
      ]);

      const orderData = (await orderRes.json().catch(() => ({}))) as {
        order_status?: string;
        order_amount?: number;
        order_currency?: string;
      };
      const paymentsData = (await paymentsRes.json().catch(() => [])) as Array<{
        cf_payment_id?: string | number;
        payment_status?: string;
        payment_amount?: number;
        payment_currency?: string;
      }>;

      if (!orderRes.ok || !paymentsRes.ok) {
        res.status(502).json({ error: 'Unable to confirm payment status with Cashfree.' });
        return;
      }

      const isPaid = orderData.order_status === 'PAID';
      const currencyOk = (orderData.order_currency || '').toUpperCase() === 'INR';
      const amountOk = Math.round(Number(orderData.order_amount || 0)) === tracked.amountRupees;

      if (!isPaid || !currencyOk || !amountOk) {
        res.status(400).json({
          error: 'Payment is not completed yet or amount mismatch detected.',
        });
        return;
      }

      const successPayment = Array.isArray(paymentsData)
        ? paymentsData.find(
            (p) =>
              p &&
              p.payment_status === 'SUCCESS' &&
              (!p.payment_currency || p.payment_currency.toUpperCase() === 'INR') &&
              (p.payment_amount === undefined ||
                Math.round(Number(p.payment_amount)) === tracked.amountRupees)
          )
        : undefined;

      const rawPaymentId = successPayment?.cf_payment_id;
      const paymentId =
        rawPaymentId !== undefined && rawPaymentId !== null
          ? String(rawPaymentId).trim()
          : '';
      if (!/^[A-Za-z0-9_-]{4,64}$/.test(paymentId)) {
        res.status(400).json({
          error: 'Payment confirmation ID missing from gateway. Please contact support.',
        });
        return;
      }

      // Single-use order consumption blocks replay attacks
      cashfreeOrderStore.delete(orderId);

      const verifiedAt = new Date().toISOString();
      const receiptToken = signRazorpayReceiptToken({
        method: 'cashfree',
        orderId,
        paymentId,
        amount: tracked.amountRupees,
        verifiedAt,
      });

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        verified: true,
        method: 'cashfree',
        orderId,
        paymentId,
        amount: tracked.amountRupees,
        verifiedAt,
        receiptToken,
      });
    } catch {
      res.status(500).json({ error: 'Unable to verify Cashfree online payment.' });
    }
  });

  // Create Razorpay order (UPI, Visa/Mastercard/RuPay Debit & Credit Cards, NetBanking)
  app.post('/api/payments/razorpay/order', async (req: Request, res: Response) => {
    try {
      pruneRazorpayOrders();
      const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
      const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
      if (!keyId || !keySecret) {
        res.status(503).json({
          error: 'Online UPI/Card gateway is not configured yet. Please use UPI QR.',
        });
        return;
      }

      const body = (req.body || {}) as {
        serviceId?: unknown;
        customAmount?: unknown;
        description?: unknown;
      };
      const serviceId =
        typeof body.serviceId === 'string' && body.serviceId.trim()
          ? body.serviceId.trim().slice(0, 60)
          : 'custom';
      const panCfg = await readPanPortalConfig();
      const amountRupees = resolveOrderAmountRupees(serviceId, body.customAmount, panCfg);

      if (!amountRupees || amountRupees < 1 || amountRupees > 100000) {
        res.status(400).json({ error: 'Please provide a valid amount between ₹1 and ₹1,00,000.' });
        return;
      }

      const amountPaise = amountRupees * 100;
      const receipt = `de_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
      const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;

      const rzRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt,
          notes: {
            serviceId,
          },
        }),
      });

      const rzData = (await rzRes.json().catch(() => ({}))) as {
        id?: string;
        amount?: number;
        currency?: string;
        error?: { description?: string };
      };

      if (!rzRes.ok || !rzData.id) {
        res.status(502).json({
          error: rzData.error?.description || 'Unable to create online payment order.',
        });
        return;
      }

      razorpayOrderStore.set(rzData.id, {
        amountRupees,
        serviceId,
        createdAt: Date.now(),
      });

      const description =
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim().slice(0, 120)
          : `Dhanya Enterprises (${serviceId})`;

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        orderId: rzData.id,
        amountPaise: rzData.amount || amountPaise,
        amountRupees,
        currency: rzData.currency || 'INR',
        keyId,
        merchantName: panCfg.merchantName || 'Dhanya Enterprises',
        description,
      });
    } catch {
      res.status(500).json({ error: 'Unable to start online payment.' });
    }
  });

  // Verify Razorpay HMAC-SHA256 payment signature server-side
  app.post('/api/payments/razorpay/verify', (req: Request, res: Response) => {
    try {
      const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
      if (!keySecret) {
        res.status(503).json({ error: 'Online payment gateway is not configured.' });
        return;
      }

      const body = (req.body || {}) as {
        razorpay_order_id?: unknown;
        razorpay_payment_id?: unknown;
        razorpay_signature?: unknown;
      };
      const orderId =
        typeof body.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
      const paymentId =
        typeof body.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
      const signature =
        typeof body.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

      if (
        !/^order_[A-Za-z0-9]+$/.test(orderId) ||
        !/^pay_[A-Za-z0-9]+$/.test(paymentId) ||
        !/^[a-f0-9]{64}$/i.test(signature)
      ) {
        res.status(400).json({ error: 'Invalid payment verification payload.' });
        return;
      }

      const expectedHex = crypto
        .createHmac('sha256', keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const sigBuf = Buffer.from(signature.toLowerCase(), 'hex');
      const expBuf = Buffer.from(expectedHex.toLowerCase(), 'hex');
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.status(400).json({ error: 'Payment signature verification failed.' });
        return;
      }

      const tracked = razorpayOrderStore.get(orderId);
      const verifiedAmount = tracked?.amountRupees || 0;
      if (!tracked || verifiedAmount <= 0) {
        res.status(400).json({ error: 'Order record expired or missing. Please contact support.' });
        return;
      }
      razorpayOrderStore.delete(orderId);

      const verifiedAt = new Date().toISOString();
      const receiptToken = signRazorpayReceiptToken({
        method: 'razorpay',
        orderId,
        paymentId,
        amount: verifiedAmount,
        verifiedAt,
      });

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        verified: true,
        method: 'razorpay',
        orderId,
        paymentId,
        amount: verifiedAmount,
        verifiedAt,
        receiptToken,
      });
    } catch {
      res.status(500).json({ error: 'Unable to verify online payment.' });
    }
  });

  app.get('/api/pan-portal/qr', async (_req: Request, res: Response) => {
    const cfg = await readPanPortalConfig();
    if (!cfg.qrStoredName || !cfg.qrMimeType) {
      res.status(404).json({ error: 'Paytm QR scanner not uploaded yet.' });
      return;
    }
    const qrPath = resolveInsideUploadRoot(cfg.qrStoredName);
    if (!qrPath) {
      res.status(404).end();
      return;
    }
    const stat = await fs.stat(qrPath).catch(() => null);
    if (!stat || !stat.isFile()) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', cfg.qrMimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(qrPath);
  });

  app.post('/api/admin/pan-config', requireAdmin, async (req: Request, res: Response) => {
    try {
      const current = await readPanPortalConfig();
      const rawNewFee = Number(req.body?.newPanFee);
      const rawCorrFee = Number(req.body?.correctionPanFee);
      const rawPhotoDigitalFee = Number(req.body?.photoDigitalFee);
      const rawPhotoPrintFee = Number(req.body?.photoPrintFee);
      const newPanFee =
        Number.isFinite(rawNewFee) && rawNewFee >= 1 && rawNewFee <= 50000
          ? Math.round(rawNewFee)
          : current.newPanFee;
      const correctionPanFee =
        Number.isFinite(rawCorrFee) && rawCorrFee >= 1 && rawCorrFee <= 50000
          ? Math.round(rawCorrFee)
          : current.correctionPanFee;
      const photoDigitalFee =
        Number.isFinite(rawPhotoDigitalFee) &&
        rawPhotoDigitalFee >= 1 &&
        rawPhotoDigitalFee <= 5000
          ? Math.round(rawPhotoDigitalFee)
          : current.photoDigitalFee;
      const photoPrintFee =
        Number.isFinite(rawPhotoPrintFee) && rawPhotoPrintFee >= 1 && rawPhotoPrintFee <= 5000
          ? Math.round(rawPhotoPrintFee)
          : current.photoPrintFee;
      const rawOtherDefaultFee = Number(req.body?.otherServiceDefaultFee);
      const otherServiceDefaultFee =
        req.body?.otherServiceDefaultFee !== undefined &&
        Number.isFinite(rawOtherDefaultFee) &&
        rawOtherDefaultFee >= 0 &&
        rawOtherDefaultFee <= 50000
          ? Math.round(rawOtherDefaultFee)
          : current.otherServiceDefaultFee ?? 0;
      const serviceFees =
        req.body?.serviceFees !== undefined
          ? sanitizeServiceFeesInput(req.body.serviceFees)
          : current.serviceFees ?? {};
      const upiId =
        typeof req.body?.upiId === 'string'
          ? req.body.upiId.trim().slice(0, 120)
          : current.upiId;
      const merchantName =
        typeof req.body?.merchantName === 'string' && req.body.merchantName.trim()
          ? req.body.merchantName.trim().slice(0, 120)
          : current.merchantName;
      const agentPanPortalUrl =
        typeof req.body?.agentPanPortalUrl === 'string'
          ? sanitizePortalUrl(req.body.agentPanPortalUrl) || DEFAULT_AGENT_PAN_PORTAL_URL
          : current.agentPanPortalUrl;

      let qrStoredName = current.qrStoredName;
      let qrMimeType = current.qrMimeType;

      const rawQrBase64 =
        typeof req.body?.qrImageBase64 === 'string' ? req.body.qrImageBase64.trim() : '';
      const rawQrType =
        typeof req.body?.qrImageType === 'string' ? req.body.qrImageType.trim().toLowerCase() : '';

      if (rawQrBase64) {
        if (rawQrBase64.length > Math.ceil(5 * 1024 * 1024 * 1.4)) {
          res.status(400).json({ error: 'Paytm QR image must be 5 MB or smaller.' });
          return;
        }
        const buf = Buffer.from(rawQrBase64, 'base64');
        const verifiedMime = verifyMagicBytes(buf, rawQrType) || verifyMagicBytes(buf, '');
        if (
          verifiedMime !== 'image/png' &&
          verifiedMime !== 'image/jpeg' &&
          verifiedMime !== 'image/webp'
        ) {
          res.status(400).json({ error: 'Paytm QR scanner must be a JPG, PNG, or WEBP image.' });
          return;
        }
        const ext = MIME_TO_EXT[verifiedMime];
        const nextFileName = `.payment-qr${ext}`;
        const nextFilePath = resolveInsideUploadRoot(nextFileName);
        if (!nextFilePath) {
          res.status(500).json({ error: 'Unable to save QR image.' });
          return;
        }
        if (qrStoredName && qrStoredName !== nextFileName) {
          const oldPath = resolveInsideUploadRoot(qrStoredName);
          if (oldPath) {
            await fs.rm(oldPath, { force: true }).catch(() => undefined);
          }
        }
        await fs.mkdir(UPLOAD_ROOT, { recursive: true });
        await fs.writeFile(nextFilePath, buf, { mode: 0o600 });
        qrStoredName = nextFileName;
        qrMimeType = verifiedMime;
      }

      const nextConfig: StoredPanPortalConfig = {
        newPanFee,
        correctionPanFee,
        photoDigitalFee,
        photoPrintFee,
        otherServiceDefaultFee,
        serviceFees,
        upiId,
        merchantName,
        agentPanPortalUrl,
        qrStoredName,
        qrMimeType,
        updatedAt: new Date().toISOString(),
      };
      await writePanPortalConfig(nextConfig);

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        newPanFee: nextConfig.newPanFee,
        correctionPanFee: nextConfig.correctionPanFee,
        photoDigitalFee: nextConfig.photoDigitalFee,
        photoPrintFee: nextConfig.photoPrintFee,
        otherServiceDefaultFee: nextConfig.otherServiceDefaultFee ?? 0,
        serviceFees: nextConfig.serviceFees ?? {},
        upiId: nextConfig.upiId,
        merchantName: nextConfig.merchantName,
        agentPanPortalUrl: nextConfig.agentPanPortalUrl,
        hasQrImage: Boolean(nextConfig.qrStoredName),
        updatedAt: nextConfig.updatedAt,
      });
    } catch {
      res.status(500).json({ error: 'Unable to save PAN & Paytm QR configuration.' });
    }
  });

  app.delete('/api/admin/pan-config/qr', requireAdmin, async (_req: Request, res: Response) => {
    try {
      const current = await readPanPortalConfig();
      if (current.qrStoredName) {
        const oldPath = resolveInsideUploadRoot(current.qrStoredName);
        if (oldPath) {
          await fs.rm(oldPath, { force: true }).catch(() => undefined);
        }
      }
      const nextConfig: StoredPanPortalConfig = {
        ...current,
        qrStoredName: undefined,
        qrMimeType: undefined,
        updatedAt: new Date().toISOString(),
      };
      await writePanPortalConfig(nextConfig);
      res.json({ removed: true });
    } catch {
      res.status(500).json({ error: 'Unable to remove Paytm QR image.' });
    }
  });

  // Admin-only Kannada voiceover TTS generator (gemini-3.8-flash-lite-tts) for HD promo videos
  app.post('/api/admin/tts-kannada', requireAdmin, async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in server secrets.',
        });
        return;
      }
      const body = (req.body || {}) as { text?: unknown; voice?: unknown };
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text || text.length > 1800) {
        res.status(400).json({
          error: 'Please provide a Kannada script between 1 and 1800 characters.',
        });
        return;
      }
      const allowedVoices = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);
      const voice =
        typeof body.voice === 'string' && allowedVoices.has(body.voice)
          ? body.voice
          : 'Kore';

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style:
                  'Warm, confident, clear Kannada radio announcer voice for a trusted local citizen service center advertisement.',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'kn-IN',
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({
          error: 'Voiceover model did not return audio data. Please try again.',
        });
        return;
      }

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        audioBase64: audio.data,
        mimeType: 'audio/wav',
        voice,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate Kannada voiceover.';
      res.status(500).json({ error: msg });
    }
  });

  // Admin-only Private Print Portals & Automatic Print Webhook Config (NEVER exposed to citizens)
  app.get('/api/admin/instant-portals', requireAdmin, async (_req: Request, res: Response) => {
    try {
      const cfg = await readInstantPortalsConfig();
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        rationPortalUrl: cfg.rationPortalUrl,
        voterPortalUrl: cfg.voterPortalUrl,
        panFindPortalUrl: cfg.panFindPortalUrl,
        birthPortalUrl: cfg.birthPortalUrl,
        deathPortalUrl: cfg.deathPortalUrl,
        cibilPortalUrl: cfg.cibilPortalUrl,
        rtcPortalUrl: cfg.rtcPortalUrl,
        ecPortalUrl: cfg.ecPortalUrl,
        mrPortalUrl: cfg.mrPortalUrl,
        abhaPortalUrl: cfg.abhaPortalUrl,
        autoFulfillWebhookUrl: cfg.autoFulfillWebhookUrl,
        hasAutoFulfillApiKey: Boolean(cfg.autoFulfillApiKey),
        relayOnline: isRelayOnline(cfg),
        lastRelayPollAt: cfg.lastRelayPollAt || null,
        updatedAt: cfg.updatedAt || null,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load instant portal settings.' });
    }
  });

  app.post('/api/admin/instant-portals', requireAdmin, async (req: Request, res: Response) => {
    try {
      const current = await readInstantPortalsConfig();
      const clearApiKey = Boolean(req.body?.clearApiKey);
      const regenerateRelayToken = Boolean(req.body?.regenerateRelayToken);
      const rawWebhook =
        typeof req.body?.autoFulfillWebhookUrl === 'string'
          ? req.body.autoFulfillWebhookUrl.trim()
          : current.autoFulfillWebhookUrl;
      if (rawWebhook && !isSafeExternalWebhookUrl(rawWebhook)) {
        res.status(400).json({
          error: 'Webhook URL must be a valid public https:// or http:// endpoint.',
        });
        return;
      }

      const incomingKey =
        typeof req.body?.autoFulfillApiKey === 'string'
          ? req.body.autoFulfillApiKey.trim().slice(0, 240)
          : '';

      const nextCfg: StoredInstantPortalsConfig = {
        rationPortalUrl:
          req.body?.rationPortalUrl !== undefined
            ? sanitizePortalUrl(req.body.rationPortalUrl) || DEFAULT_INSTANT_PORTALS.rationPortalUrl
            : current.rationPortalUrl,
        voterPortalUrl:
          req.body?.voterPortalUrl !== undefined
            ? sanitizePortalUrl(req.body.voterPortalUrl) || DEFAULT_INSTANT_PORTALS.voterPortalUrl
            : current.voterPortalUrl,
        panFindPortalUrl:
          req.body?.panFindPortalUrl !== undefined
            ? sanitizePortalUrl(req.body.panFindPortalUrl) || DEFAULT_INSTANT_PORTALS.panFindPortalUrl
            : current.panFindPortalUrl,
        birthPortalUrl:
          req.body?.birthPortalUrl !== undefined
            ? sanitizePortalUrl(req.body.birthPortalUrl) || DEFAULT_INSTANT_PORTALS.birthPortalUrl
            : current.birthPortalUrl,
        deathPortalUrl:
          req.body?.deathPortalUrl !== undefined
            ? sanitizePortalUrl(req.body.deathPortalUrl) || DEFAULT_INSTANT_PORTALS.deathPortalUrl
            : current.deathPortalUrl,
        cibilPortalUrl:
          req.body?.cibilPortalUrl !== undefined
            ? sanitizePortalUrl(req.body.cibilPortalUrl) || DEFAULT_INSTANT_PORTALS.cibilPortalUrl
            : current.cibilPortalUrl,
        rtcPortalUrl:
          req.body?.rtcPortalUrl !== undefined
            ? sanitizePortalUrl(req.body.rtcPortalUrl) || DEFAULT_INSTANT_PORTALS.rtcPortalUrl
            : current.rtcPortalUrl,
        ecPortalUrl:
          req.body?.ecPortalUrl !== undefined
            ? sanitizePortalUrl(req.body.ecPortalUrl) || DEFAULT_INSTANT_PORTALS.ecPortalUrl
            : current.ecPortalUrl,
        mrPortalUrl:
          req.body?.mrPortalUrl !== undefined
            ? sanitizePortalUrl(req.body.mrPortalUrl) || DEFAULT_INSTANT_PORTALS.mrPortalUrl
            : current.mrPortalUrl,
        abhaPortalUrl:
          req.body?.abhaPortalUrl !== undefined
            ? sanitizePortalUrl(req.body.abhaPortalUrl) || DEFAULT_INSTANT_PORTALS.abhaPortalUrl
            : current.abhaPortalUrl,
        autoFulfillWebhookUrl: rawWebhook ? isSafeExternalWebhookUrl(rawWebhook) : '',
        autoFulfillApiKey: clearApiKey ? '' : incomingKey || current.autoFulfillApiKey,
        relayToken: regenerateRelayToken
          ? crypto.randomBytes(24).toString('base64url')
          : current.relayToken || crypto.randomBytes(24).toString('base64url'),
        ...(current.lastRelayPollAt ? { lastRelayPollAt: current.lastRelayPollAt } : {}),
        updatedAt: new Date().toISOString(),
      };
      await writeInstantPortalsConfig(nextCfg);
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        rationPortalUrl: nextCfg.rationPortalUrl,
        voterPortalUrl: nextCfg.voterPortalUrl,
        panFindPortalUrl: nextCfg.panFindPortalUrl,
        birthPortalUrl: nextCfg.birthPortalUrl,
        deathPortalUrl: nextCfg.deathPortalUrl,
        cibilPortalUrl: nextCfg.cibilPortalUrl,
        rtcPortalUrl: nextCfg.rtcPortalUrl,
        ecPortalUrl: nextCfg.ecPortalUrl,
        mrPortalUrl: nextCfg.mrPortalUrl,
        abhaPortalUrl: nextCfg.abhaPortalUrl,
        autoFulfillWebhookUrl: nextCfg.autoFulfillWebhookUrl,
        hasAutoFulfillApiKey: Boolean(nextCfg.autoFulfillApiKey),
        relayOnline: isRelayOnline(nextCfg),
        lastRelayPollAt: nextCfg.lastRelayPollAt || null,
        updatedAt: nextCfg.updatedAt,
      });
    } catch {
      res.status(500).json({ error: 'Unable to save instant portal settings.' });
    }
  });

  // Download pre-configured Indian Shop-PC Auto-Relay script (Admin only)
  app.get('/api/admin/instant-relay/script', requireAdmin, async (req: Request, res: Response) => {
    try {
      const cfg = await readInstantPortalsConfig();
      const baseOrigin =
        resolveWebAuthnRp(req)?.expectedOrigin || 'https://www.dhanyaenterprises.co.in';
      const relayToken = cfg.relayToken || '';
      const scriptContent = `#!/usr/bin/env node
/**
 * Dhanya Enterprises - Indian Shop-PC Ahara & Print Auto-Relay
 * Run on your Karnataka shop PC: node dhanya-ahara-relay.mjs
 * Automatically opens official Ahara/portal pages when paid/preview jobs arrive
 * and uploads any saved PDF/image matching the RC No / Reference ID back to your portal!
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { exec } from 'node:child_process';

const PORTAL_ORIGIN = ${JSON.stringify(baseOrigin)};
const RELAY_TOKEN = ${JSON.stringify(relayToken)};
const WATCH_DIRS = [
  path.join(process.cwd(), 'ahara-pdfs'),
  path.join(os.homedir(), 'Downloads'),
];
const openedJobs = new Set();
const uploadedSignatures = new Set();

function openBrowserUrl(url) {
  const cmd =
    process.platform === 'win32'
      ? \`cmd /c start "" "\${url}"\`
      : process.platform === 'darwin'
      ? \`open "\${url}"\`
      : \`xdg-open "\${url}"\`;
  exec(cmd, () => {});
}

async function detectMime(buf) {
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === '%PDF') return 'application/pdf';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  return null;
}

async function findMatchingPdf(job) {
  const tokens = [
    String(job.lookupNumber || '').toLowerCase().replace(/[^a-z0-9]/g, ''),
    String(job.referenceId || '').toLowerCase().replace(/[^a-z0-9]/g, ''),
  ].filter((t) => t.length >= 4);

  for (const dir of WATCH_DIRS) {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile()) continue;
        const lower = entry.name.toLowerCase();
        if (!/\\.(pdf|png|jpe?g)$/.test(lower)) continue;
        const compact = lower.replace(/[^a-z0-9]/g, '');
        if (!tokens.some((t) => compact.includes(t))) continue;
        const fullPath = path.join(dir, entry.name);
        const stat = await fs.stat(fullPath);
        if (stat.size <= 0 || stat.size > 8 * 1024 * 1024) continue;
        const sig = \`\${job.batchId}:\${fullPath}:\${stat.mtimeMs}\`;
        if (uploadedSignatures.has(sig)) continue;
        const buf = await fs.readFile(fullPath);
        const mimeType = await detectMime(buf);
        if (!mimeType) continue;
        return { fullPath, fileName: entry.name, mimeType, buf, sig };
      }
    } catch {
      // ignore missing watch dir
    }
  }
  return null;
}

async function pollLoop() {
  try {
    await fs.mkdir(WATCH_DIRS[0], { recursive: true }).catch(() => undefined);
    const res = await fetch(\`\${PORTAL_ORIGIN}/api/relay/instant-jobs\`, {
      headers: { 'X-Relay-Token': RELAY_TOKEN },
    });
    if (!res.ok) {
      console.error('[Relay] Poll failed:', res.status);
      return;
    }
    const { jobs = [] } = await res.json();
    for (const job of jobs) {
      const jobKey = \`\${job.batchId}:\${job.actionNeeded}\`;
      if (!openedJobs.has(jobKey)) {
        openedJobs.add(jobKey);
        console.log(\`\\n[NEW JOB] \${job.referenceId} | \${job.serviceId} | No: \${job.lookupNumber} | Paid: \${job.isPaid ? 'YES' : 'NO'}\`);
        if (job.citizenOtp) console.log(\`  -> Citizen Submitted OTP: \${job.citizenOtp}\`);
        console.log(\`  -> Opening portal: \${job.portalUrl}\`);
        console.log(\`  -> Save PDF as "\${job.lookupNumber}.pdf" or "\${job.referenceId}.pdf" inside Downloads or ./ahara-pdfs/\`);
        openBrowserUrl(job.portalUrl);
      }

      const match = await findMatchingPdf(job);
      if (match) {
        const status = job.isPaid ? 'completed' : 'preview_ready';
        const uploadRes = await fetch(\`\${PORTAL_ORIGIN}/api/relay/instant-jobs/\${encodeURIComponent(job.batchId)}\`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Relay-Token': RELAY_TOKEN,
          },
          body: JSON.stringify({
            status,
            fileName: match.fileName,
            mimeType: match.mimeType,
            fileBase64: match.buf.toString('base64'),
            resultText: job.isPaid ? \`Official Print Ready (\${job.lookupNumber})\` : undefined,
            previewSummary: !job.isPaid ? \`Watermarked Preview Ready (\${job.lookupNumber})\` : undefined,
          }),
        });
        if (uploadRes.ok) {
          uploadedSignatures.add(match.sig);
          console.log(\`[UPLOADED -> \${status.toUpperCase()}] \${job.referenceId} (\${match.fileName})\`);
        }
      }
    }
  } catch (err) {
    console.error('[Relay Error]', err?.message || err);
  }
}

console.log('Dhanya Enterprises Shop-PC Relay started ->', PORTAL_ORIGIN);
console.log('Watching folders for RC/Ref PDFs:', WATCH_DIRS.join(', '));
setInterval(pollLoop, 2500);
pollLoop();
`;
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="dhanya-ahara-relay.mjs"');
      res.setHeader('Cache-Control', 'private, no-store');
      res.send(scriptContent);
    } catch {
      res.status(500).json({ error: 'Unable to generate Shop-PC relay script.' });
    }
  });

  // Outbound Poll Endpoint for Owner's Shop-PC Indian Relay
  app.get('/api/relay/instant-jobs', async (req: Request, res: Response) => {
    try {
      const cfg = await readInstantPortalsConfig();
      const provided = String(req.headers['x-relay-token'] || '').trim();
      const expected = cfg.relayToken || '';
      if (
        !provided ||
        !expected ||
        provided.length !== expected.length ||
        !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected))
      ) {
        res.status(401).json({ error: 'Invalid relay token.' });
        return;
      }

      const nowIso = new Date().toISOString();
      await writeInstantPortalsConfig({ ...cfg, lastRelayPollAt: nowIso }).catch(() => undefined);

      await fs.mkdir(UPLOAD_ROOT, { recursive: true });
      const entries = await fs.readdir(UPLOAD_ROOT, { withFileTypes: true });
      const now = Date.now();
      const jobs: Array<{
        batchId: string;
        referenceId: string;
        serviceId: string;
        lookupNumber: string;
        extraInfo?: string;
        applicantName: string;
        phone: string;
        isPaid: boolean;
        actionNeeded: 'fulfill' | 'preview';
        citizenOtp?: string;
        portalUrl: string;
      }> = [];

      for (const entry of entries) {
        if (!entry.isDirectory() || !BATCH_ID_RE.test(entry.name)) continue;
        const metaPath = resolveInsideUploadRoot(entry.name, 'meta.json');
        if (!metaPath) continue;
        try {
          const raw = await fs.readFile(metaPath, 'utf8');
          const meta = JSON.parse(raw) as StoredBatchMeta;
          if (!meta.expiresAt || new Date(meta.expiresAt).getTime() <= now) continue;
          if (!meta.instantDetails || meta.status === 'completed') continue;

          const isPaid = Boolean(meta.payment?.transactionId);
          const hasPreviewFile = Boolean(meta.previewResult?.fileId);
          if (!isPaid && hasPreviewFile && !meta.portalOtp?.citizenOtp) continue;

          const portalUrl =
            meta.instantDetails.serviceKey === 'ration-print'
              ? cfg.rationPortalUrl
              : meta.instantDetails.serviceKey === 'voter-print'
              ? cfg.voterPortalUrl
              : meta.instantDetails.serviceKey === 'aadhaar-pan-find'
              ? cfg.panFindPortalUrl
              : meta.instantDetails.serviceKey === 'birth-cert'
              ? cfg.birthPortalUrl
              : meta.instantDetails.serviceKey === 'cibil-score'
              ? cfg.cibilPortalUrl
              : meta.instantDetails.serviceKey === 'rtc-print'
              ? cfg.rtcPortalUrl
              : meta.instantDetails.serviceKey === 'ec-print'
              ? cfg.ecPortalUrl
              : meta.instantDetails.serviceKey === 'mr-print'
              ? cfg.mrPortalUrl
              : meta.instantDetails.serviceKey === 'abha-card'
              ? cfg.abhaPortalUrl
              : cfg.deathPortalUrl;

          jobs.push({
            batchId: meta.batchId,
            referenceId: meta.referenceId,
            serviceId: meta.instantDetails.serviceKey,
            lookupNumber: meta.instantDetails.lookupNumber,
            ...(meta.instantDetails.extraInfo ? { extraInfo: meta.instantDetails.extraInfo } : {}),
            applicantName: meta.name,
            phone: meta.phone,
            isPaid,
            actionNeeded: isPaid ? 'fulfill' : 'preview',
            ...(meta.portalOtp?.citizenOtp ? { citizenOtp: meta.portalOtp.citizenOtp } : {}),
            portalUrl,
          });
        } catch {
          // skip unreadable
        }
      }

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ jobs, polledAt: nowIso });
    } catch {
      res.status(500).json({ error: 'Unable to load relay jobs.' });
    }
  });

  app.post('/api/relay/instant-jobs/:batchId', async (req: Request, res: Response) => {
    try {
      const cfg = await readInstantPortalsConfig();
      const provided = String(req.headers['x-relay-token'] || '').trim();
      const expected = cfg.relayToken || '';
      if (
        !provided ||
        !expected ||
        provided.length !== expected.length ||
        !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected))
      ) {
        res.status(401).json({ error: 'Invalid relay token.' });
        return;
      }

      const batchId = String(req.params.batchId || '');
      if (!BATCH_ID_RE.test(batchId)) {
        res.status(404).json({ error: 'Job not found.' });
        return;
      }
      const metaPath = resolveInsideUploadRoot(batchId, 'meta.json');
      if (!metaPath) {
        res.status(404).json({ error: 'Job not found.' });
        return;
      }

      const raw = await fs.readFile(metaPath, 'utf8');
      const meta = JSON.parse(raw) as StoredBatchMeta;
      const nowIso = new Date().toISOString();
      const status = typeof req.body?.status === 'string' ? req.body.status.trim() : '';

      let uploadedFile:
        | { originalName: string; mimeType: AllowedMime; buffer: Buffer }
        | undefined;
      if (
        typeof req.body?.fileBase64 === 'string' &&
        req.body.fileBase64.length > 0 &&
        req.body.fileBase64.length <= Math.ceil(MAX_FILE_BYTES * 1.4)
      ) {
        const buf = Buffer.from(req.body.fileBase64, 'base64');
        const declaredMime =
          typeof req.body?.mimeType === 'string' ? req.body.mimeType.toLowerCase() : '';
        const verifiedMime = verifyMagicBytes(buf, declaredMime) || verifyMagicBytes(buf, '');
        if (buf.length > 0 && buf.length <= MAX_FILE_BYTES && verifiedMime) {
          const ext = MIME_TO_EXT[verifiedMime];
          uploadedFile = {
            originalName: sanitizeDisplayFileName(
              typeof req.body?.fileName === 'string' ? req.body.fileName : `${meta.serviceId}${ext}`,
              ext
            ),
            mimeType: verifiedMime,
            buffer: buf,
          };
        }
      }

      if (status === 'otp_required') {
        meta.portalOtp = {
          required: true,
          promptMessage:
            typeof req.body?.promptMessage === 'string' && req.body.promptMessage.trim()
              ? req.body.promptMessage.trim().slice(0, 220)
              : 'Enter the verification OTP received on your mobile & submit.',
          requestedAt: nowIso,
        };
        meta.autoFetchStatus = 'otp_required';
      } else if (status === 'preview_ready') {
        let previewFileId: string | undefined;
        if (uploadedFile) {
          const fileId = crypto.randomBytes(10).toString('base64url');
          const ext = MIME_TO_EXT[uploadedFile.mimeType];
          const storedName = `${fileId}${ext}`;
          const filePath = resolveInsideUploadRoot(batchId, storedName);
          if (filePath) {
            await fs.writeFile(filePath, uploadedFile.buffer);
            previewFileId = fileId;
            meta.files = [
              ...(meta.files || []).filter((f) => !f.isPreviewOnly),
              {
                fileId,
                originalName: uploadedFile.originalName,
                storedName,
                mimeType: uploadedFile.mimeType,
                sizeBytes: uploadedFile.buffer.length,
                slotIndex: 4,
                isPreviewOnly: true,
              },
            ];
          }
        }
        meta.previewResult = {
          ...(typeof req.body?.previewSummary === 'string' && req.body.previewSummary.trim()
            ? { summaryText: req.body.previewSummary.trim().slice(0, 600) }
            : {}),
          ...(previewFileId ? { fileId: previewFileId } : {}),
          generatedAt: nowIso,
        };
        meta.autoFetchStatus = 'relay_queued';
      } else if (status === 'completed') {
        if (!meta.payment?.transactionId) {
          res.status(400).json({ error: 'Cannot complete unpaid job cleanly.' });
          return;
        }
        let deliveredFileId: string | undefined;
        if (uploadedFile) {
          const fileId = crypto.randomBytes(10).toString('base64url');
          const ext = MIME_TO_EXT[uploadedFile.mimeType];
          const storedName = `${fileId}${ext}`;
          const filePath = resolveInsideUploadRoot(batchId, storedName);
          if (filePath) {
            await fs.writeFile(filePath, uploadedFile.buffer);
            deliveredFileId = fileId;
            meta.files = [
              {
                fileId,
                originalName: uploadedFile.originalName,
                storedName,
                mimeType: uploadedFile.mimeType,
                sizeBytes: uploadedFile.buffer.length,
                slotIndex: 0,
                isDeliveredResult: true,
              },
              ...(meta.files || []).filter((f) => !f.isDeliveredResult),
            ];
          }
        }
        meta.deliveredResult = {
          ...(typeof req.body?.resultText === 'string' && req.body.resultText.trim()
            ? { resultText: req.body.resultText.trim().slice(0, 600) }
            : {}),
          ...(deliveredFileId ? { fileId: deliveredFileId } : {}),
          deliveredAt: nowIso,
        };
        meta.status = 'completed';
        meta.autoFetchStatus = 'completed';
        meta.autoFetchMessage = 'Delivered via Indian Shop-PC Relay.';
      } else {
        res.status(400).json({ error: 'Invalid relay job update status.' });
        return;
      }

      await fs.writeFile(metaPath, JSON.stringify(meta, null, 2), 'utf8');
      res.json({ batchId, status: meta.status, autoFetchStatus: meta.autoFetchStatus });
    } catch {
      res.status(500).json({ error: 'Unable to update relay job.' });
    }
  });

  // ---------------- OWNER-ONLY ADMIN PORTAL ROUTES ----------------

  app.get('/api/admin/status', async (_req: Request, res: Response) => {
    const status = await isAdminConfigured();
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(status);
  });

  app.post('/api/admin/setup/send-otp', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAdminAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please wait 15 minutes.' });
      return;
    }

    if (getEnvAdminPasscode().length > 0) {
      res.status(409).json({ error: 'Owner portal is already secured by server configuration.' });
      return;
    }
    const existingClaim = await readClaimedAdminCredential();
    if (existingClaim) {
      res.status(409).json({ error: 'Owner portal is already claimed. Please log in.' });
      return;
    }

    const envOwnerEmail = getEnvOwnerEmail();
    const rawEmail = typeof req.body?.ownerEmail === 'string' ? req.body.ownerEmail.trim().toLowerCase() : '';
    const targetEmail = envOwnerEmail || rawEmail;

    if (!targetEmail || !EMAIL_RE.test(targetEmail)) {
      res.status(400).json({ error: 'Please enter a valid Owner Email address.' });
      return;
    }
    if (envOwnerEmail && targetEmail !== envOwnerEmail) {
      res.status(403).json({ error: 'Only the authorized owner email can verify portal setup.' });
      return;
    }

    try {
      const sent = await createAndSendOtpChallenge({
        purpose: 'owner_setup',
        channel: 'email',
        target: targetEmail,
        emailSubjectLabel: 'Owner Document Portal Setup',
      });
      res.setHeader('Cache-Control', 'private, no-store');
      res.json(sent);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send owner verification OTP.';
      const status =
        err instanceof Error && err.name === 'OtpProviderMissingError'
          ? 503
          : err instanceof Error && (err.name === 'OtpCooldownError' || err.name === 'OtpRateLimitError')
          ? 429
          : 500;
      res.status(status).json({ error: msg });
    }
  });

  app.post('/api/admin/setup', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAdminAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    if (getEnvAdminPasscode().length > 0) {
      res.status(409).json({ error: 'Owner passcode is managed via server configuration.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'Passcode must be between 6 and 128 characters.' });
      return;
    }

    const envOwnerEmail = getEnvOwnerEmail();
    const rawOwnerEmail =
      typeof req.body?.ownerEmail === 'string' ? req.body.ownerEmail.trim().toLowerCase() : '';
    const ownerEmail = envOwnerEmail || (EMAIL_RE.test(rawOwnerEmail) ? rawOwnerEmail : '');

    // When OWNER_EMAIL + SMTP are configured on the server, require Owner Email OTP before first claim
    if (envOwnerEmail && isEmailOtpConfigured()) {
      const setupChallengeId =
        typeof req.body?.setupChallengeId === 'string' ? req.body.setupChallengeId.trim() : '';
      const setupOtpCode =
        typeof req.body?.setupOtpCode === 'string' ? req.body.setupOtpCode.trim() : '';
      if (!setupChallengeId || !setupOtpCode) {
        res.status(400).json({ error: 'Owner Email OTP verification is required to claim setup.' });
        return;
      }
      try {
        const verified = verifyOtpChallengeCode(setupChallengeId, setupOtpCode);
        if (verified.purpose !== 'owner_setup' || verified.target !== envOwnerEmail) {
          res.status(403).json({ error: 'Owner Email OTP does not match authorized owner email.' });
          return;
        }
      } catch (err) {
        res.status(401).json({
          error: err instanceof Error ? err.message : 'Invalid Owner Email OTP.',
        });
        return;
      }
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashSecretScrypt(passcode, salt);
    const cred: StoredAdminCredential = {
      salt,
      hash,
      ownerEmail: ownerEmail || undefined,
      createdAt: new Date().toISOString(),
    };

    try {
      await fs.mkdir(UPLOAD_ROOT, { recursive: true });
      await fs.writeFile(ADMIN_AUTH_FILE, JSON.stringify(cred, null, 2), {
        encoding: 'utf8',
        flag: 'wx',
        mode: 0o600,
      });
      const session = issueAdminToken();
      res.setHeader('Cache-Control', 'private, no-store');
      res.status(201).json(session);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'EEXIST') {
        res.status(409).json({ error: 'Owner portal is already claimed. Please log in.' });
        return;
      }
      res.status(500).json({ error: 'Unable to save owner credentials.' });
    }
  });

  app.post('/api/admin/login', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    const lockRemaining = getAdminLockoutRemainingMs(clientIp);
    if (lockRemaining > 0) {
      const mins = Math.ceil(lockRemaining / 60000);
      res.status(429).json({
        error: `Owner portal access temporarily locked due to repeated failed attempts. Try again in ${mins} minute(s).`,
      });
      return;
    }

    if (!checkAdminAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes.' });
      return;
    }

    const { configured, twoFactorRequired } = await isAdminConfigured();
    if (!configured) {
      res.status(409).json({ error: 'Owner passcode is not set yet. Complete initial setup first.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Please enter the owner passcode.' });
      return;
    }

    const ok = await verifyAdminPasscode(passcode);
    if (!ok) {
      const remaining = recordAdminAuthFailure(clientIp);
      res.status(401).json({
        error:
          remaining > 0
            ? `Access denied. Only the owner can open this portal (${remaining} attempt(s) left).`
            : 'Access locked for 30 minutes due to repeated unauthorized attempts.',
      });
      return;
    }

    clearAdminAuthFailure(clientIp);

    if (twoFactorRequired) {
      const ownerEmail = await getEffectiveOwnerEmail();
      try {
        const sent = await createAndSendOtpChallenge({
          purpose: 'owner_login',
          channel: 'email',
          target: ownerEmail,
          emailSubjectLabel: 'Owner Document Portal 2-Step Security Code',
        });
        const adminPreAuthToken = signPayloadToken({
          type: 'admin_pre_auth',
          ownerEmail,
          exp: Date.now() + OTP_TTL_MS,
        });
        res.setHeader('Cache-Control', 'private, no-store');
        res.json({
          requiresOtp: true,
          adminPreAuthToken,
          challengeId: sent.challengeId,
          maskedOwnerEmail: sent.maskedTarget,
          expiresInSeconds: sent.expiresInSeconds,
        });
        return;
      } catch (err) {
        const status =
          err instanceof Error && (err.name === 'OtpCooldownError' || err.name === 'OtpRateLimitError')
            ? 429
            : 500;
        res.status(status).json({
          error:
            err instanceof Error
              ? err.message
              : 'Could not send Owner 2-Step Verification OTP email.',
        });
        return;
      }
    }

    const session = issueAdminToken();
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(session);
  });

  app.post('/api/admin/login/resend-otp', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAdminAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes.' });
      return;
    }

    const preAuthToken =
      typeof req.body?.adminPreAuthToken === 'string' ? req.body.adminPreAuthToken.trim() : '';
    const decoded = verifySignedPayload(`Bearer ${preAuthToken}`);
    if (!decoded || decoded.type !== 'admin_pre_auth' || typeof decoded.ownerEmail !== 'string') {
      res.status(401).json({ error: 'Owner verification session expired. Please enter passcode again.' });
      return;
    }

    try {
      const sent = await createAndSendOtpChallenge({
        purpose: 'owner_login',
        channel: 'email',
        target: decoded.ownerEmail,
        emailSubjectLabel: 'Owner Document Portal 2-Step Security Code',
      });
      res.setHeader('Cache-Control', 'private, no-store');
      res.json(sent);
    } catch (err) {
      const status =
        err instanceof Error && (err.name === 'OtpCooldownError' || err.name === 'OtpRateLimitError')
          ? 429
          : 500;
      res.status(status).json({
        error: err instanceof Error ? err.message : 'Unable to resend OTP.',
      });
    }
  });

  app.post('/api/admin/login/verify-otp', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAdminAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes.' });
      return;
    }

    const preAuthToken =
      typeof req.body?.adminPreAuthToken === 'string' ? req.body.adminPreAuthToken.trim() : '';
    const challengeId =
      typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const otpCode = typeof req.body?.otpCode === 'string' ? req.body.otpCode.trim() : '';

    const decoded = verifySignedPayload(`Bearer ${preAuthToken}`);
    if (!decoded || decoded.type !== 'admin_pre_auth' || typeof decoded.ownerEmail !== 'string') {
      res.status(401).json({ error: 'Owner verification session expired. Please re-enter passcode.' });
      return;
    }

    try {
      const verified = verifyOtpChallengeCode(challengeId, otpCode);
      if (verified.purpose !== 'owner_login' || verified.target !== decoded.ownerEmail) {
        res.status(403).json({ error: 'OTP does not match owner verification session.' });
        return;
      }
      const session = issueAdminToken();
      res.setHeader('Cache-Control', 'private, no-store');
      res.json(session);
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Invalid Owner OTP.',
      });
    }
  });

  // ---------------- OWNER WEBAUTHN BIOMETRIC AUTH ROUTES ----------------

  app.get('/api/admin/biometric/status', async (req: Request, res: Response) => {
    const rp = resolveWebAuthnRp(req);
    const all = await readAdminBiometrics();
    const matched = rp ? all.filter((item) => item.rpId === rp.rpId) : [];
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      enrolled: matched.length > 0,
      deviceCount: matched.length,
      devices: matched.map((item) => ({
        deviceLabel: item.deviceLabel,
        createdAt: item.createdAt,
        lastUsedAt: item.lastUsedAt,
      })),
    });
  });

  app.post('/api/admin/biometric/register-options', requireAdmin, async (req: Request, res: Response) => {
    const rp = resolveWebAuthnRp(req);
    if (!rp) {
      res.status(400).json({ error: 'Biometric login requires a valid HTTPS or localhost origin.' });
      return;
    }

    cleanupExpiredBiometricChallenges();
    const existing = (await readAdminBiometrics()).filter((item) => item.rpId === rp.rpId);
    const challenge = crypto.randomBytes(32).toString('base64url');
    const challengeId = crypto.randomBytes(16).toString('base64url');
    biometricChallenges.set(challengeId, {
      challenge,
      type: 'register',
      rpId: rp.rpId,
      expectedOrigin: rp.expectedOrigin,
      expiresAt: Date.now() + 2 * 60 * 1000,
    });

    const userHandle = crypto
      .createHash('sha256')
      .update(`dhanya-owner:${rp.rpId}`, 'utf8')
      .digest('base64url');

    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      challengeId,
      options: {
        rp: {
          name: 'Dhanya Enterprises Owner Portal',
          id: rp.rpId,
        },
        user: {
          id: userHandle,
          name: 'owner@dhanyaenterprises.co.in',
          displayName: 'Dhanya Enterprises Owner',
        },
        challenge,
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        timeout: 60000,
        attestation: 'none',
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          residentKey: 'preferred',
          userVerification: 'required',
        },
        excludeCredentials: existing.map((item) => ({
          id: item.credentialId,
          type: 'public-key',
        })),
      },
    });
  });

  app.post('/api/admin/biometric/register-verify', requireAdmin, async (req: Request, res: Response) => {
    const rp = resolveWebAuthnRp(req);
    if (!rp) {
      res.status(400).json({ error: 'Invalid origin for biometric registration.' });
      return;
    }

    cleanupExpiredBiometricChallenges();
    const challengeId =
      typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const credentialId =
      typeof req.body?.credentialId === 'string' ? req.body.credentialId.trim() : '';
    const clientDataJSONB64 =
      typeof req.body?.clientDataJSON === 'string' ? req.body.clientDataJSON.trim() : '';
    const authenticatorDataB64 =
      typeof req.body?.authenticatorData === 'string' ? req.body.authenticatorData.trim() : '';
    const publicKeySpkiB64 =
      typeof req.body?.publicKeySpki === 'string' ? req.body.publicKeySpki.trim() : '';
    const alg = Number(req.body?.alg);
    const rawDeviceLabel =
      typeof req.body?.deviceLabel === 'string'
        ? req.body.deviceLabel.trim().replace(/[\u0000-\u001f]/g, '').slice(0, 60)
        : '';

    const pending = biometricChallenges.get(challengeId);
    biometricChallenges.delete(challengeId);
    if (
      !pending ||
      pending.type !== 'register' ||
      pending.expiresAt <= Date.now() ||
      pending.rpId !== rp.rpId ||
      pending.expectedOrigin !== rp.expectedOrigin
    ) {
      res.status(400).json({ error: 'Biometric registration session expired. Please try again.' });
      return;
    }

    if (
      !credentialId ||
      credentialId.length > 512 ||
      !clientDataJSONB64 ||
      !authenticatorDataB64 ||
      !publicKeySpkiB64 ||
      (alg !== -7 && alg !== -257)
    ) {
      res.status(400).json({ error: 'Invalid biometric registration payload.' });
      return;
    }

    try {
      const clientDataRaw = Buffer.from(clientDataJSONB64, 'base64url').toString('utf8');
      const clientData = JSON.parse(clientDataRaw) as {
        type?: string;
        challenge?: string;
        origin?: string;
      };
      if (
        clientData.type !== 'webauthn.create' ||
        typeof clientData.challenge !== 'string' ||
        !constantTimeCompareStrings(clientData.challenge, pending.challenge) ||
        clientData.origin !== pending.expectedOrigin
      ) {
        res.status(400).json({ error: 'Biometric origin or challenge verification failed.' });
        return;
      }

      const authDataBuf = Buffer.from(authenticatorDataB64, 'base64url');
      const parsedAuthData = verifyWebAuthnAuthData(authDataBuf, pending.rpId);
      if (!parsedAuthData) {
        res.status(400).json({
          error: 'Device verification flag missing. Please confirm Fingerprint or Face ID.',
        });
        return;
      }

      const spkiBuf = Buffer.from(publicKeySpkiB64, 'base64');
      if (spkiBuf.length < 32 || spkiBuf.length > 2048) {
        res.status(400).json({ error: 'Invalid biometric public key size.' });
        return;
      }
      crypto.createPublicKey({ key: spkiBuf, format: 'der', type: 'spki' });

      const all = await readAdminBiometrics();
      const filtered = all.filter((item) => item.credentialId !== credentialId);
      const sameRpCount = filtered.filter((item) => item.rpId === pending.rpId).length;
      if (sameRpCount >= 5) {
        res.status(409).json({
          error: 'Maximum 5 biometric devices allowed. Remove an old device first.',
        });
        return;
      }

      const nextEntry: StoredAdminBiometricCredential = {
        credentialId,
        publicKeySpkiBase64: spkiBuf.toString('base64'),
        alg,
        rpId: pending.rpId,
        deviceLabel: rawDeviceLabel || 'Owner Device',
        counter: parsedAuthData.counter,
        createdAt: new Date().toISOString(),
      };
      filtered.push(nextEntry);
      await writeAdminBiometrics(filtered);

      const matched = filtered.filter((item) => item.rpId === pending.rpId);
      res.setHeader('Cache-Control', 'private, no-store');
      res.status(201).json({
        enrolled: true,
        deviceCount: matched.length,
        devices: matched.map((item) => ({
          deviceLabel: item.deviceLabel,
          createdAt: item.createdAt,
          lastUsedAt: item.lastUsedAt,
        })),
      });
    } catch {
      res.status(400).json({ error: 'Could not verify biometric public key.' });
    }
  });

  app.delete('/api/admin/biometric', requireAdmin, async (req: Request, res: Response) => {
    const rp = resolveWebAuthnRp(req);
    const all = await readAdminBiometrics();
    const remaining = rp ? all.filter((item) => item.rpId !== rp.rpId) : [];
    await writeAdminBiometrics(remaining);
    res.setHeader('Cache-Control', 'private, no-store');
    res.json({ enrolled: false, deviceCount: 0, devices: [] });
  });

  app.post('/api/admin/biometric/login-options', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    const lockRemaining = getAdminLockoutRemainingMs(clientIp);
    if (lockRemaining > 0) {
      const mins = Math.ceil(lockRemaining / 60000);
      res.status(429).json({
        error: `Owner portal access temporarily locked. Try again in ${mins} minute(s).`,
      });
      return;
    }
    if (!checkAdminAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes.' });
      return;
    }

    const { configured } = await isAdminConfigured();
    if (!configured) {
      res.status(409).json({ error: 'Set owner passcode first before using biometric unlock.' });
      return;
    }

    const rp = resolveWebAuthnRp(req);
    if (!rp) {
      res.status(400).json({ error: 'Biometric login requires a valid HTTPS or localhost origin.' });
      return;
    }

    const creds = (await readAdminBiometrics()).filter((item) => item.rpId === rp.rpId);
    if (creds.length === 0) {
      res.status(404).json({
        error: 'No biometric device registered yet. Unlock once with passcode to enable Fingerprint / Face ID.',
      });
      return;
    }

    cleanupExpiredBiometricChallenges();
    const challenge = crypto.randomBytes(32).toString('base64url');
    const challengeId = crypto.randomBytes(16).toString('base64url');
    biometricChallenges.set(challengeId, {
      challenge,
      type: 'login',
      rpId: rp.rpId,
      expectedOrigin: rp.expectedOrigin,
      expiresAt: Date.now() + 2 * 60 * 1000,
    });

    res.setHeader('Cache-Control', 'private, no-store');
    res.json({
      challengeId,
      options: {
        challenge,
        rpId: rp.rpId,
        timeout: 60000,
        userVerification: 'required',
        allowCredentials: creds.map((item) => ({
          id: item.credentialId,
          type: 'public-key',
          transports: ['internal', 'hybrid'],
        })),
      },
    });
  });

  app.post('/api/admin/biometric/login-verify', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    const lockRemaining = getAdminLockoutRemainingMs(clientIp);
    if (lockRemaining > 0) {
      const mins = Math.ceil(lockRemaining / 60000);
      res.status(429).json({
        error: `Owner portal access temporarily locked. Try again in ${mins} minute(s).`,
      });
      return;
    }
    if (!checkAdminAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes.' });
      return;
    }

    const rp = resolveWebAuthnRp(req);
    if (!rp) {
      res.status(400).json({ error: 'Invalid origin for biometric verification.' });
      return;
    }

    cleanupExpiredBiometricChallenges();
    const challengeId =
      typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const credentialId =
      typeof req.body?.credentialId === 'string' ? req.body.credentialId.trim() : '';
    const clientDataJSONB64 =
      typeof req.body?.clientDataJSON === 'string' ? req.body.clientDataJSON.trim() : '';
    const authenticatorDataB64 =
      typeof req.body?.authenticatorData === 'string' ? req.body.authenticatorData.trim() : '';
    const signatureB64 =
      typeof req.body?.signature === 'string' ? req.body.signature.trim() : '';

    const pending = biometricChallenges.get(challengeId);
    biometricChallenges.delete(challengeId);
    if (
      !pending ||
      pending.type !== 'login' ||
      pending.expiresAt <= Date.now() ||
      pending.rpId !== rp.rpId ||
      pending.expectedOrigin !== rp.expectedOrigin
    ) {
      res.status(401).json({ error: 'Biometric challenge expired. Please try again.' });
      return;
    }

    const all = await readAdminBiometrics();
    const credIndex = all.findIndex(
      (item) => item.credentialId === credentialId && item.rpId === pending.rpId
    );
    if (credIndex < 0) {
      recordAdminAuthFailure(clientIp);
      res.status(401).json({ error: 'Unrecognized biometric credential for this portal.' });
      return;
    }
    const storedCred = all[credIndex];

    try {
      const clientDataBuf = Buffer.from(clientDataJSONB64, 'base64url');
      const clientData = JSON.parse(clientDataBuf.toString('utf8')) as {
        type?: string;
        challenge?: string;
        origin?: string;
      };
      if (
        clientData.type !== 'webauthn.get' ||
        typeof clientData.challenge !== 'string' ||
        !constantTimeCompareStrings(clientData.challenge, pending.challenge) ||
        clientData.origin !== pending.expectedOrigin
      ) {
        recordAdminAuthFailure(clientIp);
        res.status(401).json({ error: 'Biometric origin or challenge mismatch.' });
        return;
      }

      const authDataBuf = Buffer.from(authenticatorDataB64, 'base64url');
      const parsedAuthData = verifyWebAuthnAuthData(authDataBuf, pending.rpId);
      if (!parsedAuthData) {
        recordAdminAuthFailure(clientIp);
        res.status(401).json({ error: 'Biometric user verification check failed.' });
        return;
      }

      if (
        storedCred.counter > 0 &&
        parsedAuthData.counter > 0 &&
        parsedAuthData.counter <= storedCred.counter
      ) {
        recordAdminAuthFailure(clientIp);
        res.status(401).json({
          error: 'Biometric counter anomaly detected. Please log in with owner passcode.',
        });
        return;
      }

      const sigBuf = Buffer.from(signatureB64, 'base64url');
      const clientDataHash = crypto.createHash('sha256').update(clientDataBuf).digest();
      const signedData = Buffer.concat([authDataBuf, clientDataHash]);
      const publicKeyObj = crypto.createPublicKey({
        key: Buffer.from(storedCred.publicKeySpkiBase64, 'base64'),
        format: 'der',
        type: 'spki',
      });

      const sigValid = crypto.verify('sha256', signedData, publicKeyObj, sigBuf);
      if (!sigValid) {
        const remaining = recordAdminAuthFailure(clientIp);
        res.status(401).json({
          error:
            remaining > 0
              ? `Biometric signature verification failed (${remaining} attempt(s) left).`
              : 'Access locked for 30 minutes due to repeated failed attempts.',
        });
        return;
      }

      clearAdminAuthFailure(clientIp);
      all[credIndex] = {
        ...storedCred,
        counter: Math.max(storedCred.counter, parsedAuthData.counter),
        lastUsedAt: new Date().toISOString(),
      };
      await writeAdminBiometrics(all);

      const session = issueAdminToken();
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ ...session, method: 'biometric' });
    } catch {
      recordAdminAuthFailure(clientIp);
      res.status(401).json({ error: 'Biometric authentication failed.' });
    }
  });

  app.get('/api/admin/batches', requireAdmin, async (_req: Request, res: Response) => {
    try {
      await fs.mkdir(UPLOAD_ROOT, { recursive: true });
      const entries = await fs.readdir(UPLOAD_ROOT, { withFileTypes: true });
      const now = Date.now();
      const batches: Array<{
        batchId: string;
        referenceId: string;
        clientUserId?: string;
        name: string;
        phone: string;
        email?: string;
        serviceId: string;
        serviceLabel: string;
        village: string;
        notes: string;
        panDetails?: PanApplicationDetails;
        instantDetails?: InstantServiceDetails;
        portalOtp?: InstantPortalOtpState;
        autoFetchStatus?: AutoFetchStatus;
        autoFetchMessage?: string;
        previewResult?: PreviewResultInfo;
        deliveredResult?: DeliveredResultInfo;
        payment?: PaymentSubmissionInfo;
        status: BatchStatus;
        createdAt: string;
        expiresAt: string;
        files: Array<{
          fileId: string;
          originalName: string;
          mimeType: AllowedMime;
          sizeBytes: number;
          slotIndex: number;
          isDeliveredResult?: boolean;
          isPreviewOnly?: boolean;
        }>;
      }> = [];

      for (const entry of entries) {
        if (!entry.isDirectory() || !BATCH_ID_RE.test(entry.name)) continue;
        const metaPath = resolveInsideUploadRoot(entry.name, 'meta.json');
        if (!metaPath) continue;

        try {
          const raw = await fs.readFile(metaPath, 'utf8');
          const meta = JSON.parse(raw) as StoredBatchMeta;
          if (!meta.expiresAt || new Date(meta.expiresAt).getTime() <= now) {
            continue;
          }
          batches.push({
            batchId: meta.batchId,
            referenceId: meta.referenceId,
            clientUserId: meta.clientUserId,
            name: meta.name,
            phone: meta.phone,
            email: meta.email,
            serviceId: meta.serviceId,
            serviceLabel: meta.serviceLabel,
            village: meta.village,
            notes: meta.notes,
            ...(meta.panDetails ? { panDetails: meta.panDetails } : {}),
            ...(meta.instantDetails ? { instantDetails: meta.instantDetails } : {}),
            ...(meta.portalOtp ? { portalOtp: meta.portalOtp } : {}),
            ...(meta.autoFetchStatus ? { autoFetchStatus: meta.autoFetchStatus } : {}),
            ...(meta.autoFetchMessage ? { autoFetchMessage: meta.autoFetchMessage } : {}),
            ...(meta.previewResult ? { previewResult: meta.previewResult } : {}),
            ...(meta.deliveredResult ? { deliveredResult: meta.deliveredResult } : {}),
            ...(meta.payment ? { payment: meta.payment } : {}),
            status: meta.status === 'completed' ? 'completed' : 'pending',
            createdAt: meta.createdAt,
            expiresAt: meta.expiresAt,
            files: (meta.files || []).map((f, idx) => ({
              fileId: f.fileId,
              originalName: f.originalName,
              mimeType: f.mimeType,
              sizeBytes: f.sizeBytes,
              slotIndex: typeof f.slotIndex === 'number' ? f.slotIndex : idx,
              ...(f.isDeliveredResult ? { isDeliveredResult: true } : {}),
              ...(f.isPreviewOnly ? { isPreviewOnly: true } : {}),
            })),
          });
        } catch {
          // skip unreadable batch
        }
      }

      batches.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ batches });
    } catch {
      res.status(500).json({ error: 'Failed to load submitted documents.' });
    }
  });

  app.get('/api/admin/clients', requireAdmin, async (_req: Request, res: Response) => {
    try {
      const clients = await readClientsStore();
      const safeClients = clients
        .map((c) => ({
          clientId: c.clientId,
          userId: c.userId,
          name: c.name,
          phone: c.phone,
          email: c.email,
          createdAt: c.createdAt,
        }))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({ clients: safeClients });
    } catch {
      res.status(500).json({ error: 'Failed to load registered clients.' });
    }
  });

  app.patch(
    '/api/admin/batches/:batchId',
    requireAdmin,
    async (req: Request, res: Response) => {
      const batchId = String(req.params.batchId || '');
      if (!BATCH_ID_RE.test(batchId)) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }

      const nextStatus = req.body?.status;
      if (nextStatus !== 'pending' && nextStatus !== 'completed') {
        res.status(400).json({ error: 'Invalid status value.' });
        return;
      }

      const metaPath = resolveInsideUploadRoot(batchId, 'meta.json');
      if (!metaPath) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }

      try {
        const raw = await fs.readFile(metaPath, 'utf8');
        const meta = JSON.parse(raw) as StoredBatchMeta;
        meta.status = nextStatus;
        await fs.writeFile(metaPath, JSON.stringify(meta, null, 2), 'utf8');
        res.json({ batchId, status: nextStatus });
      } catch {
        res.status(404).json({ error: 'Submission not found.' });
      }
    }
  );

  // Owner 1-Click Deliver Print PDF / Found PAN Result to Citizen Portal
  app.post(
    '/api/admin/batches/:batchId/deliver',
    requireAdmin,
    async (req: Request, res: Response) => {
      const batchId = String(req.params.batchId || '');
      if (!BATCH_ID_RE.test(batchId)) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }

      const metaPath = resolveInsideUploadRoot(batchId, 'meta.json');
      const batchDir = resolveInsideUploadRoot(batchId);
      if (!metaPath || !batchDir) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }

      const resultText =
        typeof req.body?.resultText === 'string'
          ? req.body.resultText.trim().slice(0, 600)
          : '';
      const rawFile = req.body?.file as UploadFilePayload | undefined;
      const hasFile =
        rawFile &&
        typeof rawFile === 'object' &&
        typeof rawFile.dataBase64 === 'string' &&
        rawFile.dataBase64.length > 0;

      if (!resultText && !hasFile) {
        res.status(400).json({
          error: 'Please attach a Print PDF/Image or enter a result (e.g. found PAN number).',
        });
        return;
      }

      try {
        const raw = await fs.readFile(metaPath, 'utf8');
        const meta = JSON.parse(raw) as StoredBatchMeta;

        let deliveredFileMeta: StoredFileMeta | undefined;
        if (hasFile && rawFile) {
          const rawB64 = String(rawFile.dataBase64 || '');
          if (rawB64.length > Math.ceil(MAX_FILE_BYTES * 1.4)) {
            res.status(400).json({ error: 'Ready print file must be 8 MB or smaller.' });
            return;
          }
          const buf = Buffer.from(rawB64, 'base64');
          if (buf.length === 0 || buf.length > MAX_FILE_BYTES) {
            res.status(400).json({ error: 'Ready print file must be non-empty and under 8 MB.' });
            return;
          }
          const declaredType =
            typeof rawFile.type === 'string' ? rawFile.type.toLowerCase() : '';
          const verifiedMime = verifyMagicBytes(buf, declaredType) || verifyMagicBytes(buf, '');
          if (!verifiedMime) {
            res.status(400).json({
              error: 'Ready print file must be a genuine PDF, JPG, PNG, or WEBP file.',
            });
            return;
          }

          const fileId = crypto.randomBytes(10).toString('base64url');
          const ext = MIME_TO_EXT[verifiedMime];
          const storedName = `${fileId}${ext}`;
          const filePath = resolveInsideUploadRoot(batchId, storedName);
          if (!filePath) {
            res.status(500).json({ error: 'Unable to store delivered print file.' });
            return;
          }
          await fs.writeFile(filePath, buf);
          const origName = sanitizeDisplayFileName(
            typeof rawFile.name === 'string' ? rawFile.name : `print-ready${ext}`,
            ext
          );
          deliveredFileMeta = {
            fileId,
            originalName: origName,
            storedName,
            mimeType: verifiedMime,
            sizeBytes: buf.length,
            slotIndex: 0,
            isDeliveredResult: true,
          };
          meta.files = [
            deliveredFileMeta,
            ...(meta.files || []).filter((f) => !f.isDeliveredResult),
          ];
        }

        const deliveredAt = new Date().toISOString();
        const nextDeliveredResult: DeliveredResultInfo = {
          ...(resultText
            ? { resultText }
            : meta.deliveredResult?.resultText
            ? { resultText: meta.deliveredResult.resultText }
            : {}),
          ...(deliveredFileMeta
            ? { fileId: deliveredFileMeta.fileId }
            : meta.deliveredResult?.fileId
            ? { fileId: meta.deliveredResult.fileId }
            : {}),
          deliveredAt,
        };

        meta.deliveredResult = nextDeliveredResult;
        meta.status = 'completed';
        await fs.writeFile(metaPath, JSON.stringify(meta, null, 2), 'utf8');

        if (meta.serviceId === 'cibil-score' && meta.email && EMAIL_RE.test(meta.email)) {
          const safeName = escapeHtmlServer(meta.name || 'Customer');
          const safeRef = escapeHtmlServer(meta.referenceId);
          void sendClientPortalEmail({
            toEmail: meta.email,
            subject: `Your Official Credit Score PDF is Ready (${meta.referenceId}) - Dhanya Enterprises`,
            textBody: `Dear ${meta.name || 'Customer'},\n\nYour Official Credit Score PDF report for Reference ID ${meta.referenceId} is now READY to download.\n\nPlease sign in to your Citizen Portal account on Dhanya Enterprises to print or save your PDF.\n\n- Dhanya Enterprises e-Seva, Gundlupet`,
            htmlBody: `<div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;"><div style="background:#0A1E3D;color:#fff;padding:18px 22px;"><div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#fde68a;font-weight:bold;">Dhanya Enterprises e-Seva</div><div style="font-size:18px;font-weight:bold;margin-top:4px;">Your Credit Score PDF is Ready!</div></div><div style="padding:20px;color:#0f172a;font-size:14px;line-height:1.5;"><p>Dear <strong>${safeName}</strong>,</p><p>Your official Credit Score report for Reference ID <strong>${safeRef}</strong> is now unlocked and ready to print/download inside your Citizen Portal account.</p><p style="margin-top:16px;font-size:12px;color:#475569;">Dhanya Enterprises · Gundlupet</p></div></div>`,
          }).catch(() => undefined);
        }

        res.setHeader('Cache-Control', 'private, no-store');
        res.json({
          batchId,
          status: meta.status,
          deliveredResult: meta.deliveredResult,
          files: meta.files.map((f, idx) => ({
            fileId: f.fileId,
            originalName: f.originalName,
            mimeType: f.mimeType,
            sizeBytes: f.sizeBytes,
            slotIndex: typeof f.slotIndex === 'number' ? f.slotIndex : idx,
            ...(f.isDeliveredResult ? { isDeliveredResult: true } : {}),
            ...(f.isPreviewOnly ? { isPreviewOnly: true } : {}),
          })),
        });
      } catch {
        res.status(404).json({ error: 'Submission not found.' });
      }
    }
  );

  // Owner triggers Portal OTP prompt on Citizen screen (e.g., Ration e-KYC / Voter e-EPIC OTP)
  app.post(
    '/api/admin/batches/:batchId/request-otp',
    requireAdmin,
    async (req: Request, res: Response) => {
      const batchId = String(req.params.batchId || '');
      if (!BATCH_ID_RE.test(batchId)) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }
      const metaPath = resolveInsideUploadRoot(batchId, 'meta.json');
      if (!metaPath) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }
      const promptMessage =
        typeof req.body?.promptMessage === 'string' && req.body.promptMessage.trim()
          ? req.body.promptMessage.trim().slice(0, 220)
          : 'Enter the verification OTP sent to your registered mobile number & submit.';

      try {
        const raw = await fs.readFile(metaPath, 'utf8');
        const meta = JSON.parse(raw) as StoredBatchMeta;
        meta.portalOtp = {
          required: true,
          promptMessage,
          requestedAt: new Date().toISOString(),
        };
        await fs.writeFile(metaPath, JSON.stringify(meta, null, 2), 'utf8');
        res.setHeader('Cache-Control', 'private, no-store');
        res.json({ batchId, portalOtp: meta.portalOtp });
      } catch {
        res.status(404).json({ error: 'Submission not found.' });
      }
    }
  );

  // Owner uploads a Watermarked Preview image/PDF BEFORE citizen pays (locked from raw download)
  app.post(
    '/api/admin/batches/:batchId/deliver-preview',
    requireAdmin,
    async (req: Request, res: Response) => {
      const batchId = String(req.params.batchId || '');
      if (!BATCH_ID_RE.test(batchId)) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }
      const metaPath = resolveInsideUploadRoot(batchId, 'meta.json');
      const batchDir = resolveInsideUploadRoot(batchId);
      if (!metaPath || !batchDir) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }

      const summaryText =
        typeof req.body?.summaryText === 'string' ? req.body.summaryText.trim().slice(0, 600) : '';
      const rawFile = req.body?.file as UploadFilePayload | undefined;
      const hasFile =
        rawFile &&
        typeof rawFile === 'object' &&
        typeof rawFile.dataBase64 === 'string' &&
        rawFile.dataBase64.length > 0;

      if (!summaryText && !hasFile) {
        res.status(400).json({ error: 'Attach a preview image/PDF or enter preview summary details.' });
        return;
      }

      try {
        const raw = await fs.readFile(metaPath, 'utf8');
        const meta = JSON.parse(raw) as StoredBatchMeta;
        let previewFileMeta: StoredFileMeta | undefined;

        if (hasFile && rawFile) {
          const rawB64 = String(rawFile.dataBase64 || '');
          if (rawB64.length > Math.ceil(MAX_FILE_BYTES * 1.4)) {
            res.status(400).json({ error: 'Preview file must be 8 MB or smaller.' });
            return;
          }
          const buf = Buffer.from(rawB64, 'base64');
          const declaredType = typeof rawFile.type === 'string' ? rawFile.type.toLowerCase() : '';
          const verifiedMime = verifyMagicBytes(buf, declaredType) || verifyMagicBytes(buf, '');
          if (!buf.length || buf.length > MAX_FILE_BYTES || !verifiedMime) {
            res.status(400).json({ error: 'Preview file must be PDF, JPG, PNG, or WEBP.' });
            return;
          }
          const fileId = crypto.randomBytes(10).toString('base64url');
          const ext = MIME_TO_EXT[verifiedMime];
          const storedName = `${fileId}${ext}`;
          const filePath = resolveInsideUploadRoot(batchId, storedName);
          if (!filePath) {
            res.status(500).json({ error: 'Unable to save preview file.' });
            return;
          }
          await fs.writeFile(filePath, buf);
          previewFileMeta = {
            fileId,
            originalName: sanitizeDisplayFileName(
              typeof rawFile.name === 'string' ? rawFile.name : `preview${ext}`,
              ext
            ),
            storedName,
            mimeType: verifiedMime,
            sizeBytes: buf.length,
            slotIndex: 4,
            isPreviewOnly: true,
          };
          meta.files = [
            ...(meta.files || []).filter((f) => !f.isPreviewOnly),
            previewFileMeta,
          ];
        }

        meta.previewResult = {
          ...(summaryText ? { summaryText } : meta.previewResult?.summaryText ? { summaryText: meta.previewResult.summaryText } : {}),
          ...(previewFileMeta ? { fileId: previewFileMeta.fileId } : meta.previewResult?.fileId ? { fileId: meta.previewResult.fileId } : {}),
          generatedAt: new Date().toISOString(),
        };
        await fs.writeFile(metaPath, JSON.stringify(meta, null, 2), 'utf8');

        res.setHeader('Cache-Control', 'private, no-store');
        res.json({
          batchId,
          previewResult: meta.previewResult,
          files: meta.files.map((f, idx) => ({
            fileId: f.fileId,
            originalName: f.originalName,
            mimeType: f.mimeType,
            sizeBytes: f.sizeBytes,
            slotIndex: typeof f.slotIndex === 'number' ? f.slotIndex : idx,
            ...(f.isDeliveredResult ? { isDeliveredResult: true } : {}),
            ...(f.isPreviewOnly ? { isPreviewOnly: true } : {}),
          })),
        });
      } catch {
        res.status(404).json({ error: 'Submission not found.' });
      }
    }
  );

  app.delete(
    '/api/admin/batches/:batchId',
    requireAdmin,
    async (req: Request, res: Response) => {
      const batchId = String(req.params.batchId || '');
      if (!BATCH_ID_RE.test(batchId)) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }
      const batchDir = resolveInsideUploadRoot(batchId);
      if (!batchDir) {
        res.status(404).json({ error: 'Submission not found.' });
        return;
      }
      try {
        await fs.rm(batchDir, { recursive: true, force: true });
        res.json({ deleted: true, batchId });
      } catch {
        res.status(500).json({ error: 'Failed to delete submission.' });
      }
    }
  );

  app.get(
    '/api/admin/batches/:batchId/file/:fileId',
    requireAdmin,
    async (req: Request, res: Response) => {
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

        res.setHeader('Content-Type', fileMeta.mimeType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader(
          'Content-Disposition',
          `${req.query.inline === '1' ? 'inline' : 'attachment'}; filename="${safeName}"`
        );
        res.sendFile(filePath);
      } catch {
        res.status(404).send('File not found');
      }
    }
  );

  // ---------------- CITIZEN OTP, REGISTRATION & LOGIN ROUTES ----------------

  app.post('/api/client/otp/send', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkClientAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many verification attempts. Please wait a few minutes.' });
      return;
    }

    const channel = req.body?.channel === 'mobile' || req.body?.channel === 'email' ? req.body.channel : null;
    if (!channel) {
      res.status(400).json({ error: 'Channel must be mobile or email.' });
      return;
    }

    const target =
      channel === 'mobile'
        ? normalizeTenDigitPhone(req.body?.target)
        : typeof req.body?.target === 'string'
        ? req.body.target.trim().toLowerCase()
        : '';

    if (channel === 'mobile' && target.length !== 10) {
      res.status(400).json({ error: 'Please enter a valid 10-digit mobile number first.' });
      return;
    }
    if (channel === 'email' && !EMAIL_RE.test(target)) {
      res.status(400).json({ error: 'Please enter a valid email address first.' });
      return;
    }

    try {
      const existing = await readClientsStore();
      if (channel === 'mobile' && existing.some((c) => c.phone === target)) {
        res.status(409).json({ error: 'This mobile number is already registered. Please sign in instead.' });
        return;
      }
      if (channel === 'email' && existing.some((c) => c.email === target)) {
        res.status(409).json({ error: 'This email address is already registered. Please sign in instead.' });
        return;
      }

      if (channel === 'mobile') {
        const smsActive = await isSmsOtpEffectivelyActive();
        if (!smsActive && isEmailOtpConfigured()) {
          res.setHeader('Cache-Control', 'private, no-store');
          res.json({
            skippedSmsDueToBalance: true,
            smsActive: false,
            message: 'SMS balance is exhausted. Automatically switched to Email OTP verification.',
          });
          return;
        }
      }

      const sent = await createAndSendOtpChallenge({
        purpose: 'client_register',
        channel,
        target,
        emailSubjectLabel: 'Citizen Account Registration OTP',
      });
      res.setHeader('Cache-Control', 'private, no-store');
      res.json(sent);
    } catch (err) {
      if (
        channel === 'mobile' &&
        err instanceof Error &&
        err.name === 'SmsBalanceExhaustedError' &&
        isEmailOtpConfigured()
      ) {
        res.setHeader('Cache-Control', 'private, no-store');
        res.json({
          skippedSmsDueToBalance: true,
          smsActive: false,
          message: 'SMS balance is exhausted. Automatically switched to Email OTP verification.',
        });
        return;
      }
      const status =
        err instanceof Error && err.name === 'OtpProviderMissingError'
          ? 503
          : err instanceof Error && (err.name === 'OtpCooldownError' || err.name === 'OtpRateLimitError')
          ? 429
          : 500;
      res.status(status).json({
        error: err instanceof Error ? err.message : 'Unable to send verification OTP.',
      });
    }
  });

  app.post('/api/client/otp/verify', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkClientAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many OTP attempts. Please try again shortly.' });
      return;
    }

    const challengeId =
      typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

    if (!challengeId || !code) {
      res.status(400).json({ error: 'Challenge ID and 6-digit OTP code are required.' });
      return;
    }

    try {
      const verifiedChallenge = verifyOtpChallengeCode(challengeId, code);
      if (
        verifiedChallenge.purpose !== 'client_register' &&
        verifiedChallenge.purpose !== 'client_login'
      ) {
        res.status(403).json({ error: 'Invalid OTP challenge purpose.' });
        return;
      }

      const verificationToken = issueOtpProofToken(verifiedChallenge);
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        verified: true,
        channel: verifiedChallenge.channel,
        target: verifiedChallenge.target,
        verificationToken,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid or expired OTP.',
      });
    }
  });

  app.post('/api/client/register', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkClientAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many registration attempts. Please try again shortly.' });
      return;
    }

    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
    const cleanPhone = normalizeTenDigitPhone(req.body?.phone);
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 120) : '';
    const cleanEmail = rawEmail.toLowerCase();
    const rawUserId =
      typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    const cleanUserIdNorm = rawUserId.toLowerCase();
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';
    const mobileVerificationToken =
      typeof req.body?.mobileVerificationToken === 'string'
        ? req.body.mobileVerificationToken.trim()
        : '';
    const emailVerificationToken =
      typeof req.body?.emailVerificationToken === 'string'
        ? req.body.emailVerificationToken.trim()
        : '';

    if (!rawName || rawName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (cleanPhone.length !== 10) {
      res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!USER_ID_RE.test(rawUserId)) {
      res.status(400).json({
        error: 'User ID must be 4–32 characters (letters, numbers, ., _, or - only).',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const smsActive = await isSmsOtpEffectivelyActive();
    let hasVerifiedMobile = false;

    if (mobileVerificationToken) {
      hasVerifiedMobile = verifyAndConsumeOtpProofToken(mobileVerificationToken, {
        purpose: 'client_register',
        channel: 'mobile',
        target: cleanPhone,
      });
      if (!hasVerifiedMobile) {
        res.status(403).json({
          error: 'Mobile OTP verification expired or is invalid. Please verify again.',
        });
        return;
      }
    } else if (smsActive || !isEmailOtpConfigured()) {
      res.status(403).json({
        error: 'Please verify your 10-digit Mobile Number OTP before creating your account.',
      });
      return;
    }

    if (
      !emailVerificationToken ||
      !verifyAndConsumeOtpProofToken(emailVerificationToken, {
        purpose: 'client_register',
        channel: 'email',
        target: cleanEmail,
      })
    ) {
      res.status(403).json({
        error: 'Please verify your Email OTP before creating your account.',
      });
      return;
    }

    try {
      const existing = await readClientsStore();
      if (existing.some((c) => c.userIdNormalized === cleanUserIdNorm)) {
        res.status(409).json({ error: 'This User ID is already registered. Please choose another or login.' });
        return;
      }
      if (existing.some((c) => c.phone === cleanPhone)) {
        res.status(409).json({ error: 'This mobile number is already registered. Please login with your User ID.' });
        return;
      }
      if (existing.some((c) => c.email === cleanEmail)) {
        res.status(409).json({ error: 'This email address is already registered. Please login.' });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = hashSecretScrypt(password, salt);
      const clientAccount: StoredClientAccount = {
        clientId: crypto.randomBytes(12).toString('base64url'),
        userId: rawUserId,
        userIdNormalized: cleanUserIdNorm,
        name: rawName,
        phone: cleanPhone,
        email: cleanEmail,
        mobileVerified: hasVerifiedMobile,
        emailVerified: true,
        salt,
        passwordHash,
        createdAt: new Date().toISOString(),
      };

      existing.push(clientAccount);
      await writeClientsStore(existing);

      const session = issueClientToken(clientAccount);
      res.setHeader('Cache-Control', 'private, no-store');
      res.status(201).json({
        token: session.token,
        expiresAt: session.expiresAt,
        client: {
          clientId: clientAccount.clientId,
          userId: clientAccount.userId,
          name: clientAccount.name,
          phone: clientAccount.phone,
          email: clientAccount.email,
          createdAt: clientAccount.createdAt,
        },
      });
    } catch {
      res.status(500).json({ error: 'Could not complete registration. Please try again.' });
    }
  });

  app.post('/api/client/login/initiate', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkClientAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes.' });
      return;
    }

    const rawUserId =
      typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawUserId || !password) {
      res.status(400).json({ error: 'User ID and Password are required.' });
      return;
    }

    try {
      const clients = await readClientsStore();
      if (clients.length === 0) {
        res.status(401).json({
          error:
            'No local password accounts exist on this server yet. If you registered with Google, click the Google Sign-In button above; otherwise please Register.',
        });
        return;
      }

      const normalized = rawUserId.toLowerCase();
      const phoneCandidate = normalizeTenDigitPhone(rawUserId);
      const matched = clients.find(
        (c) =>
          c.userIdNormalized === normalized ||
          c.email === normalized ||
          (phoneCandidate.length === 10 && c.phone === phoneCandidate)
      );
      if (!matched || !verifySecretScrypt(password, matched.salt, matched.passwordHash)) {
        res.status(401).json({ error: 'Invalid User ID / Mobile / Email or Password.' });
        return;
      }

      if (!isEmailOtpConfigured()) {
        res.status(503).json({
          error:
            'Email OTP service must be configured on the server to complete citizen login.',
        });
        return;
      }

      let mobileOtp: { challengeId: string; maskedTarget: string; expiresInSeconds: number } | null =
        null;
      let smsAutoDisabled = false;

      if (await isSmsOtpEffectivelyActive()) {
        try {
          mobileOtp = await createAndSendOtpChallenge({
            purpose: 'client_login',
            channel: 'mobile',
            target: matched.phone,
            userIdNormalized: matched.userIdNormalized,
          });
        } catch (smsErr) {
          if (smsErr instanceof Error && smsErr.name === 'SmsBalanceExhaustedError') {
            smsAutoDisabled = true;
          } else {
            throw smsErr;
          }
        }
      }

      const emailOtp = await createAndSendOtpChallenge({
        purpose: 'client_login',
        channel: 'email',
        target: matched.email,
        userIdNormalized: matched.userIdNormalized,
        emailSubjectLabel: 'Citizen Portal Sign-In OTP',
      });

      const smsRequired = Boolean(mobileOtp);

      const loginPreAuthToken = signPayloadToken({
        type: 'client_login_pre_auth',
        clientId: matched.clientId,
        userIdNormalized: matched.userIdNormalized,
        phone: matched.phone,
        email: matched.email,
        smsRequired,
        exp: Date.now() + OTP_TTL_MS,
      });

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        requiresOtp: true,
        smsRequired,
        smsAutoDisabled,
        loginPreAuthToken,
        mobileChallengeId: mobileOtp ? mobileOtp.challengeId : null,
        emailChallengeId: emailOtp.challengeId,
        maskedPhone: mobileOtp ? mobileOtp.maskedTarget : null,
        maskedEmail: emailOtp.maskedTarget,
        expiresInSeconds: emailOtp.expiresInSeconds,
      });
    } catch (err) {
      const status =
        err instanceof Error && err.name === 'OtpProviderMissingError'
          ? 503
          : err instanceof Error && (err.name === 'OtpCooldownError' || err.name === 'OtpRateLimitError')
          ? 429
          : 500;
      res.status(status).json({
        error: err instanceof Error ? err.message : 'Unable to initiate OTP login. Please try again.',
      });
    }
  });

  app.post('/api/client/login/resend-otp', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkClientAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }

    const preAuthToken =
      typeof req.body?.loginPreAuthToken === 'string' ? req.body.loginPreAuthToken.trim() : '';
    const channel = req.body?.channel === 'mobile' || req.body?.channel === 'email' ? req.body.channel : null;
    const decoded = verifySignedPayload(`Bearer ${preAuthToken}`);
    if (
      !decoded ||
      decoded.type !== 'client_login_pre_auth' ||
      !channel ||
      typeof decoded.phone !== 'string' ||
      typeof decoded.email !== 'string' ||
      typeof decoded.userIdNormalized !== 'string'
    ) {
      res.status(401).json({ error: 'Login verification session expired. Please sign in again.' });
      return;
    }

    if (channel === 'mobile' && !decoded.smsRequired) {
      res.status(400).json({ error: 'Mobile OTP is disabled for this session. Please verify using Email OTP.' });
      return;
    }

    try {
      const target = channel === 'mobile' ? decoded.phone : decoded.email;
      const sent = await createAndSendOtpChallenge({
        purpose: 'client_login',
        channel,
        target,
        userIdNormalized: decoded.userIdNormalized,
        emailSubjectLabel: 'Citizen Portal Sign-In OTP',
      });
      res.setHeader('Cache-Control', 'private, no-store');
      res.json(sent);
    } catch (err) {
      const status =
        err instanceof Error && (err.name === 'OtpCooldownError' || err.name === 'OtpRateLimitError')
          ? 429
          : 500;
      res.status(status).json({
        error: err instanceof Error ? err.message : 'Unable to resend OTP.',
      });
    }
  });

  app.post('/api/client/login/complete', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkClientAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many attempts. Please try again shortly.' });
      return;
    }

    const preAuthToken =
      typeof req.body?.loginPreAuthToken === 'string' ? req.body.loginPreAuthToken.trim() : '';
    const mobileVerificationToken =
      typeof req.body?.mobileVerificationToken === 'string'
        ? req.body.mobileVerificationToken.trim()
        : '';
    const emailVerificationToken =
      typeof req.body?.emailVerificationToken === 'string'
        ? req.body.emailVerificationToken.trim()
        : '';

    const decoded = verifySignedPayload(`Bearer ${preAuthToken}`);
    if (
      !decoded ||
      decoded.type !== 'client_login_pre_auth' ||
      typeof decoded.clientId !== 'string' ||
      typeof decoded.userIdNormalized !== 'string' ||
      typeof decoded.phone !== 'string' ||
      typeof decoded.email !== 'string'
    ) {
      res.status(401).json({ error: 'Login session expired. Please enter User ID and Password again.' });
      return;
    }

    const smsRequired = decoded.smsRequired !== false;
    if (
      smsRequired &&
      (!mobileVerificationToken ||
        !verifyAndConsumeOtpProofToken(mobileVerificationToken, {
          purpose: 'client_login',
          channel: 'mobile',
          target: decoded.phone,
          userIdNormalized: decoded.userIdNormalized,
        }))
    ) {
      res.status(403).json({
        error: 'Please verify your Mobile OTP before completing sign-in.',
      });
      return;
    }

    if (
      !emailVerificationToken ||
      !verifyAndConsumeOtpProofToken(emailVerificationToken, {
        purpose: 'client_login',
        channel: 'email',
        target: decoded.email,
        userIdNormalized: decoded.userIdNormalized,
      })
    ) {
      res.status(403).json({
        error: 'Please verify your Email OTP before completing sign-in.',
      });
      return;
    }

    try {
      const clients = await readClientsStore();
      const matched = clients.find(
        (c) =>
          c.clientId === decoded.clientId &&
          c.userIdNormalized === decoded.userIdNormalized
      );
      if (!matched) {
        res.status(401).json({ error: 'Account not found.' });
        return;
      }

      const session = issueClientToken(matched);
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        client: {
          clientId: matched.clientId,
          userId: matched.userId,
          name: matched.name,
          phone: matched.phone,
          email: matched.email,
          createdAt: matched.createdAt,
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to complete login. Please try again.' });
    }
  });

  app.post('/api/client/forgot/initiate', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkClientAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please wait 15 minutes.' });
      return;
    }

    const identifier =
      typeof req.body?.identifier === 'string' ? req.body.identifier.trim().slice(0, 120) : '';
    if (!identifier) {
      res.status(400).json({ error: 'Please enter your User ID, Mobile Number, or Email.' });
      return;
    }

    if (!isEmailOtpConfigured()) {
      res.status(503).json({
        error: 'Email OTP service is not configured on the server yet.',
      });
      return;
    }

    try {
      const clients = await readClientsStore();
      const normalized = identifier.toLowerCase();
      const phoneCandidate = normalizeTenDigitPhone(identifier);
      const matched = clients.find(
        (c) =>
          c.userIdNormalized === normalized ||
          c.email === normalized ||
          (phoneCandidate.length === 10 && c.phone === phoneCandidate)
      );
      if (!matched) {
        res.status(404).json({
          error:
            clients.length === 0
              ? 'No registered accounts found on this server yet. Please Register first.'
              : 'No registered account found with that User ID, Mobile, or Email.',
        });
        return;
      }

      const sent = await createAndSendOtpChallenge({
        purpose: 'client_forgot',
        channel: 'email',
        target: matched.email,
        userIdNormalized: matched.userIdNormalized,
        emailSubjectLabel: 'Citizen Password Reset OTP',
      });

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        challengeId: sent.challengeId,
        maskedEmail: sent.maskedTarget,
        expiresInSeconds: sent.expiresInSeconds,
      });
    } catch (err) {
      const status =
        err instanceof Error && (err.name === 'OtpCooldownError' || err.name === 'OtpRateLimitError')
          ? 429
          : 500;
      res.status(status).json({
        error: err instanceof Error ? err.message : 'Unable to send password reset OTP.',
      });
    }
  });

  app.post('/api/client/forgot/complete', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkClientAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many attempts. Please wait 15 minutes.' });
      return;
    }

    const challengeId =
      typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const otpCode = typeof req.body?.otpCode === 'string' ? req.body.otpCode.trim() : '';
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!challengeId || !otpCode) {
      res.status(400).json({ error: 'Verification challenge and 6-digit OTP are required.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }

    try {
      const verified = verifyOtpChallengeCode(challengeId, otpCode);
      if (verified.purpose !== 'client_forgot' || verified.channel !== 'email') {
        res.status(403).json({ error: 'Invalid password reset OTP.' });
        return;
      }

      const clients = await readClientsStore();
      const idx = clients.findIndex(
        (c) =>
          c.email === verified.target &&
          (!verified.userIdNormalized || c.userIdNormalized === verified.userIdNormalized)
      );
      if (idx === -1) {
        res.status(404).json({ error: 'Account no longer exists. Please register again.' });
        return;
      }

      const newSalt = crypto.randomBytes(16).toString('hex');
      const newHash = hashSecretScrypt(newPassword, newSalt);
      clients[idx] = {
        ...clients[idx],
        salt: newSalt,
        passwordHash: newHash,
      };
      await writeClientsStore(clients);

      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        reset: true,
        userId: clients[idx].userId,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid or expired OTP.',
      });
    }
  });

  app.post('/api/client/login', (_req: Request, res: Response) => {
    res.status(400).json({
      error: 'OTP verification is required for citizen sign-in.',
    });
  });

  app.post('/api/client/google-session', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkClientAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Google verification token is required.' });
      return;
    }

    try {
      const verifier = await getFirebaseAuthVerifier();
      const decoded = await verifier.verifyIdToken(idToken);
      const email = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';
      if (!decoded.uid || !email || decoded.email_verified !== true) {
        res.status(401).json({ error: 'Verified Google email account is required.' });
        return;
      }

      const clients = await readClientsStore();
      let matchedIdx = clients.findIndex(
        (c) => c.email === email || c.clientId === decoded.uid
      );

      const rawName =
        typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : '';
      const cleanPhone = normalizeTenDigitPhone(req.body?.phone);
      const rawUserId =
        typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';

      if (matchedIdx === -1) {
        if (!rawName || rawName.length < 2 || cleanPhone.length !== 10 || !USER_ID_RE.test(rawUserId)) {
          res.setHeader('Cache-Control', 'private, no-store');
          res.json({
            needsProfileSetup: true,
            email,
            suggestedName:
              typeof decoded.name === 'string' ? decoded.name.trim().slice(0, 120) : '',
          });
          return;
        }

        const candidateNorm = rawUserId.toLowerCase();
        const uniqueUserId = clients.some((c) => c.userIdNormalized === candidateNorm)
          ? `${rawUserId.slice(0, 24)}${crypto.randomInt(100, 999)}`
          : rawUserId;

        const salt = crypto.randomBytes(16).toString('hex');
        const placeholderHash = hashSecretScrypt(crypto.randomBytes(24).toString('hex'), salt);
        const created: StoredClientAccount = {
          clientId: decoded.uid,
          userId: uniqueUserId,
          userIdNormalized: uniqueUserId.toLowerCase(),
          name: rawName,
          phone: cleanPhone,
          email,
          mobileVerified: false,
          emailVerified: true,
          salt,
          passwordHash: placeholderHash,
          createdAt: new Date().toISOString(),
        };
        clients.push(created);
        await writeClientsStore(clients);
        matchedIdx = clients.length - 1;
      } else {
        const existingAcc = clients[matchedIdx];
        const nextName = rawName.length >= 2 ? rawName : existingAcc.name;
        const nextPhone = cleanPhone.length === 10 ? cleanPhone : existingAcc.phone;
        const nextUserId =
          USER_ID_RE.test(rawUserId) &&
          !clients.some(
            (c, i) => i !== matchedIdx && c.userIdNormalized === rawUserId.toLowerCase()
          )
            ? rawUserId
            : existingAcc.userId;

        if (
          nextName !== existingAcc.name ||
          nextPhone !== existingAcc.phone ||
          nextUserId !== existingAcc.userId
        ) {
          clients[matchedIdx] = {
            ...existingAcc,
            name: nextName,
            phone: nextPhone,
            userId: nextUserId,
            userIdNormalized: nextUserId.toLowerCase(),
          };
          await writeClientsStore(clients);
        }
      }

      const clientAccount = clients[matchedIdx];
      const session = issueClientToken(clientAccount);
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        client: {
          clientId: clientAccount.clientId,
          userId: clientAccount.userId,
          name: clientAccount.name,
          phone: clientAccount.phone,
          email: clientAccount.email,
          createdAt: clientAccount.createdAt,
        },
      });
    } catch {
      res.status(401).json({ error: 'Could not verify Google account. Please sign in again.' });
    }
  });

  app.get('/api/client/me', requireClient, async (req: ClientAuthedRequest, res: Response) => {
    try {
      const clients = await readClientsStore();
      const matched = clients.find(
        (c) => c.userIdNormalized === req.verifiedClient?.userIdNormalized
      );
      if (!matched) {
        res.status(401).json({ error: 'Account not found.' });
        return;
      }
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        client: {
          clientId: matched.clientId,
          userId: matched.userId,
          name: matched.name,
          phone: matched.phone,
          email: matched.email,
          createdAt: matched.createdAt,
        },
      });
    } catch {
      res.status(500).json({ error: 'Unable to fetch profile.' });
    }
  });

  app.get(
    '/api/client/submissions',
    requireClient,
    async (req: ClientAuthedRequest, res: Response) => {
      const ownerNorm = req.verifiedClient?.userIdNormalized;
      if (!ownerNorm) {
        res.status(401).json({ error: 'Unauthorized.' });
        return;
      }

      try {
        await fs.mkdir(UPLOAD_ROOT, { recursive: true });
        const entries = await fs.readdir(UPLOAD_ROOT, { withFileTypes: true });
        const now = Date.now();
        const submissions: Array<{
          batchId: string;
          referenceId: string;
          serviceId: string;
          serviceLabel: string;
          village: string;
          notes: string;
          panDetails?: PanApplicationDetails;
          instantDetails?: InstantServiceDetails;
          portalOtp?: InstantPortalOtpState;
          autoFetchStatus?: AutoFetchStatus;
          autoFetchMessage?: string;
          previewResult?: PreviewResultInfo;
          deliveredResult?: DeliveredResultInfo;
          payment?: PaymentSubmissionInfo;
          status: BatchStatus;
          createdAt: string;
          files: Array<{
            fileId: string;
            originalName: string;
            mimeType: AllowedMime;
            sizeBytes: number;
            slotIndex: number;
            isDeliveredResult?: boolean;
            isPreviewOnly?: boolean;
          }>;
        }> = [];

        for (const entry of entries) {
          if (!entry.isDirectory() || !BATCH_ID_RE.test(entry.name)) continue;
          const metaPath = resolveInsideUploadRoot(entry.name, 'meta.json');
          if (!metaPath) continue;

          try {
            const raw = await fs.readFile(metaPath, 'utf8');
            const meta = JSON.parse(raw) as StoredBatchMeta;
            if (!meta.expiresAt || new Date(meta.expiresAt).getTime() <= now) {
              continue;
            }
            if ((meta.clientUserId || '').toLowerCase() !== ownerNorm) {
              continue;
            }
            submissions.push({
              batchId: meta.batchId,
              referenceId: meta.referenceId,
              serviceId: meta.serviceId,
              serviceLabel: meta.serviceLabel,
              village: meta.village,
              notes: meta.notes,
              ...(meta.panDetails ? { panDetails: meta.panDetails } : {}),
              ...(meta.instantDetails
                ? { instantDetails: sanitizeInstantDetailsForClient(meta.instantDetails) }
                : {}),
              ...(meta.portalOtp ? { portalOtp: meta.portalOtp } : {}),
              ...(meta.autoFetchStatus ? { autoFetchStatus: meta.autoFetchStatus } : {}),
              ...(meta.autoFetchMessage ? { autoFetchMessage: meta.autoFetchMessage } : {}),
              ...(meta.previewResult ? { previewResult: meta.previewResult } : {}),
              ...(meta.deliveredResult ? { deliveredResult: meta.deliveredResult } : {}),
              ...(meta.payment ? { payment: meta.payment } : {}),
              status: meta.status === 'completed' ? 'completed' : 'pending',
              createdAt: meta.createdAt,
              files: (meta.files || []).map((f, idx) => ({
                fileId: f.fileId,
                originalName: f.originalName,
                mimeType: f.mimeType,
                sizeBytes: f.sizeBytes,
                slotIndex: typeof f.slotIndex === 'number' ? f.slotIndex : idx,
                ...(f.isDeliveredResult ? { isDeliveredResult: true } : {}),
                ...(f.isPreviewOnly ? { isPreviewOnly: true } : {}),
              })),
            });
          } catch {
            // skip unreadable
          }
        }

        submissions.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        res.setHeader('Cache-Control', 'private, no-store');
        res.json({ submissions });
      } catch {
        res.status(500).json({ error: 'Unable to load your submissions.' });
      }
    }
  );

  // Step 1: Lookup & Generate Watermarked Preview (before payment, optional OTP challenge)
  app.post(
    '/api/client/instant-service/preview',
    requireClient,
    async (req: ClientAuthedRequest, res: Response) => {
      const verifiedClient = req.verifiedClient;
      if (!verifiedClient) {
        res.status(401).json({ error: 'Please sign in first.' });
        return;
      }

      const clientIp = req.ip || 'unknown';
      if (!checkUploadRateLimit(clientIp)) {
        res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
        return;
      }

      const body = (req.body ?? {}) as {
        serviceId?: unknown;
        applicantName?: unknown;
        phone?: unknown;
        lookupNumber?: unknown;
        extraInfo?: unknown;
        dob?: unknown;
        aadhaarNumber?: unknown;
        email?: unknown;
        creditConsent?: unknown;
        otpCode?: unknown;
        existingBatchId?: unknown;
      };

      const rawSvc = typeof body.serviceId === 'string' ? body.serviceId.trim() : '';
      if (!(rawSvc in INSTANT_SERVICE_DEFAULT_FEES)) {
        res.status(400).json({ error: 'Invalid instant print service selected.' });
        return;
      }
      const serviceId = rawSvc as InstantServiceKey;

      const clientsList = await readClientsStore();
      const clientAccount = clientsList.find(
        (c) =>
          c.clientId === verifiedClient.clientId ||
          c.userIdNormalized === verifiedClient.userIdNormalized
      );

      const cleanName =
        typeof body.applicantName === 'string' && body.applicantName.trim()
          ? body.applicantName.trim().slice(0, 120)
          : clientAccount?.name || verifiedClient.userId;
      const rawPhone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '') : '';
      const cleanPhone =
        rawPhone.length === 12 && rawPhone.startsWith('91')
          ? rawPhone.slice(2)
          : rawPhone || clientAccount?.phone || '';
      const lookupNumber =
        typeof body.lookupNumber === 'string' ? body.lookupNumber.trim().slice(0, 100) : '';
      const extraInfo =
        typeof body.extraInfo === 'string' ? body.extraInfo.trim().slice(0, 240) : '';
      const cleanDob = typeof body.dob === 'string' ? body.dob.trim().slice(0, 20) : '';
      const cleanAadhaar =
        typeof body.aadhaarNumber === 'string'
          ? body.aadhaarNumber.replace(/\D/g, '').slice(0, 12)
          : '';
      const cleanEmail =
        typeof body.email === 'string' && body.email.trim()
          ? body.email.trim().toLowerCase().slice(0, 160)
          : '';
      const inlineOtp =
        typeof body.otpCode === 'string' ? body.otpCode.trim().slice(0, 16) : '';

      if (cleanName.length < 2 || cleanPhone.length !== 10) {
        res.status(400).json({ error: 'Valid applicant name and 10-digit mobile are required.' });
        return;
      }
      if (serviceId === 'aadhaar-pan-find' || serviceId === 'abha-card') {
        if (lookupNumber.replace(/\D/g, '').length !== 12) {
          res.status(400).json({ error: 'Please enter a valid 12-digit Aadhaar number.' });
          return;
        }
      } else if (serviceId === 'cibil-score') {
        const panUpper = lookupNumber.replace(/\s+/g, '').toUpperCase();
        if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panUpper)) {
          res.status(400).json({ error: 'Please enter a valid 10-character PAN number (e.g. ABCDE1234F).' });
          return;
        }
        if (!isValidDob(cleanDob)) {
          res.status(400).json({ error: 'Please enter a valid Date of Birth (DOB).' });
          return;
        }
        if (cleanAadhaar.length !== 12) {
          res.status(400).json({ error: 'Please enter a valid 12-digit Aadhaar number.' });
          return;
        }
        if (!EMAIL_SIMPLE_RE.test(cleanEmail)) {
          res.status(400).json({ error: 'Please enter a valid Email ID.' });
          return;
        }
        if (body.creditConsent !== true) {
          res.status(400).json({
            error: 'Explicit applicant consent is required before submitting a Credit Score request.',
          });
          return;
        }
        if (inlineOtp && !/^[A-Za-z0-9]{3,12}$/.test(inlineOtp)) {
          res.status(400).json({ error: 'Please enter a valid 4–8 digit OTP.' });
          return;
        }
      } else if (lookupNumber.length < 3) {
        res.status(400).json({ error: 'Please enter the required card or registration number.' });
        return;
      }

      const panCfg = await readPanPortalConfig();
      const configuredFee = panCfg.serviceFees?.[serviceId];
      const serverFee =
        typeof configuredFee === 'number' && configuredFee > 0
          ? Math.round(configuredFee)
          : INSTANT_SERVICE_DEFAULT_FEES[serviceId];

      let batchId =
        typeof body.existingBatchId === 'string' && BATCH_ID_RE.test(body.existingBatchId.trim())
          ? body.existingBatchId.trim()
          : '';
      let existingMeta: StoredBatchMeta | null = null;
      if (batchId) {
        const existingMetaPath = resolveInsideUploadRoot(batchId, 'meta.json');
        if (existingMetaPath) {
          try {
            const raw = await fs.readFile(existingMetaPath, 'utf8');
            const parsed = JSON.parse(raw) as StoredBatchMeta;
            if ((parsed.clientUserId || '').toLowerCase() === verifiedClient.userIdNormalized && !parsed.payment) {
              existingMeta = parsed;
            } else {
              batchId = '';
            }
          } catch {
            batchId = '';
          }
        } else {
          batchId = '';
        }
      }

      if (!batchId) {
        batchId = crypto.randomBytes(18).toString('base64url');
      }
      const referenceId = existingMeta?.referenceId || `DE-${crypto.randomInt(1000, 9999)}`;
      const batchDir = resolveInsideUploadRoot(batchId);
      const metaPath = resolveInsideUploadRoot(batchId, 'meta.json');
      if (!batchDir || !metaPath) {
        res.status(500).json({ error: 'Unable to prepare preview workspace.' });
        return;
      }

      try {
        await fs.mkdir(batchDir, { recursive: true });
        const now = new Date();
        const expiresAt = new Date(now.getTime() + BATCH_TTL_MS);
        const normalizedLookup =
          serviceId === 'aadhaar-pan-find' || serviceId === 'abha-card'
            ? lookupNumber.replace(/\D/g, '')
            : serviceId === 'cibil-score'
            ? lookupNumber.replace(/\s+/g, '').toUpperCase()
            : lookupNumber;

        const formattedInstantDetails: InstantServiceDetails = {
          serviceKey: serviceId,
          lookupNumber: normalizedLookup,
          ...(extraInfo ? { extraInfo } : {}),
          ...(serviceId === 'cibil-score'
            ? {
                dob: cleanDob,
                aadhaarNumber: cleanAadhaar,
                email: cleanEmail,
                creditConsent: true,
              }
            : {}),
        };
        const formattedNotes =
          serviceId === 'cibil-score'
            ? `PAN: ${normalizedLookup} · DOB: ${cleanDob} · Aadhaar: ${maskAadhaarNumber(cleanAadhaar)} · Email: ${cleanEmail}${extraInfo ? ` · ${extraInfo}` : ''}`
            : `${normalizedLookup}${extraInfo ? ` · ${extraInfo}` : ''}`;

        const batchMeta: StoredBatchMeta = existingMeta || {
          batchId,
          referenceId,
          clientUserId: verifiedClient.userId,
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail || clientAccount?.email || '',
          serviceId,
          serviceLabel: INSTANT_SERVICE_LABELS[serviceId],
          village: '',
          notes: formattedNotes,
          instantDetails: formattedInstantDetails,
          status: 'pending',
          createdAt: now.toISOString(),
          expiresAt: expiresAt.toISOString(),
          files: [],
        };

        batchMeta.serviceId = serviceId;
        batchMeta.serviceLabel = INSTANT_SERVICE_LABELS[serviceId];
        batchMeta.name = cleanName;
        batchMeta.phone = cleanPhone;
        if (cleanEmail) batchMeta.email = cleanEmail;
        batchMeta.notes = formattedNotes;
        batchMeta.instantDetails = formattedInstantDetails;
        if (inlineOtp) {
          batchMeta.portalOtp = {
            ...(batchMeta.portalOtp || { required: true }),
            required: true,
            citizenOtp: inlineOtp,
            submittedAt: now.toISOString(),
          };
        }

        const instantPortals = await readInstantPortalsConfig();
        const lookupOutcome = await tryAutoFulfillInstantBatch(instantPortals, {
          action: 'lookup',
          serviceId,
          lookupNumber: normalizedLookup,
          ...(extraInfo ? { extraInfo } : {}),
          applicantName: cleanName,
          phone: cleanPhone,
          referenceId,
        });

        batchMeta.autoFetchStatus = lookupOutcome.autoFetchStatus;
        if (lookupOutcome.autoFetchMessage) {
          batchMeta.autoFetchMessage = lookupOutcome.autoFetchMessage;
        }

        if (lookupOutcome.otpRequired) {
          batchMeta.portalOtp = {
            required: true,
            promptMessage:
              lookupOutcome.promptMessage ||
              'Enter the OTP sent to your registered mobile number & submit.',
            ...(lookupOutcome.maskedTarget ? { maskedTarget: lookupOutcome.maskedTarget } : {}),
            ...(lookupOutcome.otpSessionId ? { otpSessionId: lookupOutcome.otpSessionId } : {}),
            requestedAt: now.toISOString(),
          };
        } else if (lookupOutcome.previewSummary || lookupOutcome.file) {
          let previewFileId: string | undefined;
          if (lookupOutcome.file) {
            const fileId = crypto.randomBytes(10).toString('base64url');
            const ext = MIME_TO_EXT[lookupOutcome.file.mimeType];
            const storedName = `${fileId}${ext}`;
            const filePath = resolveInsideUploadRoot(batchId, storedName);
            if (filePath) {
              await fs.writeFile(filePath, lookupOutcome.file.buffer);
              previewFileId = fileId;
              batchMeta.files = [
                ...(batchMeta.files || []).filter((f) => !f.isPreviewOnly),
                {
                  fileId,
                  originalName: lookupOutcome.file.originalName,
                  storedName,
                  mimeType: lookupOutcome.file.mimeType,
                  sizeBytes: lookupOutcome.file.buffer.length,
                  slotIndex: 4,
                  isPreviewOnly: true,
                },
              ];
            }
          }
          batchMeta.previewResult = {
            ...(lookupOutcome.previewSummary ? { summaryText: lookupOutcome.previewSummary } : {}),
            ...(previewFileId ? { fileId: previewFileId } : {}),
            generatedAt: now.toISOString(),
          };
        } else if (!batchMeta.previewResult) {
          batchMeta.previewResult = {
            summaryText: `Request registered for ${INSTANT_SERVICE_LABELS[serviceId]} (${normalizedLookup})`,
            generatedAt: now.toISOString(),
          };
        }

        let clientEmailSent = false;
        let pdfHoldReady = false;

        if (serviceId === 'cibil-score') {
          // Auto-generate PDF immediately on data submit, held strictly ON HOLD (isDeliveredResult: true, status: pending) until payment!
          let holdPdfBuffer: Buffer | null = null;
          let holdFileName = `Credit-Request-Dossier-${referenceId}.pdf`;
          let holdSummary = `Official request registered (${referenceId}) — PDF auto-generated and ON HOLD until ₹${serverFee} payment is completed.`;

          if (isCreditBureauApiConfigured()) {
            const bureauPreview = await fetchCreditReportFromDecentro({
              referenceId,
              name: cleanName,
              phone: cleanPhone,
              pan: normalizedLookup,
              dob: cleanDob,
              aadhaarNumber: cleanAadhaar,
              email: cleanEmail,
              ...(extraInfo ? { extraInfo } : {}),
            });
            if (bureauPreview.ok) {
              holdPdfBuffer = bureauPreview.pdfBuffer;
              holdFileName = `Credit-Score-Report-${referenceId}.pdf`;
              holdSummary = `Credit Score PDF generated (${referenceId}) — ON HOLD 🔒 until ₹${serverFee} payment is completed.`;
              batchMeta.autoFetchStatus = 'completed';
              batchMeta.autoFetchMessage = 'PDF generated and held pending payment.';
            }
          }

          if (!holdPdfBuffer) {
            holdPdfBuffer = await buildCreditScoreHoldPdfBuffer({
              referenceId,
              name: cleanName,
              dob: cleanDob,
              phone: cleanPhone,
              pan: normalizedLookup,
              aadhaarMasked: maskAadhaarNumber(cleanAadhaar),
              email: cleanEmail,
              fee: serverFee,
              otpSubmitted: Boolean(batchMeta.portalOtp?.citizenOtp),
              createdAt: batchMeta.createdAt,
            });
          }

          const heldFileId = crypto.randomBytes(10).toString('base64url');
          const heldStoredName = `${heldFileId}.pdf`;
          const heldFilePath = resolveInsideUploadRoot(batchId, heldStoredName);
          if (heldFilePath) {
            await fs.writeFile(heldFilePath, holdPdfBuffer);
            batchMeta.files = [
              {
                fileId: heldFileId,
                originalName: holdFileName,
                storedName: heldStoredName,
                mimeType: 'application/pdf',
                sizeBytes: holdPdfBuffer.length,
                slotIndex: 0,
                isDeliveredResult: true,
              },
              ...(batchMeta.files || []).filter((f) => !f.isDeliveredResult),
            ];
            pdfHoldReady = true;
          }

          batchMeta.previewResult = {
            summaryText: holdSummary,
            generatedAt: now.toISOString(),
          };
          batchMeta.status = 'pending';

          const safeName = escapeHtmlServer(cleanName);
          const safeRef = escapeHtmlServer(referenceId);
          const safePan = escapeHtmlServer(normalizedLookup);
          const safeDob = escapeHtmlServer(cleanDob);
          const safeAadhaar = escapeHtmlServer(maskAadhaarNumber(cleanAadhaar));
          const mailResult = await sendClientPortalEmail({
            toEmail: cleanEmail,
            subject: `Credit Score Request Registered (${referenceId}) — PDF On Hold Pending Payment`,
            textBody: `Dear ${cleanName},\n\nYour official Credit Score request has been registered at Dhanya Enterprises.\n\nReference ID: ${referenceId}\nName: ${cleanName}\nDOB: ${cleanDob}\nPAN: ${normalizedLookup}\nAadhaar: ${maskAadhaarNumber(cleanAadhaar)}\nMobile: ${cleanPhone}\nStatus: PDF GENERATED — ON HOLD (Payment Pending Rs. ${serverFee})\n\nPlease complete the Rs. ${serverFee} payment on the website to unlock your PDF download.\n\n- Dhanya Enterprises e-Seva, Gundlupet`,
            htmlBody: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;"><div style="background:#0A1E3D;color:#fff;padding:18px 22px;"><div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#fde68a;font-weight:bold;">Dhanya Enterprises e-Seva · Form CR-100</div><div style="font-size:18px;font-weight:bold;margin-top:4px;">Request Registered — PDF On Hold</div></div><div style="padding:20px;color:#0f172a;font-size:13.5px;line-height:1.55;"><p style="margin-top:0;">Dear <strong>${safeName}</strong>,</p><p>Your official Credit Score request details have been received and your PDF file has been prepared in <strong>ON HOLD</strong> status.</p><div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:12px 14px;margin:14px 0;font-size:13px;color:#78350f;"><strong>Download Locked:</strong> Complete payment of <strong>₹${serverFee}</strong> on our website to unlock your PDF download.</div><table style="width:100%;border-collapse:collapse;font-size:12.5px;"><tr><td style="padding:5px 0;color:#475569;">Reference ID</td><td style="padding:5px 0;font-weight:bold;font-family:monospace;">${safeRef}</td></tr><tr><td style="padding:5px 0;color:#475569;">PAN Number</td><td style="padding:5px 0;font-weight:bold;font-family:monospace;">${safePan}</td></tr><tr><td style="padding:5px 0;color:#475569;">DOB</td><td style="padding:5px 0;font-family:monospace;">${safeDob}</td></tr><tr><td style="padding:5px 0;color:#475569;">Aadhaar (Masked)</td><td style="padding:5px 0;font-family:monospace;">${safeAadhaar}</td></tr><tr><td style="padding:5px 0;color:#475569;">Mobile</td><td style="padding:5px 0;font-family:monospace;">${escapeHtmlServer(cleanPhone)}</td></tr></table><p style="margin-top:16px;font-size:11.5px;color:#64748b;">Dhanya Enterprises · Ooty-Mysore Main Road, Gundlupet</p></div></div>`,
          });
          clientEmailSent = mailResult.sent;
        }

        await fs.writeFile(metaPath, JSON.stringify(batchMeta, null, 2), 'utf8');
        res.setHeader('Cache-Control', 'private, no-store');
        res.status(200).json({
          batchId: batchMeta.batchId,
          referenceId: batchMeta.referenceId,
          serviceId: batchMeta.serviceId,
          serviceLabel: batchMeta.serviceLabel,
          fee: serverFee,
          instantDetails: sanitizeInstantDetailsForClient(batchMeta.instantDetails),
          autoFetchStatus: batchMeta.autoFetchStatus,
          ...(batchMeta.autoFetchMessage ? { autoFetchMessage: batchMeta.autoFetchMessage } : {}),
          ...(batchMeta.portalOtp ? { portalOtp: batchMeta.portalOtp } : {}),
          ...(batchMeta.previewResult ? { previewResult: batchMeta.previewResult } : {}),
          ...(serviceId === 'cibil-score' ? { emailSent: clientEmailSent, pdfHoldReady } : {}),
          files: (batchMeta.files || []).map((f, idx) => ({
            fileId: f.fileId,
            originalName: f.originalName,
            mimeType: f.mimeType,
            sizeBytes: f.sizeBytes,
            slotIndex: typeof f.slotIndex === 'number' ? f.slotIndex : idx,
            ...(f.isDeliveredResult ? { isDeliveredResult: true } : {}),
            ...(f.isPreviewOnly ? { isPreviewOnly: true } : {}),
          })),
        });
      } catch {
        res.status(500).json({ error: 'Unable to fetch watermarked preview right now.' });
      }
    }
  );

  // Step 1b: Citizen Submits Portal OTP (e.g. Ration / Voter e-EPIC OTP) when prompted
  app.post(
    '/api/client/instant-service/submit-otp',
    requireClient,
    async (req: ClientAuthedRequest, res: Response) => {
      const ownerNorm = req.verifiedClient?.userIdNormalized;
      if (!ownerNorm) {
        res.status(401).json({ error: 'Please sign in first.' });
        return;
      }

      const batchId = typeof req.body?.batchId === 'string' ? req.body.batchId.trim() : '';
      const otpCode = typeof req.body?.otpCode === 'string' ? req.body.otpCode.trim().slice(0, 16) : '';
      if (!BATCH_ID_RE.test(batchId)) {
        res.status(400).json({ error: 'Invalid request session.' });
        return;
      }
      if (!/^[A-Za-z0-9]{3,12}$/.test(otpCode)) {
        res.status(400).json({ error: 'Please enter a valid OTP code (4 to 8 digits).' });
        return;
      }

      const metaPath = resolveInsideUploadRoot(batchId, 'meta.json');
      if (!metaPath) {
        res.status(404).json({ error: 'Request session not found.' });
        return;
      }

      try {
        const raw = await fs.readFile(metaPath, 'utf8');
        const meta = JSON.parse(raw) as StoredBatchMeta;
        if ((meta.clientUserId || '').toLowerCase() !== ownerNorm) {
          res.status(403).json({ error: 'Forbidden.' });
          return;
        }

        const nowIso = new Date().toISOString();
        meta.portalOtp = {
          ...(meta.portalOtp || { required: true }),
          required: true,
          citizenOtp: otpCode,
          submittedAt: nowIso,
        };

        if (meta.instantDetails) {
          const instantPortals = await readInstantPortalsConfig();
          const otpOutcome = await tryAutoFulfillInstantBatch(instantPortals, {
            action: 'verify_otp',
            serviceId: meta.instantDetails.serviceKey,
            lookupNumber: meta.instantDetails.lookupNumber,
            ...(meta.instantDetails.extraInfo ? { extraInfo: meta.instantDetails.extraInfo } : {}),
            applicantName: meta.name,
            phone: meta.phone,
            referenceId: meta.referenceId,
            otpCode,
            ...(meta.portalOtp.otpSessionId ? { otpSessionId: meta.portalOtp.otpSessionId } : {}),
          });

          meta.autoFetchStatus = otpOutcome.autoFetchStatus;
          if (otpOutcome.autoFetchMessage) {
            meta.autoFetchMessage = otpOutcome.autoFetchMessage;
          }

          if (otpOutcome.completed && meta.payment?.transactionId) {
            let deliveredFileId: string | undefined;
            if (otpOutcome.file) {
              const fileId = crypto.randomBytes(10).toString('base64url');
              const ext = MIME_TO_EXT[otpOutcome.file.mimeType];
              const storedName = `${fileId}${ext}`;
              const filePath = resolveInsideUploadRoot(batchId, storedName);
              if (filePath) {
                await fs.writeFile(filePath, otpOutcome.file.buffer);
                deliveredFileId = fileId;
                meta.files.unshift({
                  fileId,
                  originalName: otpOutcome.file.originalName,
                  storedName,
                  mimeType: otpOutcome.file.mimeType,
                  sizeBytes: otpOutcome.file.buffer.length,
                  slotIndex: 0,
                  isDeliveredResult: true,
                });
              }
            }
            meta.deliveredResult = {
              ...(otpOutcome.resultText ? { resultText: otpOutcome.resultText } : {}),
              ...(deliveredFileId ? { fileId: deliveredFileId } : {}),
              deliveredAt: nowIso,
            };
            meta.status = 'completed';
          } else if (otpOutcome.previewSummary || otpOutcome.file) {
            let previewFileId: string | undefined;
            if (otpOutcome.file) {
              const fileId = crypto.randomBytes(10).toString('base64url');
              const ext = MIME_TO_EXT[otpOutcome.file.mimeType];
              const storedName = `${fileId}${ext}`;
              const filePath = resolveInsideUploadRoot(batchId, storedName);
              if (filePath) {
                await fs.writeFile(filePath, otpOutcome.file.buffer);
                previewFileId = fileId;
                meta.files = [
                  ...(meta.files || []).filter((f) => !f.isPreviewOnly),
                  {
                    fileId,
                    originalName: otpOutcome.file.originalName,
                    storedName,
                    mimeType: otpOutcome.file.mimeType,
                    sizeBytes: otpOutcome.file.buffer.length,
                    slotIndex: 4,
                    isPreviewOnly: true,
                  },
                ];
              }
            }
            meta.previewResult = {
              ...(otpOutcome.previewSummary ? { summaryText: otpOutcome.previewSummary } : {}),
              ...(previewFileId ? { fileId: previewFileId } : {}),
              generatedAt: nowIso,
            };
          }
        }

        await fs.writeFile(metaPath, JSON.stringify(meta, null, 2), 'utf8');
        res.setHeader('Cache-Control', 'private, no-store');
        res.json({
          batchId: meta.batchId,
          status: meta.status === 'completed' ? 'completed' : 'pending',
          portalOtp: meta.portalOtp,
          ...(meta.autoFetchStatus ? { autoFetchStatus: meta.autoFetchStatus } : {}),
          ...(meta.autoFetchMessage ? { autoFetchMessage: meta.autoFetchMessage } : {}),
          ...(meta.previewResult ? { previewResult: meta.previewResult } : {}),
          ...(meta.deliveredResult ? { deliveredResult: meta.deliveredResult } : {}),
          files: (meta.files || []).map((f, idx) => ({
            fileId: f.fileId,
            originalName: f.originalName,
            mimeType: f.mimeType,
            sizeBytes: f.sizeBytes,
            slotIndex: typeof f.slotIndex === 'number' ? f.slotIndex : idx,
            ...(f.isDeliveredResult ? { isDeliveredResult: true } : {}),
            ...(f.isPreviewOnly ? { isPreviewOnly: true } : {}),
          })),
        });
      } catch {
        res.status(500).json({ error: 'Unable to submit OTP right now.' });
      }
    }
  );

  // Step 2: Instant Paid Citizen Print Request (Ration Print, Voter Print, Aadhaar->PAN Find, Birth/Death Cert)
  app.post(
    '/api/client/instant-service/submit',
    requireClient,
    async (req: ClientAuthedRequest, res: Response) => {
      const verifiedClient = req.verifiedClient;
      if (!verifiedClient) {
        res.status(401).json({ error: 'Please sign in first.' });
        return;
      }

      const clientIp = req.ip || 'unknown';
      if (!checkUploadRateLimit(clientIp)) {
        res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
        return;
      }

      const body = (req.body ?? {}) as {
        previewBatchId?: unknown;
        serviceId?: unknown;
        applicantName?: unknown;
        phone?: unknown;
        lookupNumber?: unknown;
        extraInfo?: unknown;
        dob?: unknown;
        aadhaarNumber?: unknown;
        email?: unknown;
        otpCode?: unknown;
        creditConsent?: unknown;
        payment?: {
          transactionId?: unknown;
          screenshot?: UploadFilePayload;
        };
      };

      const rawSvc = typeof body.serviceId === 'string' ? body.serviceId.trim() : '';
      if (!(rawSvc in INSTANT_SERVICE_DEFAULT_FEES)) {
        res.status(400).json({ error: 'Invalid instant print service selected.' });
        return;
      }
      const serviceId = rawSvc as InstantServiceKey;

      const clientsList = await readClientsStore();
      const clientAccount = clientsList.find(
        (c) =>
          c.clientId === verifiedClient.clientId ||
          c.userIdNormalized === verifiedClient.userIdNormalized
      );

      const cleanName =
        typeof body.applicantName === 'string' && body.applicantName.trim()
          ? body.applicantName.trim().slice(0, 120)
          : clientAccount?.name || verifiedClient.userId;
      const rawPhone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '') : '';
      const cleanPhone =
        rawPhone.length === 12 && rawPhone.startsWith('91')
          ? rawPhone.slice(2)
          : rawPhone || clientAccount?.phone || '';
      const lookupNumber =
        typeof body.lookupNumber === 'string'
          ? body.lookupNumber.trim().slice(0, 100)
          : '';
      const extraInfo =
        typeof body.extraInfo === 'string' ? body.extraInfo.trim().slice(0, 240) : '';
      const cleanDob = typeof body.dob === 'string' ? body.dob.trim().slice(0, 20) : '';
      const cleanAadhaar =
        typeof body.aadhaarNumber === 'string'
          ? body.aadhaarNumber.replace(/\D/g, '').slice(0, 12)
          : '';
      const cleanEmail =
        typeof body.email === 'string' && body.email.trim()
          ? body.email.trim().toLowerCase().slice(0, 160)
          : '';
      const inlineOtp =
        typeof body.otpCode === 'string' ? body.otpCode.trim().slice(0, 16) : '';

      if (cleanName.length < 2 || cleanPhone.length !== 10) {
        res.status(400).json({ error: 'Valid applicant name and 10-digit mobile are required.' });
        return;
      }

      if (serviceId === 'aadhaar-pan-find' || serviceId === 'abha-card') {
        const digitsOnly = lookupNumber.replace(/\D/g, '');
        if (digitsOnly.length !== 12) {
          res.status(400).json({ error: 'Please enter a valid 12-digit Aadhaar number.' });
          return;
        }
      } else if (serviceId === 'cibil-score') {
        const panUpper = lookupNumber.replace(/\s+/g, '').toUpperCase();
        if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(panUpper)) {
          res.status(400).json({ error: 'Please enter a valid 10-character PAN number (e.g. ABCDE1234F).' });
          return;
        }
        if (!isValidDob(cleanDob)) {
          res.status(400).json({ error: 'Please enter a valid Date of Birth (DOB).' });
          return;
        }
        if (cleanAadhaar.length !== 12) {
          res.status(400).json({ error: 'Please enter a valid 12-digit Aadhaar number.' });
          return;
        }
        if (!EMAIL_SIMPLE_RE.test(cleanEmail)) {
          res.status(400).json({ error: 'Please enter a valid Email ID.' });
          return;
        }
        if (body.creditConsent !== true) {
          res.status(400).json({
            error: 'Explicit applicant consent is required before fetching a Credit / CIBIL Score report.',
          });
          return;
        }
        if (inlineOtp && !/^[A-Za-z0-9]{3,12}$/.test(inlineOtp)) {
          res.status(400).json({ error: 'Please enter a valid 4–8 digit OTP.' });
          return;
        }
      } else if (lookupNumber.length < 3) {
        res.status(400).json({
          error: 'Please enter the required card / registration number or name.',
        });
        return;
      }

      const rawInstantPayMethod = (body.payment as { method?: unknown } | undefined)?.method;
      const instantPayMethod: 'paytm_qr' | 'paytm_swipe' | 'razorpay' | 'cashfree' =
        rawInstantPayMethod === 'cashfree'
          ? 'cashfree'
          : rawInstantPayMethod === 'razorpay'
          ? 'razorpay'
          : rawInstantPayMethod === 'paytm_swipe'
          ? 'paytm_swipe'
          : 'paytm_qr';
      const instantReceiptToken =
        typeof (body.payment as { receiptToken?: unknown } | undefined)?.receiptToken === 'string'
          ? (body.payment as { receiptToken: string }).receiptToken.trim()
          : '';
      const verifiedInstantReceipt =
        instantPayMethod === 'razorpay' || instantPayMethod === 'cashfree'
          ? verifyRazorpayReceiptToken(instantReceiptToken)
          : null;

      if (
        (instantPayMethod === 'razorpay' || instantPayMethod === 'cashfree') &&
        (!verifiedInstantReceipt ||
          (verifiedInstantReceipt.method || 'razorpay') !== instantPayMethod)
      ) {
        res.status(400).json({
          error: 'Unable to verify online UPI/Card payment receipt. Please retry payment.',
        });
        return;
      }

      const txnId = verifiedInstantReceipt
        ? verifiedInstantReceipt.paymentId
        : typeof body.payment?.transactionId === 'string'
        ? body.payment.transactionId.trim().slice(0, 64)
        : '';
      if (!verifiedInstantReceipt && txnId.length < 6) {
        res.status(400).json({
          error: 'Please enter a valid Paytm / UPI Transaction ID (UTR number).',
        });
        return;
      }

      let receiptFile:
        | { originalName: string; mimeType: AllowedMime; buffer: Buffer }
        | undefined;
      const ss = body.payment?.screenshot;
      if (ss && typeof ss === 'object' && typeof ss.dataBase64 === 'string' && ss.dataBase64) {
        if (ss.dataBase64.length > Math.ceil(MAX_FILE_BYTES * 1.4)) {
          res.status(400).json({ error: 'Payment receipt image must be 8 MB or smaller.' });
          return;
        }
        const buf = Buffer.from(ss.dataBase64, 'base64');
        const declaredType = typeof ss.type === 'string' ? ss.type.toLowerCase() : '';
        const verifiedMime = verifyMagicBytes(buf, declaredType) || verifyMagicBytes(buf, '');
        if (!buf.length || buf.length > MAX_FILE_BYTES || !verifiedMime) {
          res.status(400).json({ error: 'Payment receipt must be PDF, JPG, PNG, or WEBP.' });
          return;
        }
        const ext = MIME_TO_EXT[verifiedMime];
        receiptFile = {
          originalName: sanitizeDisplayFileName(
            typeof ss.name === 'string' ? ss.name : `payment-receipt${ext}`,
            ext
          ),
          mimeType: verifiedMime,
          buffer: buf,
        };
      }

      const panCfg = await readPanPortalConfig();
      const configuredFee = panCfg.serviceFees?.[serviceId];
      const serverFee =
        typeof configuredFee === 'number' && configuredFee > 0
          ? Math.round(configuredFee)
          : INSTANT_SERVICE_DEFAULT_FEES[serviceId];

      let batchId =
        typeof body.previewBatchId === 'string' && BATCH_ID_RE.test(body.previewBatchId.trim())
          ? body.previewBatchId.trim()
          : '';
      let existingPreviewMeta: StoredBatchMeta | null = null;
      if (batchId) {
        const prevMetaPath = resolveInsideUploadRoot(batchId, 'meta.json');
        if (prevMetaPath) {
          try {
            const rawPrev = await fs.readFile(prevMetaPath, 'utf8');
            const parsedPrev = JSON.parse(rawPrev) as StoredBatchMeta;
            if (
              (parsedPrev.clientUserId || '').toLowerCase() === verifiedClient.userIdNormalized &&
              !parsedPrev.payment
            ) {
              existingPreviewMeta = parsedPrev;
            } else {
              batchId = '';
            }
          } catch {
            batchId = '';
          }
        } else {
          batchId = '';
        }
      }

      const isReusingPreview = Boolean(existingPreviewMeta && batchId);
      if (!batchId) {
        batchId = crypto.randomBytes(18).toString('base64url');
      }
      const referenceId =
        existingPreviewMeta?.referenceId || `DE-${crypto.randomInt(1000, 9999)}`;
      const batchDir = resolveInsideUploadRoot(batchId);
      if (!batchDir) {
        res.status(500).json({ error: 'Unable to prepare request directory.' });
        return;
      }

      try {
        await fs.mkdir(batchDir, { recursive: true });
        const storedFiles: StoredFileMeta[] = existingPreviewMeta?.files
          ? [...existingPreviewMeta.files]
          : [];

        if (receiptFile) {
          const fileId = crypto.randomBytes(10).toString('base64url');
          const ext = MIME_TO_EXT[receiptFile.mimeType];
          const storedName = `${fileId}${ext}`;
          const filePath = resolveInsideUploadRoot(batchId, storedName);
          if (!filePath) throw new Error('Invalid file path');
          await fs.writeFile(filePath, receiptFile.buffer);
          storedFiles.push({
            fileId,
            originalName: receiptFile.originalName,
            storedName,
            mimeType: receiptFile.mimeType,
            sizeBytes: receiptFile.buffer.length,
            slotIndex: 5,
          });
        }

        const now = new Date();
        const expiresAt = new Date(now.getTime() + BATCH_TTL_MS);
        const instantDetails: InstantServiceDetails = {
          serviceKey: serviceId,
          lookupNumber:
            serviceId === 'aadhaar-pan-find' || serviceId === 'abha-card'
              ? lookupNumber.replace(/\D/g, '')
              : serviceId === 'cibil-score'
              ? lookupNumber.replace(/\s+/g, '').toUpperCase()
              : lookupNumber,
          ...(extraInfo ? { extraInfo } : {}),
          ...(serviceId === 'cibil-score'
            ? {
                dob: cleanDob,
                aadhaarNumber: cleanAadhaar,
                email: cleanEmail,
                creditConsent: true,
              }
            : {}),
        };

        const submitNotes =
          serviceId === 'cibil-score'
            ? `PAN: ${instantDetails.lookupNumber} · DOB: ${cleanDob} · Aadhaar: ${maskAadhaarNumber(cleanAadhaar)} · Email: ${cleanEmail}${extraInfo ? ` · ${extraInfo}` : ''}`
            : `${instantDetails.lookupNumber}${extraInfo ? ` · ${extraInfo}` : ''}`;

        const batchMeta: StoredBatchMeta = {
          ...(existingPreviewMeta || {}),
          batchId,
          referenceId,
          clientUserId: verifiedClient.userId,
          name: cleanName,
          phone: cleanPhone,
          email: cleanEmail || clientAccount?.email || existingPreviewMeta?.email || '',
          serviceId,
          serviceLabel: INSTANT_SERVICE_LABELS[serviceId],
          village: '',
          notes: submitNotes,
          instantDetails,
          ...(inlineOtp
            ? {
                portalOtp: {
                  ...(existingPreviewMeta?.portalOtp || { required: true }),
                  required: true,
                  citizenOtp: inlineOtp,
                  submittedAt: now.toISOString(),
                },
              }
            : existingPreviewMeta?.portalOtp
            ? { portalOtp: existingPreviewMeta.portalOtp }
            : {}),
          payment: verifiedInstantReceipt
            ? {
                method: verifiedInstantReceipt.method === 'cashfree' ? 'cashfree' : 'razorpay',
                amount: verifiedInstantReceipt.amount,
                transactionId: verifiedInstantReceipt.paymentId,
                orderId: verifiedInstantReceipt.orderId,
                status: 'verified',
                paidAt: verifiedInstantReceipt.verifiedAt,
              }
            : {
                method: instantPayMethod === 'paytm_swipe' ? 'paytm_swipe' : 'paytm_qr',
                amount: serverFee,
                transactionId: txnId,
                status: 'submitted',
                paidAt: now.toISOString(),
              },
          status: 'pending',
          createdAt: existingPreviewMeta?.createdAt || now.toISOString(),
          expiresAt: expiresAt.toISOString(),
          files: storedFiles,
        };

        // Optional server-side private automatic fulfillment API (never exposed to clients)
        const instantPortals = await readInstantPortalsConfig();
        let autoResult: Awaited<ReturnType<typeof tryAutoFulfillInstantBatch>>;

        if (serviceId === 'cibil-score' && batchMeta.payment && isCreditBureauApiConfigured()) {
          const bureauResult = await fetchCreditReportFromDecentro({
            referenceId,
            name: cleanName,
            phone: cleanPhone,
            pan: instantDetails.lookupNumber,
            dob: cleanDob,
            aadhaarNumber: cleanAadhaar,
            email: cleanEmail,
            ...(extraInfo ? { extraInfo } : {}),
          });
          if (bureauResult.ok) {
            autoResult = {
              status: 'completed',
              autoFetchStatus: 'completed',
              autoFetchMessage: 'Official Credit Score PDF generated from authorized bureau API.',
              completed: true,
              resultText: bureauResult.summaryText,
              file: {
                originalName: `Credit-Score-Report-${referenceId}.pdf`,
                mimeType: 'application/pdf',
                buffer: bureauResult.pdfBuffer,
              },
            };
          } else {
            autoResult = {
              autoFetchStatus: 'operator_required',
              autoFetchMessage: bureauResult.message,
              completed: false,
            };
          }
        } else {
          autoResult = await tryAutoFulfillInstantBatch(instantPortals, {
            action: 'fulfill',
            serviceId,
            lookupNumber: instantDetails.lookupNumber,
            ...(extraInfo ? { extraInfo } : {}),
            applicantName: cleanName,
            phone: cleanPhone,
            referenceId,
            ...(batchMeta.portalOtp?.citizenOtp ? { otpCode: batchMeta.portalOtp.citizenOtp } : {}),
            ...(batchMeta.portalOtp?.otpSessionId
              ? { otpSessionId: batchMeta.portalOtp.otpSessionId }
              : {}),
          });
        }

        batchMeta.autoFetchStatus = autoResult.autoFetchStatus;
        if (autoResult.autoFetchMessage) {
          batchMeta.autoFetchMessage = autoResult.autoFetchMessage;
        }

        if (autoResult.otpRequired) {
          batchMeta.portalOtp = {
            required: true,
            promptMessage:
              autoResult.promptMessage ||
              'Portal asked for OTP. Enter OTP sent to your mobile & submit.',
            ...(autoResult.maskedTarget ? { maskedTarget: autoResult.maskedTarget } : {}),
            ...(autoResult.otpSessionId ? { otpSessionId: autoResult.otpSessionId } : {}),
            requestedAt: now.toISOString(),
          };
        } else if (autoResult.completed) {
          let deliveredFileId: string | undefined;
          if (autoResult.file) {
            const fileId = crypto.randomBytes(10).toString('base64url');
            const ext = MIME_TO_EXT[autoResult.file.mimeType];
            const storedName = `${fileId}${ext}`;
            const filePath = resolveInsideUploadRoot(batchId, storedName);
            if (filePath) {
              await fs.writeFile(filePath, autoResult.file.buffer);
              deliveredFileId = fileId;
              batchMeta.files = [
                {
                  fileId,
                  originalName: autoResult.file.originalName,
                  storedName,
                  mimeType: autoResult.file.mimeType,
                  sizeBytes: autoResult.file.buffer.length,
                  slotIndex: 0,
                  isDeliveredResult: true,
                },
                ...batchMeta.files.filter((f) => !f.isDeliveredResult),
              ];
            }
          }
          batchMeta.deliveredResult = {
            ...(autoResult.resultText ? { resultText: autoResult.resultText } : {}),
            ...(deliveredFileId ? { fileId: deliveredFileId } : {}),
            deliveredAt: new Date().toISOString(),
          };
          batchMeta.status = 'completed';
        }

        const metaPath = resolveInsideUploadRoot(batchId, 'meta.json');
        if (!metaPath) throw new Error('Invalid meta path');
        await fs.writeFile(metaPath, JSON.stringify(batchMeta, null, 2), 'utf8');

        let paymentEmailSent = false;
        if (serviceId === 'cibil-score' && batchMeta.email && EMAIL_RE.test(batchMeta.email)) {
          const safeName = escapeHtmlServer(cleanName);
          const safeRef = escapeHtmlServer(referenceId);
          const isUnlockedNow = batchMeta.status === 'completed';
          const mailRes = await sendClientPortalEmail({
            toEmail: batchMeta.email,
            subject: isUnlockedNow
              ? `Payment Confirmed — Credit Score PDF Unlocked (${referenceId})`
              : `Payment Received (${referenceId}) — Credit Score PDF Verification Underway`,
            textBody: isUnlockedNow
              ? `Dear ${cleanName},\n\nPayment of Rs. ${serverFee} (Txn ID: ${txnId}) is confirmed for Reference ID ${referenceId}.\n\nYour Credit Score PDF is now unlocked and ready to download in your Citizen Portal account.\n\n- Dhanya Enterprises e-Seva, Gundlupet`
              : `Dear ${cleanName},\n\nWe received your payment submission of Rs. ${serverFee} (Txn ID: ${txnId}) for Reference ID ${referenceId}.\n\nYour request is now under verification. Once your final Credit Score PDF is uploaded and approved, download will unlock inside your Citizen Portal account.\n\n- Dhanya Enterprises e-Seva, Gundlupet`,
            htmlBody: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;"><div style="background:${isUnlockedNow ? '#065f46' : '#0A1E3D'};color:#fff;padding:18px 22px;"><div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#fde68a;font-weight:bold;">Dhanya Enterprises e-Seva</div><div style="font-size:18px;font-weight:bold;margin-top:4px;">${isUnlockedNow ? 'Payment Confirmed — PDF Unlocked!' : 'Payment Received — Verifying Report'}</div></div><div style="padding:20px;color:#0f172a;font-size:13.5px;line-height:1.55;"><p style="margin-top:0;">Dear <strong>${safeName}</strong>,</p><p>Payment details recorded for Reference ID <strong>${safeRef}</strong>: <strong>₹${serverFee}</strong> (Txn ID: <code>${escapeHtmlServer(txnId)}</code>).</p><p>${isUnlockedNow ? 'Your Credit Score PDF is unlocked and ready to download inside your Citizen Portal account.' : 'Your final Credit Score PDF is being verified. As soon as approved, you will receive an email and your download will unlock automatically.'}</p></div></div>`,
          });
          paymentEmailSent = mailRes.sent;
        }

        res.status(201).json({
          batchId: batchMeta.batchId,
          referenceId: batchMeta.referenceId,
          serviceId: batchMeta.serviceId,
          serviceLabel: batchMeta.serviceLabel,
          amount: serverFee,
          status: batchMeta.status,
          instantDetails: sanitizeInstantDetailsForClient(batchMeta.instantDetails),
          autoFetchStatus: batchMeta.autoFetchStatus,
          ...(batchMeta.autoFetchMessage ? { autoFetchMessage: batchMeta.autoFetchMessage } : {}),
          ...(batchMeta.portalOtp ? { portalOtp: batchMeta.portalOtp } : {}),
          ...(batchMeta.previewResult ? { previewResult: batchMeta.previewResult } : {}),
          ...(batchMeta.deliveredResult ? { deliveredResult: batchMeta.deliveredResult } : {}),
          ...(serviceId === 'cibil-score' ? { emailSent: paymentEmailSent } : {}),
          payment: batchMeta.payment,
          createdAt: batchMeta.createdAt,
          expiresAt: batchMeta.expiresAt,
          files: batchMeta.files.map((f, idx) => ({
            fileId: f.fileId,
            originalName: f.originalName,
            mimeType: f.mimeType,
            sizeBytes: f.sizeBytes,
            slotIndex: typeof f.slotIndex === 'number' ? f.slotIndex : idx,
            ...(f.isDeliveredResult ? { isDeliveredResult: true } : {}),
            ...(f.isPreviewOnly ? { isPreviewOnly: true } : {}),
          })),
        });
      } catch {
        if (!isReusingPreview) {
          await fs.rm(batchDir, { recursive: true, force: true }).catch(() => undefined);
        }
        res.status(500).json({ error: 'Unable to submit print request. Please try again.' });
      }
    }
  );

  app.get(
    '/api/client/submissions/:batchId/file/:fileId',
    requireClient,
    async (req: ClientAuthedRequest, res: Response) => {
      const ownerNorm = req.verifiedClient?.userIdNormalized;
      const batchId = String(req.params.batchId || '');
      const fileId = String(req.params.fileId || '');

      if (!ownerNorm || !BATCH_ID_RE.test(batchId) || !FILE_ID_RE.test(fileId)) {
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
        if ((meta.clientUserId || '').toLowerCase() !== ownerNorm) {
          res.status(403).send('Forbidden');
          return;
        }
        const fileMeta = meta.files.find((f) => f.fileId === fileId);
        if (!fileMeta) {
          res.status(404).send('File not found');
          return;
        }
        // Preview-only files may ONLY be viewed inline inside watermark frame, never downloaded clean
        if (fileMeta.isPreviewOnly && req.query.preview !== '1') {
          res.status(403).send('Preview is watermarked. Complete payment to download.');
          return;
        }
        // Delivered clean results require completed payment + completed status
        if (
          fileMeta.isDeliveredResult &&
          (meta.status !== 'completed' ||
            (meta.serviceId === 'cibil-score' && !meta.payment))
        ) {
          res.status(403).send('Complete payment to unlock download.');
          return;
        }
        const filePath = resolveInsideUploadRoot(batchId, fileMeta.storedName);
        if (!filePath) {
          res.status(404).send('Not found');
          return;
        }

        const ext = MIME_TO_EXT[fileMeta.mimeType];
        const safeName = sanitizeAsciiDownloadName(fileMeta.originalName, ext);
        const disposition =
          fileMeta.isPreviewOnly || req.query.inline === '1' ? 'inline' : 'attachment';
        res.setHeader('Content-Type', fileMeta.mimeType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader('Content-Disposition', `${disposition}; filename="${safeName}"`);
        res.sendFile(filePath);
      } catch {
        res.status(404).send('File not found');
      }
    }
  );

  // Non-secret Credit Bureau API readiness indicator for Citizen Portal
  app.get('/api/client/credit-bureau/status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ apiConfigured: isCreditBureauApiConfigured() });
  });

  // Real Email / SMS OTP send & verify for Credit Score Form CR-100
  app.post(
    '/api/client/cibil/otp/send',
    requireClient,
    async (req: ClientAuthedRequest, res: Response) => {
      const clientIp = req.ip || 'unknown';
      if (!checkClientAuthRateLimit(clientIp)) {
        res.status(429).json({ error: 'Too many OTP requests. Please wait a few minutes.' });
        return;
      }

      const rawChannel = req.body?.channel === 'mobile' ? 'mobile' : 'email';
      const cleanEmail =
        typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 160) : '';
      const cleanPhone = normalizeTenDigitPhone(req.body?.mobile);

      const smsActive = await isSmsOtpEffectivelyActive();
      let actualChannel: OtpChannel = rawChannel;
      let smsPausedNotice = false;

      if (rawChannel === 'mobile' && !smsActive) {
        if (!isEmailOtpConfigured()) {
          res.status(503).json({
            error: 'SMS OTP is currently paused and Email OTP is not configured.',
          });
          return;
        }
        actualChannel = 'email';
        smsPausedNotice = true;
      }

      if (actualChannel === 'email' && !EMAIL_RE.test(cleanEmail)) {
        res.status(400).json({ error: 'Please enter a valid Email ID first.' });
        return;
      }
      if (actualChannel === 'mobile' && cleanPhone.length !== 10) {
        res.status(400).json({ error: 'Please enter a valid 10-digit mobile number first.' });
        return;
      }

      try {
        const sent = await createAndSendOtpChallenge({
          purpose: 'cibil_verify',
          channel: actualChannel,
          target: actualChannel === 'email' ? cleanEmail : cleanPhone,
          userIdNormalized: req.verifiedClient?.userIdNormalized,
          emailSubjectLabel: 'Credit Score Verification OTP',
        });
        res.setHeader('Cache-Control', 'private, no-store');
        res.json({
          ...sent,
          channel: actualChannel,
          smsPausedNotice,
        });
      } catch (err) {
        const status =
          err instanceof Error && err.name === 'OtpProviderMissingError'
            ? 503
            : err instanceof Error &&
              (err.name === 'OtpCooldownError' || err.name === 'OtpRateLimitError')
            ? 429
            : 500;
        res.status(status).json({
          error: err instanceof Error ? err.message : 'Unable to send OTP right now.',
        });
      }
    }
  );

  app.post(
    '/api/client/cibil/otp/verify',
    requireClient,
    async (req: ClientAuthedRequest, res: Response) => {
      const clientIp = req.ip || 'unknown';
      if (!checkClientAuthRateLimit(clientIp)) {
        res.status(429).json({ error: 'Too many OTP attempts. Please try again shortly.' });
        return;
      }

      const challengeId =
        typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
      if (!challengeId || !code) {
        res.status(400).json({ error: 'Challenge ID and 6-digit OTP code are required.' });
        return;
      }

      try {
        const verifiedChallenge = verifyOtpChallengeCode(challengeId, code);
        if (
          verifiedChallenge.purpose !== 'cibil_verify' ||
          (verifiedChallenge.userIdNormalized &&
            verifiedChallenge.userIdNormalized !== req.verifiedClient?.userIdNormalized)
        ) {
          res.status(403).json({ error: 'Invalid OTP challenge.' });
          return;
        }
        const verificationToken = issueOtpProofToken(verifiedChallenge);
        res.setHeader('Cache-Control', 'private, no-store');
        res.json({
          verified: true,
          channel: verifiedChallenge.channel,
          target: verifiedChallenge.target,
          verificationToken,
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Invalid or expired OTP.',
        });
      }
    }
  );

  // ---------------- WEBSITE VISITOR COUNTER API ----------------

  app.get('/api/stats/visitors', async (_req: Request, res: Response) => {
    try {
      const stats = await readVisitorStats();
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        totalVisits: stats.totalVisits,
        todayVisits: stats.todayVisits,
        todayDate: stats.todayDate,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load visitor count.' });
    }
  });

  app.post('/api/stats/visitors/hit', async (req: Request, res: Response) => {
    try {
      const ipKey = getClientIpKey(req);
      const nowMs = Date.now();
      // Clean stale IP cooldown entries periodically
      if (visitorIpCooldown.size > 2000) {
        for (const [k, ts] of visitorIpCooldown.entries()) {
          if (nowMs - ts > 60_000) visitorIpCooldown.delete(k);
        }
      }
      const shouldIncrement = true;
      visitorIpCooldown.set(ipKey, nowMs);

      let resultStats: StoredVisitorStats = await readVisitorStats();

      if (shouldIncrement) {
        visitorIpCooldown.set(ipKey, nowMs);
        const task = visitorWriteChain.then(async () => {
          const current = await readVisitorStats();
          const updated: StoredVisitorStats = {
            totalVisits: current.totalVisits + 1,
            todayVisits: current.todayVisits + 1,
            todayDate: getIstDateKey(),
            updatedAt: new Date().toISOString(),
          };
          await writeVisitorStatsAtomic(updated);
          resultStats = updated;
        });
        visitorWriteChain = task.catch(() => undefined);
        await task;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        totalVisits: resultStats.totalVisits,
        todayVisits: resultStats.todayVisits,
        todayDate: resultStats.todayDate,
      });
    } catch {
      res.status(500).json({ error: 'Unable to update visitor count.' });
    }
  });

  // ---------------- AI CITIZEN ASSISTANT API (GEMINI INTERACTIONS) ----------------
  const aiRateMap = new Map<string, { count: number; resetAt: number }>();

  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    const ipKey = getClientIpKey(req);
    const nowMs = Date.now();
    const bucket = aiRateMap.get(ipKey);
    if (!bucket || nowMs > bucket.resetAt) {
      aiRateMap.set(ipKey, { count: 1, resetAt: nowMs + 60_000 });
    } else if (bucket.count >= 20) {
      res.status(429).json({
        error: 'Too many messages. Please wait a minute and try again.',
      });
      return;
    } else {
      bucket.count += 1;
    }
    if (aiRateMap.size > 2000) {
      for (const [k, v] of aiRateMap.entries()) {
        if (nowMs > v.resetAt) aiRateMap.delete(k);
      }
    }

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'AI Assistant is not configured yet. Please contact support@dhanyaenterprises.co.in.',
      });
      return;
    }

    const body = (req.body || {}) as {
      message?: unknown;
      lang?: unknown;
      history?: unknown;
    };
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 600) : '';
    const lang = body.lang === 'en' ? 'en' : 'kn';
    if (!message) {
      res.status(400).json({ error: 'Please enter a message.' });
      return;
    }

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const formattedHistory = rawHistory
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const e = entry as { role?: unknown; text?: unknown };
        const role = e.role === 'assistant' ? 'Assistant' : 'Citizen';
        const text = typeof e.text === 'string' ? e.text.trim().slice(0, 450) : '';
        return text ? `${role}: ${text}` : null;
      })
      .filter((line): line is string => Boolean(line))
      .join('\n');

    const promptInput = formattedHistory
      ? `Previous conversation:\n${formattedHistory}\n\nLatest question from Citizen:\n${message}`
      : message;

    const systemInstruction = `You are the official AI Smart Assistant for Dhanya Enterprises (ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್), an authorized citizen services center in Gundlupet, Chamarajanagar, Karnataka.
Respond in ${lang === 'kn' ? 'clear, natural, polite Kannada (using English terms only for acronyms like GST, PAN, ITR, RTC, EC, AEPS, UPI, and emails)' : 'clear, concise, polite English'}.
Keep every answer short (2–5 sentences or compact bullet points) and genuinely helpful.

Official Office Details:
- Name: ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ (Dhanya Enterprises)
- Address: ಊಟಿ-ಮೈಸೂರು ಮುಖ್ಯ ರಸ್ತೆ, ಕೆಎಸ್‌ಆರ್‌ಟಿಸಿ ಬಸ್ ನಿಲ್ದಾಣದ ಎದುರು, ರಾಮಸ್ವಾಮಿ ಕ್ಲಿನಿಕ್ ಹತ್ತಿರ, ಗುಂಡ್ಲುಪೇಟೆ - 571111
- Phone: 08229-450417 | WhatsApp: 8971691220
- Hours: Mon–Sat 9:00 AM – 8:30 PM | Sun 9:00 AM – 2:00 PM
- Main Email: info@dhanyaenterprises.co.in
- Support Email: support@dhanyaenterprises.co.in

Official Departments (48+ Services):
- DEPT-01 Government & e-Seva (19 services: GST, ITR, MSME, PAN Card, Passport, Voter ID, Ration Card, etc.) — info@dhanyaenterprises.co.in
- DEPT-02 Travels Tickets Booking (7 services: Train, Flight, Bus, Hotel Rooms, Cab Booking, Visa) — travels@dhanyaenterprises.co.in
- DEPT-03 Insurance Services (3 services: Health, General, Vehicle Insurance & Renewal) — insurance@dhanyaenterprises.co.in
- DEPT-04 Banking & Financial Services (9 services: AEPS Cash Withdrawal, Money Transfer, Mini-ATM, Loans) — accounts@dhanyaenterprises.co.in
- DEPT-05 Certificates & Land Records (10 services: Caste & Income, Bhoomi RTC/Pahani, Mutation MR, EC, e-Khata) — support@dhanyaenterprises.co.in

To apply online, tell citizens to open the relevant Department folder on the website, click their service, and sign in or register via Citizen Login. Never invent fees, guaranteed government approval dates, or unofficial links. If asked about anything unrelated to Dhanya Enterprises or citizen services, politely guide them back.`;

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: promptInput,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const reply = (interaction.output_text || '').trim();
      if (!reply) {
        res.status(502).json({ error: 'Unable to generate a response right now. Please try again.' });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({ reply });
    } catch (err: unknown) {
      const errObj = err as { status?: number; message?: string };
      const status = errObj?.status;
      if (status === 429) {
        res.status(429).json({
          error: 'AI service is busy right now. Please try again shortly.',
        });
        return;
      }
      console.error('Assistant chat error:', errObj?.message || err);
      res.status(502).json({
        error: 'Unable to reach AI Assistant right now. Please call 08229-450417 or email support@dhanyaenterprises.co.in.',
      });
    }
  });

  // ---------------- CUSTOMER REVIEWS API ----------------

  app.get('/api/reviews', async (_req: Request, res: Response) => {
    try {
      const reviews = await readReviewsStore();
      const sorted = [...reviews].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      const totalCount = sorted.length;
      const averageRating =
        totalCount > 0
          ? Number(
              (sorted.reduce((sum, r) => sum + r.rating, 0) / totalCount).toFixed(1)
            )
          : 0;
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        reviews: sorted.slice(0, 60),
        averageRating,
        totalCount,
      });
    } catch {
      res.status(500).json({ error: 'Unable to load customer reviews.' });
    }
  });

  app.post('/api/reviews', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkReviewRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many review submissions from this device. Please try again later.',
      });
      return;
    }

    const reviewerName = sanitizeReviewText(req.body?.reviewerName, 60);
    const village = sanitizeReviewText(req.body?.village, 60);
    const serviceUsed = sanitizeReviewText(req.body?.serviceUsed, 90);
    const comment = sanitizeReviewText(req.body?.comment, 400);
    const rawRating = Number(req.body?.rating);

    if (reviewerName.length < 2) {
      res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
      return;
    }
    if (village.length < 2) {
      res.status(400).json({ error: 'Please enter your village or town name.' });
      return;
    }
    if (serviceUsed.length < 2) {
      res.status(400).json({ error: 'Please select the service you used.' });
      return;
    }
    if (!Number.isInteger(rawRating) || rawRating < 1 || rawRating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }
    if (comment.length < 8) {
      res.status(400).json({
        error: 'Please write a short review (at least 8 characters).',
      });
      return;
    }

    try {
      const existing = await readReviewsStore();
      const newReview: StoredReviewItem = {
        reviewId: crypto.randomBytes(9).toString('base64url'),
        reviewerName,
        village,
        serviceUsed,
        rating: rawRating,
        comment,
        createdAt: new Date().toISOString(),
      };
      const updated = [newReview, ...existing].slice(0, 200);
      await writeReviewsStore(updated);

      const totalCount = updated.length;
      const averageRating = Number(
        (updated.reduce((sum, r) => sum + r.rating, 0) / totalCount).toFixed(1)
      );

      res.status(201).json({
        review: newReview,
        averageRating,
        totalCount,
      });
    } catch {
      res.status(500).json({ error: 'Unable to save review right now.' });
    }
  });

  app.delete(
    '/api/admin/reviews/:reviewId',
    requireAdmin,
    async (req: Request, res: Response) => {
      const reviewId = String(req.params.reviewId || '');
      if (!REVIEW_ID_RE.test(reviewId)) {
        res.status(404).json({ error: 'Review not found.' });
        return;
      }

      try {
        const existing = await readReviewsStore();
        const filtered = existing.filter((r) => r.reviewId !== reviewId);
        if (filtered.length === existing.length) {
          res.status(404).json({ error: 'Review not found.' });
          return;
        }
        await writeReviewsStore(filtered);
        res.json({ deleted: true, reviewId });
      } catch {
        res.status(500).json({ error: 'Failed to delete review.' });
      }
    }
  );

  // Google Play Store Trusted Web Activity (TWA) Digital Asset Links endpoint
  app.get('/.well-known/assetlinks.json', (_req: Request, res: Response) => {
    const packageName = (
      process.env.PLAY_PACKAGE_NAME || 'in.co.dhanyaenterprises.app'
    ).trim();
    const rawFingerprints = (process.env.PLAY_SHA256_CERT_FINGERPRINT || '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^[0-9A-Fa-f:]{40,120}$/.test(s));

    const payload =
      rawFingerprints.length > 0
        ? [
            {
              relation: ['delegate_permission/common.handle_all_urls'],
              target: {
                namespace: 'android_app',
                package_name: packageName,
                sha256_cert_fingerprints: rawFingerprints,
              },
            },
          ]
        : [];

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.json(payload);
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
const cspNonce = typeof document !== "undefined" ? document.querySelector("meta[property=csp-nonce]")?.nonce : undefined;
if (typeof document !== "undefined") {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (cspNonce) style.setAttribute("nonce", cspNonce);
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay {
  constructor() {}
  close() {}
}
`);
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Dhanya Enterprises server running on port ${PORT}`);
  });
}

void createApp();
