import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Phone,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  INSTANT_PRINT_DEFAULTS,
  INSTANT_PRINT_SERVICES,
  InstantServiceKey,
  Language,
  SERVICES,
} from '../data/servicesData';
import { auth, googleProvider } from '../firebase';
import {
  deleteApplicationInCloud,
  getPortalConfigFromCloud,
  listAllApplicationsForAdmin,
  listAllCitizenProfilesForAdmin,
  savePortalConfigToCloud,
  subscribeToAdminApplicationsInCloud,
  subscribeToAdminCitizenProfilesInCloud,
  updateApplicationStatusInCloud,
} from '../utils/cloudPortalStore';
import { WhatsAppIcon } from './SocialLinks';
import { PhotoStudioDesk } from './PhotoStudioDesk';
import { ServiceVideoStudio } from './ServiceVideoStudio';
import { SocialPosterStudio } from './SocialPosterStudio';
import { SmartPaytmQr } from './SmartPaytmQr';
import { extractUpiFromQrDataUrl, normalizeQrImageToPng } from '../utils/upiQr';

const OWNER_CLOUD_EMAIL = 'manuberambadi@gmail.com';

type BatchStatus = 'pending' | 'completed';

interface AdminFileItem {
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  slotIndex: number;
  isDeliveredResult?: boolean;
  isPreviewOnly?: boolean;
}

interface AdminBatchItem {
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
  panDetails?: {
    applicationType: 'new' | 'correction';
    dob?: string;
    fatherName?: string;
    existingPan?: string;
    correctionDetails?: string;
  };
  instantDetails?: {
    serviceKey: InstantServiceKey;
    lookupNumber: string;
    extraInfo?: string;
    dob?: string;
    aadhaarNumber?: string;
    email?: string;
    creditConsent?: boolean;
  };
  portalOtp?: {
    required: boolean;
    promptMessage?: string;
    maskedTarget?: string;
    otpSessionId?: string;
    citizenOtp?: string;
    requestedAt?: string;
    submittedAt?: string;
  };
  autoFetchStatus?: string;
  autoFetchMessage?: string;
  previewResult?: {
    summaryText?: string;
    fileId?: string;
    generatedAt: string;
  };
  deliveredResult?: {
    resultText?: string;
    fileId?: string;
    deliveredAt: string;
  };
  payment?: {
    method: 'paytm_qr' | 'paytm_swipe' | 'razorpay' | 'cashfree';
    amount: number;
    transactionId: string;
    status: 'submitted' | 'verified';
    paidAt: string;
  };
  status: BatchStatus;
  createdAt: string;
  expiresAt: string;
  files: AdminFileItem[];
}

interface AdminClientAccount {
  clientId: string;
  userId: string;
  name: string;
  phone: string;
  email: string;
  createdAt: string;
  isCloudSynced?: boolean;
}

interface AdminPortalProps {
  lang: Language;
  onToggleLang: (next: Language) => void;
  onBackHome: () => void;
}

const COLUMN_COUNT = 6;
const ADMIN_BIO_HINT_KEY = 'dhanya_admin_bio_enrolled_v1';

function base64UrlToUint8Array(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((base64url.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function bufferToBase64Url(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function bufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function detectOwnerDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Owner Device';
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'Android Phone (Fingerprint)';
  if (/iPhone|iPad/i.test(ua)) return 'iPhone / iPad (Face ID / Touch ID)';
  if (/Windows/i.test(ua)) return 'Windows PC (Windows Hello)';
  if (/Macintosh|Mac OS/i.test(ua)) return 'Mac (Touch ID)';
  return 'Owner Browser Device';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function mapFilesToSixColumns(files: AdminFileItem[]): Array<AdminFileItem | null> {
  const columns: Array<AdminFileItem | null> = Array(COLUMN_COUNT).fill(null);
  const leftovers: AdminFileItem[] = [];

  for (const file of files) {
    const idx =
      typeof file.slotIndex === 'number' &&
      file.slotIndex >= 0 &&
      file.slotIndex < COLUMN_COUNT
        ? file.slotIndex
        : -1;
    if (idx >= 0 && !columns[idx]) {
      columns[idx] = file;
    } else {
      leftovers.push(file);
    }
  }

  let cursor = 0;
  for (const file of leftovers) {
    while (cursor < COLUMN_COUNT && columns[cursor] !== null) {
      cursor += 1;
    }
    if (cursor < COLUMN_COUNT) {
      columns[cursor] = file;
      cursor += 1;
    }
  }
  return columns;
}

interface ProtectedThumbProps {
  token: string;
  batchId: string;
  file: AdminFileItem;
  onPreview: (file: AdminFileItem, blobUrl: string | null) => void;
  onDownload: (batchId: string, file: AdminFileItem) => void;
  lang: Language;
}

function ProtectedAdminDocCell({
  token,
  batchId,
  file,
  onPreview,
  onDownload,
  lang,
}: ProtectedThumbProps) {
  const isCloudMetadataOnly = file.fileId.startsWith('cloud-meta-');
  const isImage = !isCloudMetadataOnly && file.mimeType.startsWith('image/');
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [loadingThumb, setLoadingThumb] = useState(isImage);

  useEffect(() => {
    if (!isImage || isCloudMetadataOnly) {
      setLoadingThumb(false);
      return;
    }
    let active = true;
    let createdUrl: string | null = null;
    setLoadingThumb(true);

    fetch(
      `/api/admin/batches/${encodeURIComponent(batchId)}/file/${encodeURIComponent(
        file.fileId
      )}?inline=1`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    )
      .then((res) => (res.ok ? res.blob() : null))
      .then((blob) => {
        if (!active || !blob) return;
        createdUrl = URL.createObjectURL(blob);
        setThumbUrl(createdUrl);
      })
      .catch(() => {
        // leave fallback icon
      })
      .finally(() => {
        if (active) setLoadingThumb(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [token, batchId, file.fileId, isImage, isCloudMetadataOnly]);

  if (isCloudMetadataOnly) {
    return (
      <div className="rounded-xl border border-blue-200 bg-[#F3F8FF] p-2.5 flex flex-col justify-between gap-2 h-full">
        <div className="w-full rounded-lg border border-blue-200 bg-white h-20 flex flex-col items-center justify-center gap-1 text-[#002970]">
          <Cloud className="w-5 h-5" aria-hidden="true" />
          <span className="text-[10px] font-bold">
            {lang === 'kn' ? 'ಕ್ಲೌಡ್ ದಾಖಲೆ' : 'Cloud Record'}
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-bold text-slate-900 truncate" title={file.originalName}>
            {file.originalName}
          </p>
          <p className="text-[10px] text-slate-500">
            {lang === 'kn' ? 'ಹೆಸರು ಉಳಿಸಲಾಗಿದೆ' : 'Metadata synced'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2 flex flex-col justify-between gap-2 h-full">
      <button
        type="button"
        onClick={() => onPreview(file, thumbUrl)}
        className="w-full rounded-lg overflow-hidden border border-slate-200 bg-[#F3F6FA] h-24 flex items-center justify-center cursor-pointer relative group"
      >
        {isImage ? (
          loadingThumb ? (
            <Loader2 className="w-5 h-5 animate-spin text-blue-900" aria-hidden="true" />
          ) : thumbUrl ? (
            <img
              src={thumbUrl}
              alt={file.originalName}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
            />
          ) : (
            <FileText className="w-6 h-6 text-slate-400" aria-hidden="true" />
          )
        ) : (
          <div className="flex flex-col items-center gap-1 text-blue-900">
            <FileText className="w-6 h-6" aria-hidden="true" />
            <span className="text-[10px] font-mono font-bold">PDF</span>
          </div>
        )}
      </button>

      <div className="min-w-0">
        <p className="text-[11px] font-bold text-slate-900 truncate" title={file.originalName}>
          {file.originalName}
        </p>
        <p className="text-[10px] font-mono text-slate-500 tabular-nums">
          {formatBytes(file.sizeBytes)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onPreview(file, thumbUrl)}
          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-bold text-slate-800 bg-[#F3F6FA] hover:bg-slate-200 border border-slate-200 rounded-lg cursor-pointer transition-colors"
        >
          <Eye className="w-3 h-3" aria-hidden="true" />
          <span>{lang === 'kn' ? 'ನೋಡಿ' : 'View'}</span>
        </button>
        <button
          type="button"
          onClick={() => onDownload(batchId, file)}
          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 text-[11px] font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg cursor-pointer transition-colors"
        >
          <Download className="w-3 h-3" aria-hidden="true" />
          <span>{lang === 'kn' ? 'ಸೇವ್' : 'Save'}</span>
        </button>
      </div>
    </div>
  );
}

export function AdminPortal({
  lang,
  onToggleLang,
  onBackHome,
}: AdminPortalProps) {
  // Admin Bearer token is intentionally stored strictly in React memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [usingEnvPasscode, setUsingEnvPasscode] = useState(false);
  const [twoFactorRequired, setTwoFactorRequired] = useState(false);
  const [maskedOwnerEmail, setMaskedOwnerEmail] = useState<string | undefined>(undefined);

  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [setupOwnerEmail, setSetupOwnerEmail] = useState('');
  const [setupChallengeId, setSetupChallengeId] = useState<string | null>(null);
  const [setupOtpCode, setSetupOtpCode] = useState('');

  // Login Step 2 (Owner Email OTP when configured)
  const [ownerOtpStep, setOwnerOtpStep] = useState(false);
  const [adminPreAuthToken, setAdminPreAuthToken] = useState<string | null>(null);
  const [ownerChallengeId, setOwnerChallengeId] = useState<string | null>(null);
  const [ownerOtpCode, setOwnerOtpCode] = useState('');
  const [ownerOtpCooldown, setOwnerOtpCooldown] = useState(0);

  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);

  // Owner WebAuthn Biometric (Fingerprint / Face ID / Windows Hello)
  const [bioPlatformAvailable, setBioPlatformAvailable] = useState(false);
  const [bioEnrolled, setBioEnrolled] = useState(false);
  const [bioDeviceCount, setBioDeviceCount] = useState(0);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioStatusMsg, setBioStatusMsg] = useState<string | null>(null);
  const [bioStatusErr, setBioStatusErr] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    'documents' | 'clients' | 'panSettings' | 'photoStudio' | 'socialPoster' | 'videoStudio'
  >('documents');
  const [batches, setBatches] = useState<AdminBatchItem[]>([]);
  const [clientsList, setClientsList] = useState<AdminClientAccount[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | BatchStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [cloudAdminEmail, setCloudAdminEmail] = useState<string | null>(null);
  const [cloudSyncBusy, setCloudSyncBusy] = useState(false);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);

  // PAN Fees, Photo Studio Fees, Agent Portal URL & Paytm QR Scanner Config
  const [newPanFee, setNewPanFee] = useState('200');
  const [correctionPanFee, setCorrectionPanFee] = useState('200');
  const [photoDigitalFee, setPhotoDigitalFee] = useState('20');
  const [photoPrintFee, setPhotoPrintFee] = useState('50');
  const [otherServiceDefaultFee, setOtherServiceDefaultFee] = useState('0');
  const [serviceFeesMap, setServiceFeesMap] = useState<Record<string, number>>({});
  const [feeServicePicker, setFeeServicePicker] = useState<string>(SERVICES[0]?.id || 'rtc');
  const [feeServiceAmountInput, setFeeServiceAmountInput] = useState('');
  const [upiIdInput, setUpiIdInput] = useState('');
  const [merchantNameInput, setMerchantNameInput] = useState('Dhanya Enterprises');
  const [agentPanPortalUrl, setAgentPanPortalUrl] = useState(
    'https://ruraleservices.com/agent/register_pan'
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [hasQrImage, setHasQrImage] = useState(false);
  const [qrUpdatedAt, setQrUpdatedAt] = useState<string | null>(null);
  const [pendingQrBase64, setPendingQrBase64] = useState<string | null>(null);
  const [pendingQrType, setPendingQrType] = useState<string | null>(null);
  const [pendingQrPreview, setPendingQrPreview] = useState<string | null>(null);
  const [savingPanConfig, setSavingPanConfig] = useState(false);
  const [panConfigMsg, setPanConfigMsg] = useState<string | null>(null);
  const [panConfigErr, setPanConfigErr] = useState<string | null>(null);
  const [qrAutoExtractMissing, setQrAutoExtractMissing] = useState(false);

  // Admin-only Private Print Portals & Auto-API Webhook state (NEVER exposed to citizens)
  const [rationPortalUrl, setRationPortalUrl] = useState('https://ahara.karnataka.gov.in/Home/EServices');
  const [voterPortalUrl, setVoterPortalUrl] = useState('https://voters.eci.gov.in/');
  const [panFindPortalUrl, setPanFindPortalUrl] = useState(
    'https://eportal.incometax.gov.in/iec/foservices/#/pre-login/verifyYourPAN'
  );
  const [birthPortalUrl, setBirthPortalUrl] = useState('https://ejanma.karnataka.gov.in/');
  const [deathPortalUrl, setDeathPortalUrl] = useState('https://ejanma.karnataka.gov.in/');
  const [cibilPortalUrl, setCibilPortalUrl] = useState('https://cir.crifhighmark.com/free-credit-report/freeflow');
  const [rtcPortalUrl, setRtcPortalUrl] = useState('https://landrecords.karnataka.gov.in/Service2/');
  const [ecPortalUrl, setEcPortalUrl] = useState('https://kaveri.karnataka.gov.in/');
  const [mrPortalUrl, setMrPortalUrl] = useState('https://landrecords.karnataka.gov.in/Service2/');
  const [abhaPortalUrl, setAbhaPortalUrl] = useState('https://abha.abdm.gov.in/abha/v3/');
  const [autoFulfillWebhookUrl, setAutoFulfillWebhookUrl] = useState('');
  const [autoFulfillApiKeyInput, setAutoFulfillApiKeyInput] = useState('');
  const [hasAutoFulfillApiKey, setHasAutoFulfillApiKey] = useState(false);
  const [relayOnline, setRelayOnline] = useState(false);
  const [lastRelayPollAt, setLastRelayPollAt] = useState<string | null>(null);
  const [downloadingRelayScript, setDownloadingRelayScript] = useState(false);
  const [savingInstantPortals, setSavingInstantPortals] = useState(false);
  const [instantPortalsMsg, setInstantPortalsMsg] = useState<string | null>(null);
  const [instantPortalsErr, setInstantPortalsErr] = useState<string | null>(null);

  // Per-batch 1-click citizen delivery, watermarked preview & portal OTP request state
  const [deliverResultTextMap, setDeliverResultTextMap] = useState<Record<string, string>>({});
  const [deliverFileMap, setDeliverFileMap] = useState<Record<string, File | null>>({});
  const [deliveringBatchId, setDeliveringBatchId] = useState<string | null>(null);
  const [deliverErrMap, setDeliverErrMap] = useState<Record<string, string>>({});
  const [previewSummaryMap, setPreviewSummaryMap] = useState<Record<string, string>>({});
  const [previewFileMap, setPreviewFileMap] = useState<Record<string, File | null>>({});
  const [deliveringPreviewBatchId, setDeliveringPreviewBatchId] = useState<string | null>(null);
  const [requestingOtpBatchId, setRequestingOtpBatchId] = useState<string | null>(null);

  const [previewModal, setPreviewModal] = useState<{
    batchId: string;
    file: AdminFileItem;
    blobUrl: string | null;
  } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setOwnerOtpCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    setStatusLoading(true);
    Promise.all([
      fetch('/api/admin/status').then(
        (res) =>
          res.json() as Promise<{
            configured: boolean;
            usingEnv?: boolean;
            twoFactorRequired?: boolean;
            maskedOwnerEmail?: string;
          }>
      ),
      fetch('/api/admin/biometric/status')
        .then((res) =>
          res.ok
            ? (res.json() as Promise<{ enrolled?: boolean; deviceCount?: number }>)
            : { enrolled: false, deviceCount: 0 }
        )
        .catch(() => ({ enrolled: false, deviceCount: 0 })),
      typeof window !== 'undefined' &&
      window.PublicKeyCredential &&
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
        ? window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().catch(() => false)
        : Promise.resolve(false),
    ])
      .then(([data, bioData, platformOk]) => {
        if (active) {
          setConfigured(Boolean(data.configured));
          setUsingEnvPasscode(Boolean(data.usingEnv));
          setTwoFactorRequired(Boolean(data.twoFactorRequired));
          setMaskedOwnerEmail(data.maskedOwnerEmail);
          setBioEnrolled(Boolean(bioData?.enrolled));
          setBioDeviceCount(Number(bioData?.deviceCount || 0));
          setBioPlatformAvailable(Boolean(platformOk) || typeof window.PublicKeyCredential !== 'undefined');
        }
      })
      .catch(() => {
        if (active) setConfigured(true);
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (
        user &&
        user.emailVerified &&
        user.email?.toLowerCase() === OWNER_CLOUD_EMAIL
      ) {
        setCloudAdminEmail(user.email.toLowerCase());
      } else {
        setCloudAdminEmail(null);
      }
    });
    return () => unsub();
  }, []);

  const handleConnectCloudAdmin = async () => {
    setCloudSyncError(null);
    setCloudSyncBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const email = cred.user.email?.toLowerCase() || '';
      if (!cred.user.emailVerified || email !== OWNER_CLOUD_EMAIL) {
        await signOut(auth).catch(() => undefined);
        setCloudSyncError(
          lang === 'kn'
            ? `ಕೇವಲ ಮಾಲೀಕರ Gmail (${OWNER_CLOUD_EMAIL}) ಮಾತ್ರ ಕ್ಲೌಡ್ ಸಿಂಕ್‌ಗೆ ಅನುಮತಿಸಲಾಗಿದೆ.`
            : `Only the owner Gmail (${OWNER_CLOUD_EMAIL}) is authorized for Cloud Sync.`
        );
        return;
      }
      setCloudAdminEmail(email);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setCloudSyncError(
        msg.includes('unauthorized-domain')
          ? lang === 'kn'
            ? 'ಈ ವೆಬ್‌ಸೈಟ್ ಡೊಮೇನ್ ಅನ್ನು Firebase Console -> Authentication -> Authorized domains ನಲ್ಲಿ ಸೇರಿಸಬೇಕು.'
            : 'Please add this domain to Firebase Console -> Authentication -> Authorized domains.'
          : msg.includes('popup-blocked') || msg.includes('cancelled-popup-request')
          ? lang === 'kn'
            ? 'ಬ್ರೌಸರ್ Google ಪಾಪ್-ಅಪ್ ಅನ್ನು ತಡೆದಿದೆ. ದಯವಿಟ್ಟು Pop-ups ಅನುಮತಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.'
            : 'Browser blocked the Google sign-in popup. Allow popups and try again.'
          : lang === 'kn'
          ? `Google ಕ್ಲೌಡ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ${msg ? ` (${msg})` : ''}. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.`
          : `Could not connect Google Cloud Sync${msg ? ` (${msg})` : ''}. Please try again.`
      );
    } finally {
      setCloudSyncBusy(false);
    }
  };

  const handleDisconnectCloudAdmin = async () => {
    await signOut(auth).catch(() => undefined);
    setCloudAdminEmail(null);
  };

  const fetchBatches = useCallback(async (token: string) => {
    setLoadingBatches(true);
    setBatchError(null);
    try {
      const isCloudAdmin = Boolean(cloudAdminEmail);
      let cloudWarning: string | null = null;
      const [batchRes, clientsRes, panRes, instantPortalsRes, cloudApps, cloudProfiles, cloudConfig] =
        await Promise.all([
          fetch('/api/admin/batches', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/admin/clients', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/pan-portal/config'),
          fetch('/api/admin/instant-portals', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          isCloudAdmin
            ? listAllApplicationsForAdmin().catch((err: unknown) => {
                const reason = err instanceof Error ? err.message : '';
                cloudWarning =
                  lang === 'kn'
                    ? `Cloud ಅರ್ಜಿಗಳನ್ನು ತರಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ${reason ? `: ${reason}` : ' — Google Cloud ಮರು-ಸಂಪರ್ಕಿಸಿ.'}`
                    : `Could not read Cloud applications${reason ? `: ${reason}` : ' — please reconnect Google Cloud Sync.'}`;
                return [];
              })
            : Promise.resolve([]),
          isCloudAdmin
            ? listAllCitizenProfilesForAdmin().catch((err: unknown) => {
                const reason = err instanceof Error ? err.message : '';
                cloudWarning =
                  lang === 'kn'
                    ? `Cloud ನಾಗರಿಕ ಖಾತೆಗಳನ್ನು ತರಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ${reason ? `: ${reason}` : ' — Google Cloud ಮರು-ಸಂಪರ್ಕಿಸಿ.'}`
                    : `Could not read Cloud citizen profiles${reason ? `: ${reason}` : ' — please reconnect Google Cloud Sync.'}`;
                return [];
              })
            : Promise.resolve([]),
          getPortalConfigFromCloud().catch(() => null),
        ]);
      setCloudSyncError(cloudWarning);
      if (batchRes.status === 401 || clientsRes.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!batchRes.ok) {
        throw new Error('Failed to load');
      }
      const batchData = (await batchRes.json()) as { batches: AdminBatchItem[] };
      const serverBatches = Array.isArray(batchData.batches) ? batchData.batches : [];
      const mergedBatchMap = new Map<string, AdminBatchItem>();
      for (const b of serverBatches) {
        mergedBatchMap.set(b.batchId, b);
      }
      for (const ca of cloudApps) {
        const existing = mergedBatchMap.get(ca.batchId);
        if (existing) {
          if (ca.status === 'completed' && existing.status !== 'completed') {
            mergedBatchMap.set(ca.batchId, { ...existing, status: 'completed' });
          } else if (
            isCloudAdmin &&
            existing.status === 'completed' &&
            ca.status !== 'completed'
          ) {
            void updateApplicationStatusInCloud(ca.batchId, 'completed').catch(() => undefined);
          }
          continue;
        }
        mergedBatchMap.set(ca.batchId, {
          batchId: ca.batchId,
          referenceId: ca.referenceId,
          clientUserId: ca.clientUserId || undefined,
          name: ca.name,
          phone: ca.phone,
          email: ca.email || undefined,
          serviceId: ca.serviceId,
          serviceLabel: ca.serviceLabel,
          village: ca.village,
          notes: ca.notes,
          ...(ca.applicationType === 'new' || ca.applicationType === 'correction'
            ? {
                panDetails: {
                  applicationType: ca.applicationType,
                  dob: ca.dob || undefined,
                  fatherName: ca.fatherName || undefined,
                  existingPan: ca.existingPan || undefined,
                  correctionDetails: ca.correctionDetails || undefined,
                },
              }
            : {}),
          ...(ca.paymentMethod === 'paytm_qr' ||
          ca.paymentMethod === 'paytm_swipe' ||
          ca.paymentMethod === 'razorpay' ||
          ca.paymentMethod === 'cashfree'
            ? {
                payment: {
                  method: ca.paymentMethod,
                  amount: ca.paymentAmount,
                  transactionId: ca.paymentUtr,
                  status: 'submitted',
                  paidAt: ca.createdAt,
                },
              }
            : {}),
          status: ca.status,
          createdAt: ca.createdAt,
          expiresAt: ca.createdAt,
          files: ca.fileNames.map((fname, idx) => ({
            fileId: `cloud-meta-${idx}`,
            originalName: fname,
            mimeType: fname.toLowerCase().endsWith('.pdf')
              ? 'application/pdf'
              : 'image/jpeg',
            sizeBytes: 0,
            slotIndex: idx,
          })),
        });
      }
      const mergedBatches = Array.from(mergedBatchMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setBatches(mergedBatches);

      const serverClients = clientsRes.ok
        ? (((await clientsRes.json()) as { clients: AdminClientAccount[] }).clients || [])
        : [];
      const mergedClientsMap = new Map<string, AdminClientAccount>();
      for (const sc of serverClients) {
        mergedClientsMap.set(sc.userId.toLowerCase(), {
          ...sc,
          isCloudSynced: false,
        });
      }
      for (const cp of cloudProfiles) {
        const key = cp.userId.toLowerCase();
        const existing = mergedClientsMap.get(key);
        mergedClientsMap.set(key, {
          clientId: cp.uid,
          userId: cp.userId,
          name: cp.name,
          phone: cp.phone,
          email: cp.email,
          createdAt: existing?.createdAt || cp.createdAt,
          isCloudSynced: true,
        });
      }
      setClientsList(
        Array.from(mergedClientsMap.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );

      if (panRes.ok) {
        const panData = (await panRes.json()) as {
          newPanFee: number;
          correctionPanFee: number;
          photoDigitalFee?: number;
          photoPrintFee?: number;
          otherServiceDefaultFee?: number;
          serviceFees?: Record<string, number>;
          upiId: string;
          merchantName: string;
          agentPanPortalUrl?: string;
          hasQrImage: boolean;
          updatedAt: string | null;
        };
        const preferCloud = !panData.updatedAt && Boolean(cloudConfig);
        setNewPanFee(
          String(preferCloud ? cloudConfig?.newPanFee ?? 200 : panData.newPanFee ?? 200)
        );
        setCorrectionPanFee(
          String(
            preferCloud
              ? cloudConfig?.correctionPanFee ?? 200
              : panData.correctionPanFee ?? 200
          )
        );
        setPhotoDigitalFee(
          String(
            preferCloud
              ? cloudConfig?.photoDigitalFee ?? 20
              : panData.photoDigitalFee ?? 20
          )
        );
        setPhotoPrintFee(
          String(
            preferCloud ? cloudConfig?.photoPrintFee ?? 50 : panData.photoPrintFee ?? 50
          )
        );
        setOtherServiceDefaultFee(
          String(
            preferCloud
              ? cloudConfig?.otherServiceDefaultFee ?? 0
              : panData.otherServiceDefaultFee ?? cloudConfig?.otherServiceDefaultFee ?? 0
          )
        );
        const mergedServiceFees = preferCloud
          ? cloudConfig?.serviceFees || {}
          : Object.keys(panData.serviceFees || {}).length > 0
          ? panData.serviceFees || {}
          : cloudConfig?.serviceFees || {};
        setServiceFeesMap(mergedServiceFees);
        setUpiIdInput(
          (preferCloud ? cloudConfig?.upiId : panData.upiId) || cloudConfig?.upiId || ''
        );
        setMerchantNameInput(
          (preferCloud ? cloudConfig?.merchantName : panData.merchantName) ||
            'Dhanya Enterprises'
        );
        const portalUrl =
          (preferCloud ? cloudConfig?.agentPanPortalUrl : panData.agentPanPortalUrl) ||
          cloudConfig?.agentPanPortalUrl;
        if (portalUrl) {
          setAgentPanPortalUrl(portalUrl);
        }
        setHasQrImage(Boolean(panData.hasQrImage));
        setQrUpdatedAt(panData.updatedAt || null);

        // Bidirectional Cloud <-> Server portalConfig sync
        if (preferCloud && cloudConfig) {
          void fetch('/api/admin/pan-config', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              newPanFee: cloudConfig.newPanFee,
              correctionPanFee: cloudConfig.correctionPanFee,
              photoDigitalFee: cloudConfig.photoDigitalFee,
              photoPrintFee: cloudConfig.photoPrintFee,
              otherServiceDefaultFee: cloudConfig.otherServiceDefaultFee ?? 0,
              serviceFees: cloudConfig.serviceFees || {},
              upiId: cloudConfig.upiId,
              merchantName: cloudConfig.merchantName,
              agentPanPortalUrl: cloudConfig.agentPanPortalUrl,
            }),
          }).catch(() => undefined);
        } else if (
          isCloudAdmin &&
          panData.updatedAt &&
          (!cloudConfig ||
            (!cloudConfig.upiId && Boolean(panData.upiId)) ||
            (Object.keys(panData.serviceFees || {}).length >
              Object.keys(cloudConfig.serviceFees || {}).length))
        ) {
          void savePortalConfigToCloud({
            newPanFee: panData.newPanFee ?? 200,
            correctionPanFee: panData.correctionPanFee ?? 200,
            photoDigitalFee: panData.photoDigitalFee ?? 20,
            photoPrintFee: panData.photoPrintFee ?? 50,
            otherServiceDefaultFee: panData.otherServiceDefaultFee ?? 0,
            serviceFees: panData.serviceFees || {},
            upiId: panData.upiId || '',
            merchantName: panData.merchantName || 'Dhanya Enterprises',
            agentPanPortalUrl:
              panData.agentPanPortalUrl || 'https://ruraleservices.com/agent/register_pan',
          }).catch(() => undefined);
        }
      }

      if (instantPortalsRes.ok) {
        const ipData = (await instantPortalsRes.json()) as {
          rationPortalUrl?: string;
          voterPortalUrl?: string;
          panFindPortalUrl?: string;
          birthPortalUrl?: string;
          deathPortalUrl?: string;
          cibilPortalUrl?: string;
          rtcPortalUrl?: string;
          ecPortalUrl?: string;
          mrPortalUrl?: string;
          abhaPortalUrl?: string;
          autoFulfillWebhookUrl?: string;
          hasAutoFulfillApiKey?: boolean;
          relayOnline?: boolean;
          lastRelayPollAt?: string | null;
        };
        if (ipData.rationPortalUrl) setRationPortalUrl(ipData.rationPortalUrl);
        if (ipData.voterPortalUrl) setVoterPortalUrl(ipData.voterPortalUrl);
        if (ipData.panFindPortalUrl) setPanFindPortalUrl(ipData.panFindPortalUrl);
        if (ipData.birthPortalUrl) setBirthPortalUrl(ipData.birthPortalUrl);
        if (ipData.deathPortalUrl) setDeathPortalUrl(ipData.deathPortalUrl);
        if (ipData.cibilPortalUrl) setCibilPortalUrl(ipData.cibilPortalUrl);
        if (ipData.rtcPortalUrl) setRtcPortalUrl(ipData.rtcPortalUrl);
        if (ipData.ecPortalUrl) setEcPortalUrl(ipData.ecPortalUrl);
        if (ipData.mrPortalUrl) setMrPortalUrl(ipData.mrPortalUrl);
        if (ipData.abhaPortalUrl) setAbhaPortalUrl(ipData.abhaPortalUrl);
        setAutoFulfillWebhookUrl(ipData.autoFulfillWebhookUrl || '');
        setHasAutoFulfillApiKey(Boolean(ipData.hasAutoFulfillApiKey));
        setRelayOnline(Boolean(ipData.relayOnline));
        setLastRelayPollAt(ipData.lastRelayPollAt || null);
      }
      if (isCloudAdmin && !cloudWarning) {
        setLastCloudSyncAt(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        );
      }
    } catch {
      setBatchError(
        lang === 'kn'
          ? 'ದಾಖಲೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಪುನಃ ಪ್ರಯತ್ನಿಸಿ.'
          : 'Could not load client submissions. Please retry.'
      );
    } finally {
      setLoadingBatches(false);
    }
  }, [lang, cloudAdminEmail]);

  useEffect(() => {
    if (adminToken) {
      void fetchBatches(adminToken);
    }
  }, [adminToken, cloudAdminEmail, fetchBatches]);

  // Real-time Firestore sync + periodic background refresh while Admin Portal is open
  useEffect(() => {
    if (!adminToken) return;
    const intervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      if (deliveringBatchId || savingPanConfig) return;
      void fetchBatches(adminToken);
    }, 15000);

    if (!cloudAdminEmail || !auth.currentUser?.emailVerified) {
      return () => window.clearInterval(intervalId);
    }

    const unsubApps = subscribeToAdminApplicationsInCloud(
      (cloudApps) => {
        setBatches((prev) => {
          const map = new Map<string, AdminBatchItem>();
          for (const b of prev) map.set(b.batchId, b);
          for (const ca of cloudApps) {
            const existing = map.get(ca.batchId);
            if (existing) {
              const mergedStatus =
                ca.status === 'completed' || existing.status === 'completed'
                  ? 'completed'
                  : 'pending';
              map.set(ca.batchId, { ...existing, status: mergedStatus });
            } else {
              map.set(ca.batchId, {
                batchId: ca.batchId,
                referenceId: ca.referenceId,
                clientUserId: ca.clientUserId || undefined,
                name: ca.name,
                phone: ca.phone,
                email: ca.email || undefined,
                serviceId: ca.serviceId,
                serviceLabel: ca.serviceLabel,
                village: ca.village,
                notes: ca.notes,
                ...(ca.applicationType === 'new' || ca.applicationType === 'correction'
                  ? {
                      panDetails: {
                        applicationType: ca.applicationType,
                        dob: ca.dob || undefined,
                        fatherName: ca.fatherName || undefined,
                        existingPan: ca.existingPan || undefined,
                        correctionDetails: ca.correctionDetails || undefined,
                      },
                    }
                  : {}),
                ...(ca.paymentMethod === 'paytm_qr' ||
                ca.paymentMethod === 'paytm_swipe' ||
                ca.paymentMethod === 'razorpay' ||
                ca.paymentMethod === 'cashfree'
                  ? {
                      payment: {
                        method: ca.paymentMethod,
                        amount: ca.paymentAmount,
                        transactionId: ca.paymentUtr,
                        status: 'submitted',
                        paidAt: ca.createdAt,
                      },
                    }
                  : {}),
                status: ca.status,
                createdAt: ca.createdAt,
                expiresAt: ca.createdAt,
                files: ca.fileNames.map((fname, idx) => ({
                  fileId: `cloud-meta-${idx}`,
                  originalName: fname,
                  mimeType: fname.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
                  sizeBytes: 0,
                  slotIndex: idx,
                })),
              });
            }
          }
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });
        setLastCloudSyncAt(
          new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        );
      },
      (err) => {
        const reason = err instanceof Error ? err.message : '';
        setCloudSyncError(
          lang === 'kn'
            ? `ಲೈವ್ Cloud Sync ದೋಷ${reason ? `: ${reason}` : ''}`
            : `Live Cloud Sync error${reason ? `: ${reason}` : ''}`
        );
      }
    );

    const unsubProfiles = subscribeToAdminCitizenProfilesInCloud(
      (cloudProfiles) => {
        setClientsList((prev) => {
          const map = new Map<string, AdminClientAccount>();
          for (const sc of prev) map.set(sc.userId.toLowerCase(), sc);
          for (const cp of cloudProfiles) {
            const key = cp.userId.toLowerCase();
            const existing = map.get(key);
            map.set(key, {
              clientId: cp.uid,
              userId: cp.userId,
              name: cp.name,
              phone: cp.phone,
              email: cp.email,
              createdAt: existing?.createdAt || cp.createdAt,
              isCloudSynced: true,
            });
          }
          return Array.from(map.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });
      },
      () => undefined
    );

    return () => {
      window.clearInterval(intervalId);
      unsubApps();
      unsubProfiles();
    };
  }, [adminToken, cloudAdminEmail, deliveringBatchId, savingPanConfig, fetchBatches, lang]);

  const persistPanConfig = async (overrides?: {
    qrBase64?: string;
    qrType?: string;
    upiId?: string;
    merchantName?: string;
  }) => {
    if (!adminToken || savingPanConfig) return;
    setPanConfigErr(null);
    setPanConfigMsg(null);
    setSavingPanConfig(true);
    try {
      const nextUpi = (overrides?.upiId ?? upiIdInput).trim();
      const nextMerchant = (overrides?.merchantName ?? merchantNameInput).trim() || 'Dhanya Enterprises';
      const qrB64 = overrides?.qrBase64 ?? pendingQrBase64;
      const qrMime = overrides?.qrType ?? pendingQrType;

      const res = await fetch('/api/admin/pan-config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          newPanFee: Number(newPanFee) || 200,
          correctionPanFee: Number(correctionPanFee) || 200,
          photoDigitalFee: Number(photoDigitalFee) || 20,
          photoPrintFee: Number(photoPrintFee) || 50,
          otherServiceDefaultFee: Math.max(0, Math.round(Number(otherServiceDefaultFee) || 0)),
          serviceFees: serviceFeesMap,
          upiId: nextUpi,
          merchantName: nextMerchant,
          agentPanPortalUrl:
            agentPanPortalUrl.trim() || 'https://ruraleservices.com/agent/register_pan',
          ...(qrB64 ? { qrImageBase64: qrB64, qrImageType: qrMime } : {}),
        }),
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAuthError(
          lang === 'kn'
            ? 'ನಿಮ್ಮ ಮಾಲೀಕರ ಲಾಗಿನ್ ಅವಧಿ ಮುಗಿದಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಲಾಗಿನ್ ಮಾಡಿ.'
            : 'Owner session expired. Please sign in again.'
        );
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        hasQrImage?: boolean;
        agentPanPortalUrl?: string;
        updatedAt?: string;
        error?: string;
      };
      if (!res.ok) {
        setPanConfigErr(data.error || 'Could not save settings.');
        return;
      }
      if (cloudAdminEmail) {
        await savePortalConfigToCloud({
          newPanFee: Number(newPanFee) || 200,
          correctionPanFee: Number(correctionPanFee) || 200,
          photoDigitalFee: Number(photoDigitalFee) || 20,
          photoPrintFee: Number(photoPrintFee) || 50,
          otherServiceDefaultFee: Math.max(0, Math.round(Number(otherServiceDefaultFee) || 0)),
          serviceFees: serviceFeesMap,
          upiId: nextUpi,
          merchantName: nextMerchant,
          agentPanPortalUrl:
            agentPanPortalUrl.trim() || 'https://ruraleservices.com/agent/register_pan',
        }).catch(() => undefined);
      }
      setHasQrImage(Boolean(data.hasQrImage));
      setQrUpdatedAt(data.updatedAt || String(Date.now()));
      setPendingQrBase64(null);
      setPendingQrType(null);
      setPendingQrPreview(null);
      if (nextUpi) {
        setQrAutoExtractMissing(false);
      }
      setPanConfigMsg(
        nextUpi
          ? lang === 'kn'
            ? `Paytm QR (${nextUpi}) & ಶುಲ್ಕವನ್ನು ಯಶಸ್ವಿಯಾಗಿ ಉಳಿಸಲಾಗಿದೆ!`
            : `Paytm QR (${nextUpi}) & fees saved successfully!`
          : lang === 'kn'
          ? 'Paytm QR ಸ್ಕ್ಯಾನರ್ ಉಳಿಸಲಾಗಿದೆ! ಶಾಶ್ವತ ಕ್ಲೌಡ್ ಬ್ಯಾಕಪ್‌ಗಾಗಿ ಕೆಳಗೆ ನಿಮ್ಮ UPI ID ಸಹ ನಮೂದಿಸಿ ಉಳಿಸಿ.'
          : 'Paytm QR scanner saved! Tip: also fill your UPI ID below for permanent cloud backup.'
      );
    } catch {
      setPanConfigErr(
        lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to save settings.'
      );
    } finally {
      setSavingPanConfig(false);
    }
  };

  const handleSelectQrFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    setPanConfigErr(null);
    setPanConfigMsg(null);
    setQrAutoExtractMissing(false);

    const mime = file.type.toLowerCase();
    const isImageFile =
      mime.startsWith('image/') ||
      /\.(png|jpe?g|webp|bmp|gif|heic|heif)$/i.test(file.name);
    if (!isImageFile) {
      setPanConfigErr(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು JPG, PNG ಅಥವಾ WEBP QR ಚಿತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ.'
          : 'Please choose a JPG, PNG, or WEBP image.'
      );
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setPanConfigErr(
        lang === 'kn' ? 'QR ಚಿತ್ರ 20 MB ಗಿಂತ ಕಡಿಮೆ ಇರಬೇಕು.' : 'QR image must be under 20 MB.'
      );
      return;
    }

    const normalized = await normalizeQrImageToPng(file);
    if (!normalized) {
      setPanConfigErr(
        lang === 'kn'
          ? 'ಈ ಚಿತ್ರವನ್ನು ಓದಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು JPG ಅಥವಾ PNG ಸ್ಕ್ರೀನ್‌ಶಾಟ್ ಹಾಕಿ.'
          : 'Could not read this image format. Please try a JPG or PNG screenshot.'
      );
      return;
    }

    setPendingQrBase64(normalized.base64);
    setPendingQrType(normalized.mimeType);
    setPendingQrPreview(normalized.dataUrl);

    const parsedUpi = await extractUpiFromQrDataUrl(normalized.dataUrl).catch(() => null);
    const nextUpi = (parsedUpi?.upiId || upiIdInput).trim();
    const nextMerchant =
      parsedUpi?.merchantName && (!merchantNameInput || merchantNameInput === 'Dhanya Enterprises')
        ? parsedUpi.merchantName
        : merchantNameInput;
    if (parsedUpi?.upiId) {
      setUpiIdInput(parsedUpi.upiId);
      if (parsedUpi.merchantName && (!merchantNameInput || merchantNameInput === 'Dhanya Enterprises')) {
        setMerchantNameInput(parsedUpi.merchantName);
      }
      setQrAutoExtractMissing(false);
    } else if (!upiIdInput.trim()) {
      setQrAutoExtractMissing(true);
    }

    await persistPanConfig({
      qrBase64: normalized.base64,
      qrType: normalized.mimeType,
      upiId: nextUpi,
      merchantName: nextMerchant,
    });
  };

  const handleSavePanConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistPanConfig();
  };

  const handleRemoveQrImage = async () => {
    if (!adminToken) return;
    try {
      const res = await fetch('/api/admin/pan-config/qr', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.ok) {
        setHasQrImage(false);
        setPendingQrBase64(null);
        setPendingQrPreview(null);
        setQrUpdatedAt(String(Date.now()));
      }
    } catch {
      // ignore
    }
  };

  const handleSaveInstantPortals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || savingInstantPortals) return;
    setInstantPortalsErr(null);
    setInstantPortalsMsg(null);
    setSavingInstantPortals(true);
    try {
      const res = await fetch('/api/admin/instant-portals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          rationPortalUrl: rationPortalUrl.trim(),
          voterPortalUrl: voterPortalUrl.trim(),
          panFindPortalUrl: panFindPortalUrl.trim(),
          birthPortalUrl: birthPortalUrl.trim(),
          deathPortalUrl: deathPortalUrl.trim(),
          cibilPortalUrl: cibilPortalUrl.trim(),
          rtcPortalUrl: rtcPortalUrl.trim(),
          ecPortalUrl: ecPortalUrl.trim(),
          mrPortalUrl: mrPortalUrl.trim(),
          abhaPortalUrl: abhaPortalUrl.trim(),
          autoFulfillWebhookUrl: autoFulfillWebhookUrl.trim(),
          ...(autoFulfillApiKeyInput.trim()
            ? { autoFulfillApiKey: autoFulfillApiKeyInput.trim() }
            : {}),
        }),
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        hasAutoFulfillApiKey?: boolean;
        relayOnline?: boolean;
        lastRelayPollAt?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setInstantPortalsErr(data.error || 'Could not save private portal settings.');
        return;
      }
      setHasAutoFulfillApiKey(Boolean(data.hasAutoFulfillApiKey));
      setRelayOnline(Boolean(data.relayOnline));
      setLastRelayPollAt(data.lastRelayPollAt || null);
      setAutoFulfillApiKeyInput('');
      setInstantPortalsMsg(
        lang === 'kn'
          ? 'ಮಾಲೀಕರ ಖಾಸಗಿ ಪೋರ್ಟಲ್ ಲಿಂಕ್‌ಗಳು & Auto-API ಸುರಕ್ಷಿತವಾಗಿ ಉಳಿಸಲಾಗಿದೆ (ನಾಗರಿಕರಿಗೆ ಕಾಣಿಸುವುದಿಲ್ಲ).'
          : 'Owner private portals & Auto-API saved securely (completely hidden from citizens).'
      );
    } catch {
      setInstantPortalsErr(
        lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to save private portals.'
      );
    } finally {
      setSavingInstantPortals(false);
    }
  };

  const handleDownloadRelayScript = async () => {
    if (!adminToken || downloadingRelayScript) return;
    setInstantPortalsErr(null);
    setDownloadingRelayScript(true);
    try {
      const res = await fetch('/api/admin/instant-relay/script', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) {
        setInstantPortalsErr('Unable to download Shop-PC Relay script.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'dhanya-ahara-relay.mjs';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      setInstantPortalsErr('Unable to download Shop-PC Relay script.');
    } finally {
      setDownloadingRelayScript(false);
    }
  };

  const handleDeliverBatchResult = async (batch: AdminBatchItem) => {
    if (!adminToken || deliveringBatchId) return;
    const resultText = (deliverResultTextMap[batch.batchId] || '').trim();
    const attachedFile = deliverFileMap[batch.batchId] || null;
    if (!resultText && !attachedFile) {
      setDeliverErrMap((prev) => ({
        ...prev,
        [batch.batchId]:
          lang === 'kn'
            ? 'ದಯವಿಟ್ಟು ಪ್ರಿಂಟ್ PDF/ಚಿತ್ರ ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಫಲಿತಾಂಶ (ಉದಾ: PAN ನಂಬರ್) ನಮೂದಿಸಿ.'
            : 'Please attach a ready Print PDF/Image or enter a result text.',
      }));
      return;
    }

    setDeliverErrMap((prev) => {
      const next = { ...prev };
      delete next[batch.batchId];
      return next;
    });
    setDeliveringBatchId(batch.batchId);

    try {
      let encodedFile:
        | { name: string; type: string; dataBase64: string }
        | undefined;
      if (attachedFile) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Read failed'));
          reader.readAsDataURL(attachedFile);
        });
        const commaIdx = dataUrl.indexOf(',');
        if (commaIdx !== -1) {
          encodedFile = {
            name: attachedFile.name,
            type: attachedFile.type || 'application/octet-stream',
            dataBase64: dataUrl.slice(commaIdx + 1),
          };
        }
      }

      const res = await fetch(
        `/api/admin/batches/${encodeURIComponent(batch.batchId)}/deliver`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            ...(resultText ? { resultText } : {}),
            ...(encodedFile ? { file: encodedFile } : {}),
          }),
        }
      );
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        status?: BatchStatus;
        deliveredResult?: { resultText?: string; fileId?: string; deliveredAt: string };
        files?: AdminFileItem[];
        error?: string;
      };
      if (!res.ok) {
        setDeliverErrMap((prev) => ({
          ...prev,
          [batch.batchId]: data.error || 'Failed to deliver print to citizen.',
        }));
        return;
      }
      if (cloudAdminEmail) {
        await updateApplicationStatusInCloud(batch.batchId, 'completed').catch(() => undefined);
      }

      setBatches((prev) =>
        prev.map((b) =>
          b.batchId === batch.batchId
            ? {
                ...b,
                status: 'completed',
                deliveredResult: data.deliveredResult || b.deliveredResult,
                files: data.files || b.files,
              }
            : b
        )
      );
      setDeliverResultTextMap((prev) => ({ ...prev, [batch.batchId]: '' }));
      setDeliverFileMap((prev) => ({ ...prev, [batch.batchId]: null }));
    } catch {
      setDeliverErrMap((prev) => ({
        ...prev,
        [batch.batchId]:
          lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.',
      }));
    } finally {
      setDeliveringBatchId(null);
    }
  };

  const handleRequestCitizenOtp = async (batch: AdminBatchItem) => {
    if (!adminToken || requestingOtpBatchId) return;
    setDeliverErrMap((prev) => {
      const next = { ...prev };
      delete next[batch.batchId];
      return next;
    });
    setRequestingOtpBatchId(batch.batchId);
    try {
      const res = await fetch(
        `/api/admin/batches/${encodeURIComponent(batch.batchId)}/request-otp`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({}),
        }
      );
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        portalOtp?: AdminBatchItem['portalOtp'];
        error?: string;
      };
      if (!res.ok) {
        setDeliverErrMap((prev) => ({
          ...prev,
          [batch.batchId]: data.error || 'Could not request OTP from citizen.',
        }));
        return;
      }
      setBatches((prev) =>
        prev.map((b) =>
          b.batchId === batch.batchId
            ? { ...b, portalOtp: data.portalOtp || { required: true } }
            : b
        )
      );
    } catch {
      setDeliverErrMap((prev) => ({
        ...prev,
        [batch.batchId]:
          lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.',
      }));
    } finally {
      setRequestingOtpBatchId(null);
    }
  };

  const handleDeliverPreview = async (batch: AdminBatchItem) => {
    if (!adminToken || deliveringPreviewBatchId) return;
    const summaryText = (previewSummaryMap[batch.batchId] || '').trim();
    const attachedFile = previewFileMap[batch.batchId] || null;
    if (!summaryText && !attachedFile) {
      setDeliverErrMap((prev) => ({
        ...prev,
        [batch.batchId]:
          lang === 'kn'
            ? 'ದಯವಿಟ್ಟು ಪ್ರಿವ್ಯೂ ಚಿತ್ರ/PDF ಆಯ್ಕೆಮಾಡಿ ಅಥವಾ ಪ್ರಿವ್ಯೂ ವಿವರ ನಮೂದಿಸಿ.'
            : 'Please attach a preview image/PDF or enter preview summary text.',
      }));
      return;
    }

    setDeliverErrMap((prev) => {
      const next = { ...prev };
      delete next[batch.batchId];
      return next;
    });
    setDeliveringPreviewBatchId(batch.batchId);

    try {
      let encodedFile:
        | { name: string; type: string; dataBase64: string }
        | undefined;
      if (attachedFile) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Read failed'));
          reader.readAsDataURL(attachedFile);
        });
        const commaIdx = dataUrl.indexOf(',');
        if (commaIdx !== -1) {
          encodedFile = {
            name: attachedFile.name,
            type: attachedFile.type || 'application/octet-stream',
            dataBase64: dataUrl.slice(commaIdx + 1),
          };
        }
      }

      const res = await fetch(
        `/api/admin/batches/${encodeURIComponent(batch.batchId)}/deliver-preview`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            ...(summaryText ? { summaryText } : {}),
            ...(encodedFile ? { file: encodedFile } : {}),
          }),
        }
      );
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        previewResult?: AdminBatchItem['previewResult'];
        files?: AdminFileItem[];
        error?: string;
      };
      if (!res.ok) {
        setDeliverErrMap((prev) => ({
          ...prev,
          [batch.batchId]: data.error || 'Failed to upload watermarked preview.',
        }));
        return;
      }

      setBatches((prev) =>
        prev.map((b) =>
          b.batchId === batch.batchId
            ? {
                ...b,
                previewResult: data.previewResult || b.previewResult,
                files: data.files || b.files,
              }
            : b
        )
      );
      setPreviewSummaryMap((prev) => ({ ...prev, [batch.batchId]: '' }));
      setPreviewFileMap((prev) => ({ ...prev, [batch.batchId]: null }));
    } catch {
      setDeliverErrMap((prev) => ({
        ...prev,
        [batch.batchId]:
          lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.',
      }));
    } finally {
      setDeliveringPreviewBatchId(null);
    }
  };

  const handleSendSetupOwnerOtp = async () => {
    setAuthError(null);
    setAuthInfo(null);
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ownerEmail: setupOwnerEmail.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        challengeId?: string;
        maskedTarget?: string;
        error?: string;
      };
      if (!res.ok || !data.challengeId) {
        setAuthError(
          data.error ||
            (lang === 'kn' ? 'OTP ಕಳುಹಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to send Owner OTP.')
        );
        return;
      }
      setSetupChallengeId(data.challengeId);
      setSetupOtpCode('');
      setOwnerOtpCooldown(45);
      setAuthInfo(
        lang === 'kn'
          ? `ಮಾಲೀಕರ ಇಮೇಲ್ (${data.maskedTarget || ''}) ಗೆ 6 ಅಂಕಿಯ OTP ಕಳುಹಿಸಲಾಗಿದೆ.`
          : `6-digit setup verification OTP sent to owner email (${data.maskedTarget || ''}).`
      );
    } catch {
      setAuthError(
        lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authSubmitting) return;
    setAuthError(null);
    setAuthInfo(null);

    const trimmed = passcodeInput.trim();
    if (!trimmed) {
      setAuthError(
        lang === 'kn' ? 'ದಯವಿಟ್ಟು ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ.' : 'Please enter the owner passcode.'
      );
      return;
    }

    if (!configured) {
      if (trimmed.length < 6) {
        setAuthError(
          lang === 'kn'
            ? 'ಕನಿಷ್ಠ 6 ಅಕ್ಷರಗಳು ಅಥವಾ ಅಂಕಿಗಳ ಪಾಸ್‌ವರ್ಡ್ ನೀಡಿ.'
            : 'Passcode must be at least 6 characters.'
        );
        return;
      }
      if (trimmed !== confirmPasscodeInput.trim()) {
        setAuthError(
          lang === 'kn'
            ? 'ಎರಡೂ ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಒಂದೇ ಆಗಿರಬೇಕು.'
            : 'Passcodes do not match.'
        );
        return;
      }
      if (twoFactorRequired && (!setupChallengeId || setupOtpCode.trim().length !== 6)) {
        setAuthError(
          lang === 'kn'
            ? 'ದಯವಿಟ್ಟು ಮೊದಲು ಮಾಲೀಕರ ಇಮೇಲ್ OTP ಕಳುಹಿಸಿ ನಮೂದಿಸಿ.'
            : 'Please verify your Owner Email OTP first.'
        );
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = configured ? '/api/admin/login' : '/api/admin/setup';
      const payload = configured
        ? { passcode: trimmed }
        : {
            passcode: trimmed,
            ownerEmail: setupOwnerEmail.trim() || undefined,
            setupChallengeId: setupChallengeId || undefined,
            setupOtpCode: setupOtpCode.trim() || undefined,
          };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        requiresOtp?: boolean;
        adminPreAuthToken?: string;
        challengeId?: string;
        maskedOwnerEmail?: string;
        error?: string;
      };

      if (res.ok && data.requiresOtp && data.adminPreAuthToken && data.challengeId) {
        setPasscodeInput('');
        setAdminPreAuthToken(data.adminPreAuthToken);
        setOwnerChallengeId(data.challengeId);
        if (data.maskedOwnerEmail) setMaskedOwnerEmail(data.maskedOwnerEmail);
        setOwnerOtpCode('');
        setOwnerOtpCooldown(45);
        setOwnerOtpStep(true);
        setAuthInfo(
          lang === 'kn'
            ? `ಮಾಲೀಕರ ಇಮೇಲ್ (${data.maskedOwnerEmail || ''}) ಗೆ 6 ಅಂಕಿಯ ಭದ್ರತಾ OTP ಕಳುಹಿಸಲಾಗಿದೆ.`
            : `2-Step security OTP sent to owner email (${data.maskedOwnerEmail || ''}).`
        );
        return;
      }

      if (!res.ok || !data.token) {
        if (res.status === 409 && !configured) {
          setConfigured(true);
        }
        setAuthError(
          data.error ||
            (lang === 'kn' ? 'ತಪ್ಪು ಪಾಸ್‌ವರ್ಡ್. ಪ್ರವೇಶವಿಲ್ಲ.' : 'Access denied.')
        );
        return;
      }

      setConfigured(true);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      setSetupChallengeId(null);
      setSetupOtpCode('');
      setAdminToken(data.token);
    } catch {
      setAuthError(
        lang === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
          : 'Unable to reach server.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleVerifyOwnerOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authSubmitting || !adminPreAuthToken || !ownerChallengeId) return;
    setAuthError(null);
    setAuthInfo(null);
    setAuthSubmitting(true);

    try {
      const res = await fetch('/api/admin/login/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminPreAuthToken,
          challengeId: ownerChallengeId,
          otpCode: ownerOtpCode.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.token) {
        setAuthError(
          data.error ||
            (lang === 'kn' ? 'ತಪ್ಪು ಅಥವಾ ಅವಧಿ ಮುಗಿದ OTP.' : 'Invalid or expired Owner OTP.')
        );
        return;
      }

      setOwnerOtpStep(false);
      setAdminPreAuthToken(null);
      setOwnerChallengeId(null);
      setOwnerOtpCode('');
      setAdminToken(data.token);
    } catch {
      setAuthError(
        lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleResendOwnerOtp = async () => {
    if (!adminPreAuthToken || ownerOtpCooldown > 0) return;
    setAuthError(null);
    setAuthInfo(null);
    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/login/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminPreAuthToken }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        challengeId?: string;
        maskedTarget?: string;
        error?: string;
      };
      if (!res.ok || !data.challengeId) {
        setAuthError(
          data.error ||
            (lang === 'kn' ? 'OTP ಮರುಕಳುಹಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to resend OTP.')
        );
        return;
      }
      setOwnerChallengeId(data.challengeId);
      setOwnerOtpCooldown(45);
      setAuthInfo(
        lang === 'kn'
          ? `ಹೊಸ OTP ಇಮೇಲ್ (${data.maskedTarget || ''}) ಗೆ ಕಳುಹಿಸಲಾಗಿದೆ.`
          : `New OTP sent to ${data.maskedTarget || ''}.`
      );
    } catch {
      setAuthError(
        lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleBiometricUnlock = async () => {
    if (bioBusy || authSubmitting) return;
    setAuthError(null);
    setAuthInfo(null);

    if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials?.get) {
      setAuthError(
        lang === 'kn'
          ? 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ / Face ID ಸೌಲಭ್ಯ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಪಾಸ್‌ವರ್ಡ್ ಬಳಸಿ.'
          : 'Biometric authentication is not supported in this browser. Please use your passcode.'
      );
      return;
    }

    setBioBusy(true);
    try {
      const optRes = await fetch('/api/admin/biometric/login-options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const optData = (await optRes.json().catch(() => ({}))) as {
        challengeId?: string;
        options?: {
          challenge: string;
          rpId: string;
          timeout?: number;
          userVerification?: UserVerificationRequirement;
          allowCredentials?: Array<{
            id: string;
            type: PublicKeyCredentialType;
            transports?: AuthenticatorTransport[];
          }>;
        };
        error?: string;
      };

      if (!optRes.ok || !optData.challengeId || !optData.options) {
        setAuthError(
          optData.error ||
            (lang === 'kn'
              ? 'ಬಯೋಮೆಟ್ರಿಕ್ ಲಾಗಿನ್ ಇನ್ನೂ ಸಕ್ರಿಯಗೊಳಿಸಲಾಗಿಲ್ಲ. ಮೊದಲು ಪಾಸ್‌ವರ್ಡ್ ಮೂಲಕ ತೆರೆಯಿರಿ.'
              : 'Biometric login is not registered yet. Unlock once with passcode to enable it.')
        );
        return;
      }

      const publicKey: PublicKeyCredentialRequestOptions = {
        challenge: base64UrlToUint8Array(optData.options.challenge),
        rpId: optData.options.rpId,
        timeout: optData.options.timeout || 60000,
        userVerification: optData.options.userVerification || 'required',
        allowCredentials: (optData.options.allowCredentials || []).map((c) => ({
          id: base64UrlToUint8Array(c.id),
          type: 'public-key' as const,
          transports: c.transports,
        })),
      };

      const assertion = (await navigator.credentials.get({ publicKey })) as PublicKeyCredential | null;
      if (!assertion || !assertion.response) {
        setAuthError(
          lang === 'kn' ? 'ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ ಪರಿಶೀಲನೆ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.' : 'Biometric check was cancelled.'
        );
        return;
      }

      const assertResp = assertion.response as AuthenticatorAssertionResponse;
      const verifyRes = await fetch('/api/admin/biometric/login-verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: optData.challengeId,
          credentialId: assertion.id,
          clientDataJSON: bufferToBase64Url(assertResp.clientDataJSON),
          authenticatorData: bufferToBase64Url(assertResp.authenticatorData),
          signature: bufferToBase64Url(assertResp.signature),
        }),
      });
      const verifyData = (await verifyRes.json().catch(() => ({}))) as {
        token?: string;
        error?: string;
      };
      if (!verifyRes.ok || !verifyData.token) {
        setAuthError(
          verifyData.error ||
            (lang === 'kn' ? 'ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ ಪರಿಶೀಲನೆ ವಿಫಲವಾಗಿದೆ.' : 'Biometric verification failed.')
        );
        return;
      }

      setAdminToken(verifyData.token);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'SecurityError') {
        setAuthError(
          lang === 'kn'
            ? 'ಪ್ರೀವ್ಯೂ ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಬಯೋಮೆಟ್ರಿಕ್ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. ನೇರ ವೆಬ್‌ಸೈಟ್ (www.dhanyaenterprises.co.in/admin) ನಲ್ಲಿ ತೆರೆದು ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ ಬಳಸಿ.'
            : 'Biometric is blocked inside an embedded preview frame. Open your live site directly in a browser tab to use Fingerprint / Face ID.'
        );
      } else if (name === 'NotAllowedError') {
        setAuthError(
          lang === 'kn'
            ? 'ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ / Face ID ರದ್ದುಗೊಂಡಿದೆ ಅಥವಾ ಅನುಮತಿಯಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ಬಳಸಿ.'
            : 'Biometric prompt was cancelled or unavailable here. Try again or use passcode.'
        );
      } else {
        setAuthError(
          lang === 'kn'
            ? 'ಬಯೋಮೆಟ್ರಿಕ್ ತೆರೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಪಾಸ್‌ವರ್ಡ್ ಮೂಲಕ ಲಾಗಿನ್ ಆಗಿ.'
            : 'Unable to complete biometric unlock. Please sign in with passcode.'
        );
      }
    } finally {
      setBioBusy(false);
    }
  };

  const handleRegisterBiometric = async () => {
    if (!adminToken || bioBusy) return;
    setBioStatusErr(null);
    setBioStatusMsg(null);

    if (typeof window === 'undefined' || !window.PublicKeyCredential || !navigator.credentials?.create) {
      setBioStatusErr(
        lang === 'kn'
          ? 'ಈ ಸಾಧನ ಅಥವಾ ಬ್ರೌಸರ್ ಬಯೋಮೆಟ್ರಿಕ್ ಬೆಂಬಲಿಸುವುದಿಲ್ಲ.'
          : 'This browser or device does not support WebAuthn biometrics.'
      );
      return;
    }

    setBioBusy(true);
    try {
      const optRes = await fetch('/api/admin/biometric/register-options', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
      });
      if (optRes.status === 401) {
        setAdminToken(null);
        return;
      }
      const optData = (await optRes.json().catch(() => ({}))) as {
        challengeId?: string;
        options?: {
          rp: PublicKeyCredentialRpEntity;
          user: { id: string; name: string; displayName: string };
          challenge: string;
          pubKeyCredParams: PublicKeyCredentialParameters[];
          timeout?: number;
          attestation?: AttestationConveyancePreference;
          authenticatorSelection?: AuthenticatorSelectionCriteria;
          excludeCredentials?: Array<{ id: string; type: PublicKeyCredentialType }>;
        };
        error?: string;
      };
      if (!optRes.ok || !optData.challengeId || !optData.options) {
        setBioStatusErr(
          optData.error ||
            (lang === 'kn' ? 'ಬಯೋಮೆಟ್ರಿಕ್ ನೋಂದಣಿ ಆರಂಭಿಸಲು ಆಗಲಿಲ್ಲ.' : 'Could not start biometric setup.')
        );
        return;
      }

      const publicKey: PublicKeyCredentialCreationOptions = {
        rp: optData.options.rp,
        user: {
          id: base64UrlToUint8Array(optData.options.user.id),
          name: optData.options.user.name,
          displayName: optData.options.user.displayName,
        },
        challenge: base64UrlToUint8Array(optData.options.challenge),
        pubKeyCredParams: optData.options.pubKeyCredParams,
        timeout: optData.options.timeout || 60000,
        attestation: optData.options.attestation || 'none',
        authenticatorSelection: optData.options.authenticatorSelection || {
          authenticatorAttachment: 'platform',
          residentKey: 'preferred',
          userVerification: 'required',
        },
        excludeCredentials: (optData.options.excludeCredentials || []).map((c) => ({
          id: base64UrlToUint8Array(c.id),
          type: 'public-key' as const,
        })),
      };

      const cred = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
      if (!cred || !cred.response) {
        setBioStatusErr(
          lang === 'kn' ? 'ಬಯೋಮೆಟ್ರಿಕ್ ನೋಂದಣಿ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.' : 'Biometric setup cancelled.'
        );
        return;
      }

      const attResp = cred.response as AuthenticatorAttestationResponse & {
        getPublicKey?: () => ArrayBuffer | null;
        getPublicKeyAlgorithm?: () => number;
        getAuthenticatorData?: () => ArrayBuffer;
      };

      const spkiBuf = typeof attResp.getPublicKey === 'function' ? attResp.getPublicKey() : null;
      const authDataBuf =
        typeof attResp.getAuthenticatorData === 'function' ? attResp.getAuthenticatorData() : null;
      const alg = typeof attResp.getPublicKeyAlgorithm === 'function' ? attResp.getPublicKeyAlgorithm() : -7;

      if (!spkiBuf || !authDataBuf) {
        setBioStatusErr(
          lang === 'kn'
            ? 'ದಯವಿಟ್ಟು ನವೀಕೃತ Chrome / Edge / Safari ಬ್ರೌಸರ್ ಬಳಸಿ ಬಯೋಮೆಟ್ರಿಕ್ ನೋಂದಾಯಿಸಿ.'
            : 'Please use an updated Chrome, Edge, or Safari browser to register biometric keys.'
        );
        return;
      }

      const verifyRes = await fetch('/api/admin/biometric/register-verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          challengeId: optData.challengeId,
          credentialId: cred.id,
          clientDataJSON: bufferToBase64Url(attResp.clientDataJSON),
          authenticatorData: bufferToBase64Url(authDataBuf),
          publicKeySpki: bufferToBase64(spkiBuf),
          alg,
          deviceLabel: detectOwnerDeviceLabel(),
        }),
      });
      const verifyData = (await verifyRes.json().catch(() => ({}))) as {
        enrolled?: boolean;
        deviceCount?: number;
        error?: string;
      };
      if (!verifyRes.ok || !verifyData.enrolled) {
        setBioStatusErr(
          verifyData.error ||
            (lang === 'kn' ? 'ಬಯೋಮೆಟ್ರಿಕ್ ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to save biometric device.')
        );
        return;
      }

      try {
        localStorage.setItem(ADMIN_BIO_HINT_KEY, '1');
      } catch {
        // ignore storage error
      }
      setBioEnrolled(true);
      setBioDeviceCount(Number(verifyData.deviceCount || 1));
      setBioStatusMsg(
        lang === 'kn'
          ? 'ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ / Face ID ಯಶಸ್ವಿಯಾಗಿ ಸಕ್ರಿಯಗೊಳಿಸಲಾಗಿದೆ! ಮುಂದಿನ ಬಾರಿ ಒಂದೇ ಟ್ಯಾಪ್‌ನಲ್ಲಿ ಲಾಗಿನ್ ಆಗಬಹುದು.'
          : 'Fingerprint / Face ID enabled! You can now unlock the Owner Portal with biometrics.'
      );
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'InvalidStateError') {
        setBioStatusMsg(
          lang === 'kn'
            ? 'ಈ ಸಾಧನದ ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ ಈಗಾಗಲೇ ನೋಂದಾಯಿಸಲ್ಪಟ್ಟಿದೆ!'
            : 'This device is already registered for biometric login!'
        );
        setBioEnrolled(true);
      } else if (name === 'SecurityError') {
        setBioStatusErr(
          lang === 'kn'
            ? 'ಬ್ರೌಸರ್ ಪ್ರೀವ್ಯೂ ಬಾಕ್ಸ್‌ನಲ್ಲಿ ಬಯೋಮೆಟ್ರಿಕ್ ನಿರ್ಬಂಧಿಸಲಾಗಿದೆ. ದಯವಿಟ್ಟು ನೇರ ಟ್ಯಾಬ್ (dhanyaenterprises.co.in/admin) ನಲ್ಲಿ ಸಕ್ರಿಯಗೊಳಿಸಿ.'
            : 'Biometric setup must be opened directly in a browser tab (not inside an embedded preview frame).'
        );
      } else if (name === 'NotAllowedError') {
        setBioStatusErr(
          lang === 'kn'
            ? 'ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ ದೃಢೀಕರಣ ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ ಅಥವಾ ಸಾಧನ ಲಭ್ಯವಿಲ್ಲ.'
            : 'Biometric prompt was cancelled or unavailable on this device.'
        );
      } else {
        setBioStatusErr(
          lang === 'kn' ? 'ಬಯೋಮೆಟ್ರಿಕ್ ಸಕ್ರಿಯಗೊಳಿಸಲು ಆಗಲಿಲ್ಲ.' : 'Could not enable biometric login.'
        );
      }
    } finally {
      setBioBusy(false);
    }
  };

  const handleRemoveBiometric = async () => {
    if (!adminToken || bioBusy) return;
    setBioBusy(true);
    setBioStatusErr(null);
    setBioStatusMsg(null);
    try {
      const res = await fetch('/api/admin/biometric', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (res.ok) {
        setBioEnrolled(false);
        setBioDeviceCount(0);
        try {
          localStorage.removeItem(ADMIN_BIO_HINT_KEY);
        } catch {
          // ignore
        }
        setBioStatusMsg(
          lang === 'kn' ? 'ಬಯೋಮೆಟ್ರಿಕ್ ಲಾಗಿನ್ ತೆಗೆದುಹಾಕಲಾಗಿದೆ.' : 'Biometric login removed.'
        );
      }
    } catch {
      setBioStatusErr(lang === 'kn' ? 'ತೆಗೆದುಹಾಕಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to remove biometric lock.');
    } finally {
      setBioBusy(false);
    }
  };

  const handleToggleStatus = async (batch: AdminBatchItem) => {
    if (!adminToken) return;
    const nextStatus: BatchStatus = batch.status === 'completed' ? 'pending' : 'completed';
    try {
      const res = await fetch(
        `/api/admin/batches/${encodeURIComponent(batch.batchId)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (cloudAdminEmail) {
        await updateApplicationStatusInCloud(batch.batchId, nextStatus).catch(() => undefined);
      }
      if (res.ok || cloudAdminEmail) {
        setBatches((prev) =>
          prev.map((b) =>
            b.batchId === batch.batchId ? { ...b, status: nextStatus } : b
          )
        );
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteBatch = async (batchId: string) => {
    if (!adminToken) return;
    try {
      const res = await fetch(
        `/api/admin/batches/${encodeURIComponent(batchId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${adminToken}` },
        }
      );
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (cloudAdminEmail) {
        await deleteApplicationInCloud(batchId).catch(() => undefined);
      }
      if (res.ok || cloudAdminEmail) {
        setBatches((prev) => prev.filter((b) => b.batchId !== batchId));
        setConfirmDeleteId(null);
      }
    } catch {
      // ignore
    }
  };

  const handleSecureDownload = async (batchId: string, file: AdminFileItem) => {
    if (!adminToken) return;
    try {
      const res = await fetch(
        `/api/admin/batches/${encodeURIComponent(batchId)}/file/${encodeURIComponent(
          file.fileId
        )}`,
        {
          headers: { Authorization: `Bearer ${adminToken}` },
        }
      );
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.originalName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch {
      // ignore
    }
  };

  const filteredBatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return batches.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.phone.includes(q) ||
        b.referenceId.toLowerCase().includes(q) ||
        b.serviceLabel.toLowerCase().includes(q) ||
        b.village.toLowerCase().includes(q)
      );
    });
  }, [batches, searchQuery, statusFilter]);

  const pendingCount = useMemo(
    () => batches.filter((b) => b.status === 'pending').length,
    [batches]
  );
  const completedCount = useMemo(
    () => batches.filter((b) => b.status === 'completed').length,
    [batches]
  );

  return (
    <section className="py-10 sm:py-14 bg-[#F3F6FA] min-h-[78vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'kn' ? 'ಮುಖ್ಯ ಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to Public Site'}</span>
          </button>

          <div className="flex items-center gap-2.5">
            {adminToken && (
              <button
                type="button"
                onClick={() => setAdminToken(null)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'kn' ? 'ಲಾಕ್ / ಲಾಗ್ ಔಟ್' : 'Lock Portal'}</span>
              </button>
            )}

            <div
              role="group"
              aria-label={lang === 'kn' ? 'ಭಾಷೆ ಆಯ್ಕೆ' : 'Language selector'}
              className="inline-flex items-center gap-1 p-0.5 bg-[#0A1E3D] rounded-lg border border-slate-800"
            >
              <button
                type="button"
                onClick={() => onToggleLang('kn')}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                  lang === 'kn'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                ಕನ್ನಡ
              </button>
              <button
                type="button"
                onClick={() => onToggleLang('en')}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                  lang === 'en'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                English
              </button>
            </div>
          </div>
        </div>

        {/* Auth Gate or Authenticated Dashboard */}
        {!adminToken ? (
          <div className="max-w-md mx-auto bg-white rounded-2xl border border-slate-200 overflow-hidden mt-6">
            <div className="bg-[#0A1E3D] text-white px-6 py-5 border-b-2 border-amber-400 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-amber-300">
                  {lang === 'kn'
                    ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ · ಖಾಸಗಿ ಪೋರ್ಟಲ್'
                    : 'DHANYA ENTERPRISES · OWNER ONLY'}
                </p>
                <h1 className="text-lg font-bold">
                  {configured
                    ? lang === 'kn'
                      ? 'ಮಾಲೀಕರ ದಾಖಲೆ ಪೋರ್ಟಲ್ ಲಾಗಿನ್'
                      : 'Owner Document Portal Login'
                    : lang === 'kn'
                    ? 'ಮೊದಲ ಬಾರಿ ಪಾಸ್‌ವರ್ಡ್ ರಚಿಸಿ'
                    : 'Set Owner Portal Passcode'}
                </h1>
              </div>
            </div>

            <div className="p-6">
              {statusLoading ? (
                <div className="py-8 flex justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-900" aria-hidden="true" />
                </div>
              ) : ownerOtpStep ? (
                <form onSubmit={handleVerifyOwnerOtp} className="space-y-4">
                  <div className="flex items-start gap-2.5 text-xs text-slate-700 bg-[#F3F6FA] border border-slate-200 rounded-xl p-3.5">
                    <Mail className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="leading-relaxed">
                      {lang === 'kn'
                        ? `ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ. ಈಗ ಮಾಲೀಕರ ಇಮೇಲ್ (${maskedOwnerEmail || ''}) ಗೆ ಕಳುಹಿಸಲಾದ 6 ಅಂಕಿಯ ಭದ್ರತಾ OTP ನಮೂದಿಸಿ.`
                        : `Passcode accepted. Enter the 6-digit security OTP sent to owner email (${maskedOwnerEmail || ''}).`}
                    </p>
                  </div>

                  {authError && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800"
                    >
                      {authError}
                    </div>
                  )}

                  {authInfo && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                      {authInfo}
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="ownerOtpInput"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        {lang === 'kn' ? 'ಮಾಲೀಕರ ಇಮೇಲ್ OTP *' : 'Owner Email 6-Digit OTP *'}
                      </label>
                      <button
                        type="button"
                        disabled={ownerOtpCooldown > 0 || authSubmitting}
                        onClick={() => void handleResendOwnerOtp()}
                        className="text-[11px] font-bold text-blue-800 hover:underline disabled:text-slate-400 cursor-pointer"
                      >
                        {ownerOtpCooldown > 0
                          ? `${ownerOtpCooldown}s`
                          : lang === 'kn'
                          ? 'ಮರುಕಳುಹಿಸಿ'
                          : 'Resend OTP'}
                      </button>
                    </div>
                    <input
                      id="ownerOtpInput"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={ownerOtpCode}
                      onChange={(e) => setOwnerOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit OTP"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authSubmitting || ownerOtpCode.trim().length !== 6}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                  >
                    {authSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>
                      {lang === 'kn'
                        ? 'OTP ಪರಿಶೀಲಿಸಿ & ಪೋರ್ಟಲ್ ತೆರೆಯಿರಿ'
                        : 'Verify Owner OTP & Unlock'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setOwnerOtpStep(false);
                      setAdminPreAuthToken(null);
                      setOwnerChallengeId(null);
                      setOwnerOtpCode('');
                      setAuthError(null);
                      setAuthInfo(null);
                    }}
                    className="w-full py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    {lang === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್ ಹಂತಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to Passcode'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div className="flex items-start gap-2.5 text-xs text-slate-700 bg-red-50/70 border border-red-200 rounded-xl p-3.5">
                    <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="leading-relaxed">
                      {configured
                        ? lang === 'kn'
                          ? 'ಕೇವಲ ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ ಮಾಲೀಕರಿಗೆ ಮಾತ್ರ ಪ್ರವೇಶ. ಸಾರ್ವಜನಿಕರಿಗೆ ಅಥವಾ ಬೇರೆ ಯಾರಿಗೂ ಪ್ರವೇಶವಿಲ್ಲ. ತಪ್ಪು ಪ್ರಯತ್ನ ಮಾಡಿದರೆ ಖಾತೆ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಲಾಕ್ ಆಗುತ್ತದೆ.'
                          : 'Strictly restricted to the Dhanya Enterprises owner only. Unauthorized attempts are blocked and automatically locked.'
                        : lang === 'kn'
                        ? 'ಈ ಪೋರ್ಟಲ್‌ಗೆ ಮೊದಲ ಬಾರಿ ರಹಸ್ಯ ಪಾಸ್‌ವರ್ಡ್ (ಕನಿಷ್ಠ 6 ಅಕ್ಷರ) ಸೆಟ್ ಮಾಡಿ. ಇದನ್ನು ನೀವು ಮಾತ್ರ ಬಳಸಿ ದಾಖಲೆಗಳನ್ನು ನೋಡಬಹುದು.'
                        : 'Create your private owner passcode (minimum 6 characters). Only you will be able to access uploaded citizen documents.'}
                    </p>
                  </div>

                  {authError && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800"
                    >
                      {authError}
                    </div>
                  )}

                  {authInfo && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                      {authInfo}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="adminPass"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {configured
                        ? lang === 'kn'
                          ? 'ಮಾಲೀಕರ ರಹಸ್ಯ ಪಾಸ್‌ವರ್ಡ್'
                          : 'Owner Secret Passcode'
                        : lang === 'kn'
                        ? 'ಹೊಸ ಮಾಲೀಕರ ಪಾಸ್‌ವರ್ಡ್ (ಕನಿಷ್ಠ 6 ಅಕ್ಷರ)'
                        : 'New Passcode (min 6 chars)'}
                    </label>
                    <input
                      id="adminPass"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      placeholder="••••••"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                    />
                  </div>

                  {!configured && (
                    <>
                      <div>
                        <label
                          htmlFor="adminPassConfirm"
                          className="block text-xs font-semibold text-slate-700 mb-1.5"
                        >
                          {lang === 'kn'
                            ? 'ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ'
                            : 'Confirm Passcode'}
                        </label>
                        <input
                          id="adminPassConfirm"
                          type="password"
                          autoComplete="new-password"
                          required
                          value={confirmPasscodeInput}
                          onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                          placeholder="••••••"
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-3 space-y-2">
                        <label
                          htmlFor="adminOwnerEmail"
                          className="block text-xs font-bold text-slate-800"
                        >
                          {lang === 'kn'
                            ? 'ಮಾಲೀಕರ ಇಮೇಲ್ (2-ಹಂತದ OTP ಭದ್ರತೆಗಾಗಿ)'
                            : 'Owner Email (for 2-Step OTP Lock)'}
                        </label>
                        <div className="flex gap-2">
                          <input
                            id="adminOwnerEmail"
                            type="email"
                            value={setupOwnerEmail}
                            onChange={(e) => setSetupOwnerEmail(e.target.value)}
                            placeholder={maskedOwnerEmail || 'owner@gmail.com'}
                            className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                          />
                          {twoFactorRequired && (
                            <button
                              type="button"
                              disabled={authSubmitting}
                              onClick={() => void handleSendSetupOwnerOtp()}
                              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg whitespace-nowrap cursor-pointer"
                            >
                              <Send className="w-3 h-3 text-amber-300" aria-hidden="true" />
                              <span>{lang === 'kn' ? 'OTP ಕಳುಹಿಸಿ' : 'Send OTP'}</span>
                            </button>
                          )}
                        </div>
                        {setupChallengeId && (
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            required
                            value={setupOtpCode}
                            onChange={(e) =>
                              setSetupOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            placeholder={
                              lang === 'kn'
                                ? '6 ಅಂಕಿಯ ಮಾಲೀಕರ ಇಮೇಲ್ OTP ನಮೂದಿಸಿ'
                                : 'Enter 6-digit Owner Email OTP'
                            }
                            className="w-full px-3 py-2 bg-white border border-blue-400 rounded-lg text-xs font-mono tracking-widest text-slate-900"
                          />
                        )}
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                  >
                    {authSubmitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <KeyRound className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    )}
                    <span>
                      {configured
                        ? twoFactorRequired
                          ? lang === 'kn'
                            ? 'ಮುಂದುವರಿಸಿ (ಇಮೇಲ್ OTP)'
                            : 'Continue to Owner Email OTP'
                          : lang === 'kn'
                          ? 'ಪೋರ್ಟಲ್ ತೆರೆಯಿರಿ'
                          : 'Unlock Owner Portal'
                        : lang === 'kn'
                        ? 'ಪಾಸ್‌ವರ್ಡ್ ಉಳಿಸಿ & ತೆರೆಯಿರಿ'
                        : 'Save Passcode & Open Portal'}
                    </span>
                  </button>

                  {configured && (bioEnrolled || bioPlatformAvailable) && (
                    <div className="pt-2 border-t border-slate-200 space-y-2">
                      <button
                        type="button"
                        disabled={bioBusy || authSubmitting || !bioEnrolled}
                        onClick={() => void handleBiometricUnlock()}
                        className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold rounded-xl transition-colors ${
                          bioEnrolled
                            ? 'bg-emerald-700 hover:bg-emerald-800 text-white cursor-pointer'
                            : 'bg-slate-100 text-slate-500 border border-slate-200 cursor-not-allowed'
                        }`}
                      >
                        {bioBusy ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Fingerprint className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>
                          {bioEnrolled
                            ? lang === 'kn'
                              ? 'ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ / Face ID ಮೂಲಕ ತೆರೆಯಿರಿ'
                              : 'Unlock with Fingerprint / Face ID'
                            : lang === 'kn'
                            ? 'ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ ಲಾಗಿನ್ (ಮೊದಲು ಪಾಸ್‌ವರ್ಡ್‌ನಿಂದ ಸೆಟ್ ಮಾಡಿ)'
                            : 'Fingerprint / Face ID (Unlock once to enable)'}
                        </span>
                      </button>
                      {!bioEnrolled && (
                        <p className="text-[11px] text-slate-500 text-center">
                          {lang === 'kn'
                            ? 'ಮೊದಲ ಬಾರಿ ಪಾಸ್‌ವರ್ಡ್‌ನಿಂದ ಲಾಗಿನ್ ಆಗಿ ಒಳಗೆ "Enable Biometric" ಒತ್ತಿದರೆ ಮುಂದಿನ ಬಾರಿ ಫಿಂಗರ್‌ಪ್ರಿಂಟ್‌ನಿಂದಲೇ ತೆರೆಯಬಹುದು.'
                            : 'Sign in once with your passcode and tap "Enable Biometric" inside to unlock with Fingerprint / Face ID.'}
                        </p>
                      )}
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Portal Banner & Stats */}
            <div className="bg-[#0A1E3D] text-white rounded-2xl p-6 sm:p-7 border-b-4 border-amber-400 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div>
                <p className="text-xs font-bold text-amber-300 mb-1">
                  {lang === 'kn'
                    ? 'ಕಚೇರಿ ಮಾಲೀಕರ ಖಾಸಗಿ ಪೋರ್ಟಲ್ · 6 ದಾಖಲೆ ಕಾಲಮ್ ವ್ಯೂ'
                    : 'OWNER DOCUMENT PORTAL · 6-COLUMN WORKSPACE'}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold">
                  {lang === 'kn'
                    ? 'ಕ್ಲೈಂಟ್‌ಗಳು ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಎಲ್ಲಾ ದಾಖಲೆಗಳು'
                    : 'All Client Uploaded Documents'}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-2 text-center">
                  <div className="text-[11px] text-slate-300">
                    {lang === 'kn' ? 'ದಾಖಲೆ ಅರ್ಜಿಗಳು' : 'Submissions'}
                  </div>
                  <div className="text-lg font-mono font-bold text-white tabular-nums">
                    {batches.length}
                  </div>
                </div>
                <div className="bg-white/10 border border-white/15 rounded-xl px-4 py-2 text-center">
                  <div className="text-[11px] text-slate-300">
                    {lang === 'kn' ? 'ನೋಂದಾಯಿತ ಕ್ಲೈಂಟ್' : 'Registered'}
                  </div>
                  <div className="text-lg font-mono font-bold text-white tabular-nums">
                    {clientsList.length}
                  </div>
                </div>
                <div className="bg-amber-400/15 border border-amber-400/30 rounded-xl px-4 py-2 text-center">
                  <div className="text-[11px] text-amber-200">
                    {lang === 'kn' ? 'ಬಾಕಿ' : 'Pending'}
                  </div>
                  <div className="text-lg font-mono font-bold text-amber-300 tabular-nums">
                    {pendingCount}
                  </div>
                </div>
                <div className="bg-emerald-500/20 border border-emerald-400/30 rounded-xl px-4 py-2 text-center">
                  <div className="text-[11px] text-emerald-200">
                    {lang === 'kn' ? 'ಪೂರ್ಣ' : 'Completed'}
                  </div>
                  <div className="text-lg font-mono font-bold text-emerald-300 tabular-nums">
                    {completedCount}
                  </div>
                </div>
              </div>
            </div>

            {/* Owner Access Lock Status & Google Cloud Sync Bar */}
            <div className="bg-white rounded-xl border border-slate-200 px-4 py-3 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-semibold text-slate-800">
                  <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>
                    {twoFactorRequired
                      ? lang === 'kn'
                        ? `ಮಾಲೀಕರ ಲಾಕ್ ಸಕ್ರಿಯವಾಗಿದೆ: ಪಾಸ್‌ವರ್ಡ್ + ಇಮೇಲ್ OTP (${maskedOwnerEmail || ''})`
                        : `Owner Lock Active: Passcode + 2-Step Owner Email OTP (${maskedOwnerEmail || ''})`
                      : usingEnvPasscode
                      ? lang === 'kn'
                        ? 'ಮಾಲೀಕರ ಪಾಸ್‌ವರ್ಡ್ ಲಾಕ್ ಸಕ್ರಿಯವಾಗಿದೆ (5 ತಪ್ಪು ಪ್ರಯತ್ನಕ್ಕೆ ಸ್ವಯಂ ಲಾಕ್)'
                        : 'Owner Passcode Lock Active (Auto-lockout on 5 failed attempts)'
                      : lang === 'kn'
                      ? 'ಲೈವ್ ಸೈಟ್‌ನಲ್ಲಿ ADMIN_PASSCODE, OWNER_EMAIL ಮತ್ತು SMTP ಸೇರಿಸಿದರೆ ಇನ್ನಷ್ಟು ಬಲವಾದ 2-ಹಂತದ OTP ಲಾಕ್ ಸಿಗುತ್ತದೆ.'
                      : 'Tip: Set ADMIN_PASSCODE, OWNER_EMAIL, and SMTP_* in Render Environment Variables for permanent 2-Step Email OTP lock.'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {bioEnrolled ? (
                    <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 text-blue-950 px-2.5 py-1 rounded-md">
                      <Fingerprint className="w-3.5 h-3.5 text-blue-800" aria-hidden="true" />
                      <span className="font-bold text-[11px]">
                        {lang === 'kn'
                          ? `ಬಯೋಮೆಟ್ರಿಕ್ ಸಕ್ರಿಯ (${bioDeviceCount})`
                          : `Biometric Active (${bioDeviceCount})`}
                      </span>
                      <button
                        type="button"
                        disabled={bioBusy}
                        onClick={() => void handleRegisterBiometric()}
                        className="text-[10px] font-bold text-blue-800 hover:underline cursor-pointer"
                      >
                        {lang === 'kn' ? '+ ಈ ಸಾಧನ ಸೇರಿಸಿ' : '+ Add Device'}
                      </button>
                      <button
                        type="button"
                        disabled={bioBusy}
                        onClick={() => void handleRemoveBiometric()}
                        className="text-[10px] font-bold text-slate-600 hover:text-red-700 underline cursor-pointer"
                      >
                        {lang === 'kn' ? 'ತೆಗೆಯಿರಿ' : 'Remove'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={bioBusy}
                      onClick={() => void handleRegisterBiometric()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-md cursor-pointer transition-colors"
                    >
                      {bioBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Fingerprint className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {lang === 'kn'
                          ? 'ಫಿಂಗರ್‌ಪ್ರಿಂಟ್ / Face ID ಸಕ್ರಿಯಗೊಳಿಸಿ'
                          : 'Enable Biometric Login'}
                      </span>
                    </button>
                  )}

                  {cloudAdminEmail ? (
                    <div className="inline-flex flex-wrap items-center gap-2 bg-emerald-50 border border-emerald-300 text-emerald-900 px-2.5 py-1 rounded-md">
                      <Cloud className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                      <span className="font-mono text-[11px] font-bold">
                        {lang === 'kn' ? 'Cloud Sync ಸಕ್ರಿಯ' : 'Cloud Sync Active'} ({cloudAdminEmail})
                        {lastCloudSyncAt ? ` · ${lastCloudSyncAt}` : ''}
                      </span>
                      <button
                        type="button"
                        disabled={loadingBatches}
                        onClick={() => adminToken && void fetchBatches(adminToken)}
                        className="text-[10px] font-bold text-emerald-900 bg-emerald-200/80 hover:bg-emerald-300 px-1.5 py-0.5 rounded cursor-pointer disabled:opacity-60"
                      >
                        {lang === 'kn' ? 'ಈಗಲೇ ಸಿಂಕ್' : 'Sync Now'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDisconnectCloudAdmin()}
                        className="text-[10px] font-bold text-slate-600 hover:text-red-700 underline cursor-pointer"
                      >
                        {lang === 'kn' ? 'ಸಂಪರ್ಕ ಕಡಿತ' : 'Disconnect'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={cloudSyncBusy}
                      onClick={() => void handleConnectCloudAdmin()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-md cursor-pointer transition-colors"
                    >
                      {cloudSyncBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Cloud className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                      )}
                      <span>
                        {lang === 'kn'
                          ? 'Cloud Database ಸಿಂಕ್ ಮಾಡಿ (Google)'
                          : 'Connect Permanent Cloud DB (Google)'}
                      </span>
                    </button>
                  )}
                  <span className="font-mono text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-md">
                    {twoFactorRequired ? '2FA LOCKED' : 'OWNER LOCKED'}
                  </span>
                </div>
              </div>
              {bioStatusMsg && (
                <p className="text-[11px] font-semibold text-emerald-800">{bioStatusMsg}</p>
              )}
              {bioStatusErr && (
                <p className="text-[11px] font-semibold text-red-700">{bioStatusErr}</p>
              )}
              {cloudSyncError && (
                <p className="text-[11px] font-semibold text-red-700">{cloudSyncError}</p>
              )}
            </div>

            {/* Section Mode Tabs + Filter & Search Toolbar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('documents')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg border cursor-pointer transition-colors ${
                      activeTab === 'documents'
                        ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white'
                        : 'bg-[#F3F6FA] border-slate-200 text-slate-700 hover:border-blue-800/40'
                    }`}
                  >
                    <FileText className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? `ಕ್ಲೈಂಟ್ ದಾಖಲೆಗಳು (${batches.length})`
                        : `Uploaded Documents (${batches.length})`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('clients')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg border cursor-pointer transition-colors ${
                      activeTab === 'clients'
                        ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white'
                        : 'bg-[#F3F6FA] border-slate-200 text-slate-700 hover:border-blue-800/40'
                    }`}
                  >
                    <Users className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? `ನೋಂದಾಯಿತ ಕ್ಲೈಂಟ್‌ಗಳು (${clientsList.length})`
                        : `Registered Clients (${clientsList.length})`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('panSettings')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg border cursor-pointer transition-colors ${
                      activeTab === 'panSettings'
                        ? 'bg-[#002970] border-[#002970] text-white'
                        : 'bg-[#F3F6FA] border-slate-200 text-slate-700 hover:border-blue-800/40'
                    }`}
                  >
                    <QrCode className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? 'Paytm QR & ಶುಲ್ಕ'
                        : 'Paytm QR & Fees'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('photoStudio')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg border cursor-pointer transition-colors ${
                      activeTab === 'photoStudio'
                        ? 'bg-amber-400 border-amber-400 text-slate-950'
                        : 'bg-[#F3F6FA] border-slate-200 text-slate-700 hover:border-blue-800/40'
                    }`}
                  >
                    <Camera className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? 'ಫೋಟೋ ಸ್ಟುಡಿಯೋ (Shop)'
                        : 'Photo Studio (Shop)'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('socialPoster')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg border cursor-pointer transition-colors ${
                      activeTab === 'socialPoster'
                        ? 'bg-emerald-700 border-emerald-700 text-white'
                        : 'bg-[#F3F6FA] border-slate-200 text-slate-700 hover:border-blue-800/40'
                    }`}
                  >
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? 'ಸೋಶಿಯಲ್ ಪೋಸ್ಟರ್ (IG/FB/YT)'
                        : 'Social Poster (IG/FB/YT)'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('videoStudio')}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-bold rounded-lg border cursor-pointer transition-colors ${
                      activeTab === 'videoStudio'
                        ? 'bg-red-700 border-red-700 text-white'
                        : 'bg-[#F3F6FA] border-slate-200 text-slate-700 hover:border-blue-800/40'
                    }`}
                  >
                    <Film className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? 'HD ಸೇವಾ ವೀಡಿಯೊ'
                        : 'HD Service Videos'}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void fetchBatches(adminToken)}
                  disabled={loadingBatches}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-800 bg-[#F3F6FA] hover:bg-slate-200 border border-slate-200 rounded-lg cursor-pointer shrink-0 transition-colors"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loadingBatches ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{lang === 'kn' ? 'ರಿಫ್ರೆಶ್' : 'Refresh'}</span>
                </button>
              </div>

              {activeTab === 'documents' && (
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {(
                      [
                        { id: 'all', labelKn: 'ಎಲ್ಲಾ', labelEn: 'All' },
                        { id: 'pending', labelKn: 'ಬಾಕಿ', labelEn: 'Pending' },
                        { id: 'completed', labelKn: 'ಪೂರ್ಣ', labelEn: 'Completed' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStatusFilter(tab.id)}
                        className={`px-3.5 py-1.5 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                          statusFilter === tab.id
                            ? 'bg-[#0A1E3D] border-[#0A1E3D] text-white'
                            : 'bg-[#F3F6FA] border-slate-200 text-slate-700 hover:border-blue-800/40'
                        }`}
                      >
                        {lang === 'kn' ? tab.labelKn : tab.labelEn}
                      </button>
                    ))}
                  </div>

                  <div className="relative flex-1 md:max-w-md">
                    <Search
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        lang === 'kn'
                          ? 'ಹೆಸರು, ಮೊಬೈಲ್, Ref ID ಅಥವಾ ಸೇವೆ ಹುಡುಕಿ...'
                          : 'Search name, mobile, Ref ID or service...'
                      }
                      className="w-full pl-9 pr-3 py-2 bg-[#F3F6FA] border border-slate-200 rounded-lg text-xs sm:text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                    />
                  </div>
                </div>
              )}
            </div>

            {batchError && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                {batchError}
              </div>
            )}

            {/* Photo Studio OR Paytm QR & Fee Settings OR Registered Clients Table OR 6-Column Document Submissions */}
            {activeTab === 'videoStudio' ? (
              <ServiceVideoStudio lang={lang} adminToken={adminToken} />
            ) : activeTab === 'socialPoster' ? (
              <SocialPosterStudio lang={lang} />
            ) : activeTab === 'photoStudio' ? (
              <PhotoStudioDesk lang={lang} isOwnerMode={true} />
            ) : activeTab === 'panSettings' ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
                <div className="border-b border-slate-200 pb-4 mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <QrCode className="w-5 h-5 text-[#002970]" aria-hidden="true" />
                      <span>
                        {lang === 'kn'
                          ? 'Paytm QR ಸ್ಕ್ಯಾನರ್ & ಪ್ಯಾನ್ ಕಾರ್ಡ್ ಶುಲ್ಕ ಸೆಟ್ಟಿಂಗ್ಸ್'
                          : 'Paytm QR Scanner & PAN Card Fee Settings'}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {lang === 'kn'
                        ? 'ಇಲ್ಲಿ ನೀವು ಅಪ್‌ಲೋಡ್ ಮಾಡುವ Paytm QR ಮತ್ತು ಶುಲ್ಕವು ನಾಗರಿಕ ಲಾಗಿನ್ ಪೋರ್ಟಲ್‌ನ PAN ಅರ್ಜಿ ಪುಟದಲ್ಲಿ ತಕ್ಷಣ ಕಾಣಿಸುತ್ತದೆ.'
                        : 'The Paytm QR and fees set here immediately show on the logged-in Citizen PAN application page.'}
                    </p>
                  </div>
                </div>

                {panConfigErr && (
                  <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                    {panConfigErr}
                  </div>
                )}
                {panConfigMsg && (
                  <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                    {panConfigMsg}
                  </div>
                )}

                <div className="mb-5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-950 leading-relaxed space-y-1.5">
                  <p>
                    <span className="font-extrabold">
                      {lang === 'kn'
                        ? 'Paytm ಸ್ವೈಪ್ ಮಷಿನ್ (EDC / POS): '
                        : 'Paytm Card Swipe Machine (EDC / POS): '}
                    </span>
                    {lang === 'kn'
                      ? 'ಕೌಂಟರ್‌ನಲ್ಲಿರುವ Paytm ಸ್ವೈಪ್ ಮಷಿನ್ ಮೂಲಕ Debit / Credit / RuPay (Tap & Pay) ಪಾವತಿಗಳನ್ನು ಎಲ್ಲಾ ಸೇವೆಗಳ ಫಾರಂಗಳಲ್ಲಿ "Paytm Swipe Machine" ಆಯ್ಕೆಯ ಮೂಲಕ RRN / Approval Code ಸಹಿತ ದಾಖಲಿಸಬಹುದು.'
                      : 'Counter payments via your physical Paytm Swipe Machine (Debit / Credit / RuPay Tap & Pay) can be recorded on all service forms using the "Paytm Swipe Machine" option with the printed slip RRN / Approval Code.'}
                  </p>
                  <p>
                    <span className="font-extrabold">
                      {lang === 'kn'
                        ? 'ಆನ್‌ಲೈನ್ UPI + ಕಾರ್ಡ್ + ನೆಟ್‌ಬ್ಯಾಂಕಿಂಗ್ (Cashfree Payments): '
                        : 'Online UPI + Card + NetBanking Gateway (Cashfree Payments): '}
                    </span>
                    {lang === 'kn'
                      ? 'Cashfree ಆನ್‌ಲೈನ್ ಪಾವತಿಗಳನ್ನು ಸಕ್ರಿಯಗೊಳಿಸಲು Settings → Secrets ನಲ್ಲಿ CASHFREE_APP_ID, CASHFREE_SECRET_KEY ಮತ್ತು CASHFREE_ENV (production ಅಥವಾ sandbox) ಸೇರಿಸಿ.'
                      : 'Add CASHFREE_APP_ID, CASHFREE_SECRET_KEY, and CASHFREE_ENV (production or sandbox) in Settings → Secrets for live online Cashfree UPI, Card & NetBanking checkout.'}
                  </p>
                </div>

                <form onSubmit={handleSavePanConfig} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 bg-[#F3F8FF] border border-blue-200 rounded-xl p-4 flex flex-col items-center text-center space-y-3">
                    <p className="text-xs font-bold text-[#002970]">
                      {lang === 'kn' ? 'ನಿಮ್ಮ Paytm / UPI QR ಸ್ಕ್ಯಾನರ್ ಚಿತ್ರ' : 'Your Paytm / UPI QR Scanner'}
                    </p>

                    {pendingQrPreview ? (
                      <img
                        src={pendingQrPreview}
                        alt="Owner Paytm QR Scanner"
                        className="w-52 h-52 object-contain bg-white rounded-lg border border-slate-200 p-1"
                      />
                    ) : (
                      <SmartPaytmQr
                        hasQrImage={hasQrImage}
                        qrImgSrc={`/api/pan-portal/qr${qrUpdatedAt ? `?v=${encodeURIComponent(qrUpdatedAt)}` : ''}`}
                        upiId={upiIdInput}
                        merchantName={merchantNameInput}
                        alt="Owner Paytm QR Scanner"
                        className="w-52 h-52 object-contain bg-white rounded-lg border border-slate-200 p-1"
                        emptyFallback={
                          <div className="w-52 h-52 rounded-xl border-2 border-dashed border-blue-300 bg-white flex flex-col items-center justify-center p-4 text-xs text-slate-500 gap-2">
                            <QrCode className="w-10 h-10 text-blue-300" aria-hidden="true" />
                            <span>
                              {lang === 'kn'
                                ? 'Paytm QR ಚಿತ್ರವನ್ನು ಇನ್ನೂ ಅಪ್‌ಲೋಡ್ ಮಾಡಿಲ್ಲ'
                                : 'No Paytm QR image uploaded yet'}
                            </span>
                          </div>
                        }
                      />
                    )}

                    <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#002970] hover:bg-blue-900 rounded-lg cursor-pointer">
                      <Upload className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {lang === 'kn' ? 'Paytm QR ಚಿತ್ರ ಆಯ್ಕೆಮಾಡಿ' : 'Upload Paytm QR Image'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const files = e.target.files;
                          void handleSelectQrFile(files);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    {(qrAutoExtractMissing || (hasQrImage && !upiIdInput.trim())) && (
                      <div className="w-full text-left p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-[11px] font-semibold text-amber-900 leading-snug">
                        {lang === 'kn'
                          ? 'ಸೂಚನೆ: ಚಿತ್ರದಿಂದ UPI ID ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಓದಲಾಗಲಿಲ್ಲ. ಸರ್ವರ್ ರಿಸ್ಟಾರ್ಟ್ ಆದರೂ QR ಶಾಶ್ವತವಾಗಿ ಕಾಣಿಸಲು ಬಲಭಾಗದ "Paytm / UPI ID" ಬಾಕ್ಸ್‌ನಲ್ಲಿ ನಿಮ್ಮ UPI ID ಒಮ್ಮೆ ನಮೂದಿಸಿ ಉಳಿಸಿ.'
                          : 'Tip: UPI ID was not auto-detected from this poster. Type your UPI ID in the box on the right and Save so QR always stays visible after server restarts.'}
                      </div>
                    )}

                    {hasQrImage && !pendingQrPreview && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveQrImage()}
                        className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                      >
                        {lang === 'kn' ? 'QR ತೆಗೆದುಹಾಕಿ' : 'Remove QR Image'}
                      </button>
                    )}
                  </div>

                  <div className="lg:col-span-7 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          {lang === 'kn'
                            ? 'ಹೊಸ ಪ್ಯಾನ್ ಕಾರ್ಡ್ ಶುಲ್ಕ (₹) *'
                            : 'New PAN Apply Fee (₹) *'}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={50000}
                          required
                          value={newPanFee}
                          onChange={(e) => setNewPanFee(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          {lang === 'kn'
                            ? 'ಪ್ಯಾನ್ ತಿದ್ದುಪಡಿ ಶುಲ್ಕ (₹) *'
                            : 'PAN Correction Fee (₹) *'}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={50000}
                          required
                          value={correctionPanFee}
                          onChange={(e) => setCorrectionPanFee(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          {lang === 'kn'
                            ? 'ಫೋಟೋ HD ಡೌನ್‌ಲೋಡ್ ಶುಲ್ಕ (₹) *'
                            : 'Photo HD Download Fee (₹) *'}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={5000}
                          required
                          value={photoDigitalFee}
                          onChange={(e) => setPhotoDigitalFee(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">
                          {lang === 'kn'
                            ? 'ಫೋಟೋ ಪ್ರಿಂಟ್ ಆರ್ಡರ್ ಶುಲ್ಕ (₹) *'
                            : 'Photo Shop Print Order Fee (₹) *'}
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={5000}
                          required
                          value={photoPrintFee}
                          onChange={(e) => setPhotoPrintFee(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {lang === 'kn'
                          ? 'ವ್ಯಾಪಾರಿ ಹೆಸರು (Merchant Name)'
                          : 'Merchant Display Name'}
                      </label>
                      <input
                        type="text"
                        value={merchantNameInput}
                        onChange={(e) => setMerchantNameInput(e.target.value)}
                        placeholder="Dhanya Enterprises"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {lang === 'kn'
                          ? 'Paytm / UPI ID (ಐಚ್ಛಿಕ — ಗ್ರಾಹಕರಿಗೆ ನೇರ ಲಿಂಕ್‌ಗಾಗಿ)'
                          : 'Paytm / UPI ID (Optional — enables direct Pay Now tap on mobile)'}
                      </label>
                      <input
                        type="text"
                        value={upiIdInput}
                        onChange={(e) => setUpiIdInput(e.target.value)}
                        placeholder="e.g. 8971691220@paytm"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">
                        {lang === 'kn'
                          ? 'PAN ಪೋರ್ಟಲ್ ಲಿಂಕ್ (Rural e-Services / NSDL / UTI)'
                          : 'Agent PAN Portal URL (Rural e-Services / NSDL / UTI)'}
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="url"
                          value={agentPanPortalUrl}
                          onChange={(e) => setAgentPanPortalUrl(e.target.value)}
                          placeholder="https://ruraleservices.com/agent/register_pan"
                          className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                        />
                        <a
                          href={agentPanPortalUrl || 'https://ruraleservices.com/agent/register_pan'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold text-[#002970] bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg whitespace-nowrap"
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{lang === 'kn' ? 'ತೆರೆಯಿರಿ' : 'Open'}</span>
                        </a>
                      </div>
                    </div>

                    {/* 5 Instant Citizen Print Services Pricing */}
                    <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50/60 p-4 space-y-3">
                      <div>
                        <p className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                          <Printer className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                          <span>
                            {lang === 'kn'
                              ? '5 ತ್ವರಿತ ನಾಗರಿಕ ಪ್ರಿಂಟ್ ಸೇವೆಗಳ ಶುಲ್ಕ (Ration / Voter / PAN Find / Birth / Death)'
                              : '5 Instant Citizen Print Service Fees (₹)'}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {lang === 'kn'
                            ? 'ಇಲ್ಲಿ ಬದಲಾಯಿಸಿದ ಶುಲ್ಕ ತಕ್ಷಣ ನಾಗರಿಕ ಲಾಗಿನ್ ಪೋರ್ಟಲ್ ಹಾಗೂ Paytm QR ನಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ.'
                            : 'Fees set here update live inside Citizen Login and auto-fill the Paytm QR amount.'}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {INSTANT_PRINT_SERVICES.map((svc) => {
                          const currentVal =
                            serviceFeesMap[svc.id] ?? INSTANT_PRINT_DEFAULTS[svc.id];
                          return (
                            <div
                              key={svc.id}
                              className="bg-white border border-emerald-200 rounded-lg p-2.5 space-y-1"
                            >
                              <label className="block text-[11px] font-bold text-slate-800 truncate">
                                {lang === 'kn' ? svc.titleKn : svc.titleEn}
                              </label>
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-slate-500">₹</span>
                                <input
                                  type="number"
                                  min={1}
                                  max={50000}
                                  value={currentVal}
                                  onChange={(e) => {
                                    const num = Math.max(1, Math.min(50000, Math.round(Number(e.target.value) || svc.defaultFee)));
                                    setServiceFeesMap((prev) => ({
                                      ...prev,
                                      [svc.id]: num,
                                    }));
                                  }}
                                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded text-xs font-mono font-bold text-slate-900"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Other 40+ Services Fee Configuration */}
                    <div className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-[#0A1E3D]">
                            {lang === 'kn'
                              ? 'ಇತರೆ ಸೇವೆಗಳ Auto-Amount ಶುಲ್ಕ (40+ Services)'
                              : 'Other e-Seva Services Auto-Amount Fees (Optional)'}
                          </p>
                          <p className="text-[11px] text-slate-600">
                            {lang === 'kn'
                              ? 'ಇಲ್ಲಿ ಶುಲ್ಕ ನಿಗದಿ ಮಾಡಿದರೆ ಗ್ರಾಹಕರು ಆ ಸೇವೆ ಆಯ್ಕೆ ಮಾಡಿದ ತಕ್ಷಣ QR ಕೋಡ್‌ನಲ್ಲಿ ಆ ಮೊತ್ತ ಆಟೋಮ್ಯಾಟಿಕ್ ಬರುತ್ತದೆ.'
                              : 'Set fees here so the QR scanner auto-fills the exact amount when citizens select a service.'}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                        <div className="sm:col-span-4">
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            {lang === 'kn'
                              ? 'ಎಲ್ಲಾ ಇತರೆ ಸೇವೆಗಳ ಸಾಮಾನ್ಯ ಶುಲ್ಕ (₹)'
                              : 'Default Fee for All Other Services (₹)'}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={50000}
                            value={otherServiceDefaultFee}
                            onChange={(e) => setOtherServiceDefaultFee(e.target.value)}
                            placeholder="0 = Optional"
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                          />
                        </div>

                        <div className="sm:col-span-5">
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">
                            {lang === 'kn' ? 'ನಿರ್ದಿಷ್ಟ ಸೇವೆ ಆಯ್ಕೆಮಾಡಿ' : 'Specific Service'}
                          </label>
                          <select
                            value={feeServicePicker}
                            onChange={(e) => setFeeServicePicker(e.target.value)}
                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900"
                          >
                            {SERVICES.map((svc) => (
                              <option key={svc.id} value={svc.id}>
                                {svc.code} — {lang === 'kn' ? svc.nameKn : svc.nameEn}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-3 flex gap-1.5">
                          <input
                            type="number"
                            min={1}
                            max={50000}
                            value={feeServiceAmountInput}
                            onChange={(e) => setFeeServiceAmountInput(e.target.value)}
                            placeholder="₹ Fee"
                            className="w-20 px-2.5 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const amt = Math.round(Number(feeServiceAmountInput));
                              if (!feeServicePicker || !Number.isFinite(amt) || amt < 1 || amt > 50000) {
                                return;
                              }
                              setServiceFeesMap((prev) => ({ ...prev, [feeServicePicker]: amt }));
                              setFeeServiceAmountInput('');
                            }}
                            className="px-3 py-2 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg cursor-pointer whitespace-nowrap"
                          >
                            {lang === 'kn' ? 'ಸೇರಿಸಿ' : 'Set'}
                          </button>
                        </div>
                      </div>

                      {Object.keys(serviceFeesMap).length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {Object.entries(serviceFeesMap).map(([svcId, fee]) => {
                            const svcObj = SERVICES.find((s) => s.id === svcId);
                            const label = svcObj
                              ? lang === 'kn'
                                ? svcObj.nameKn
                                : svcObj.nameEn
                              : svcId;
                            return (
                              <span
                                key={svcId}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-slate-300 rounded-md text-[11px] font-semibold text-slate-800"
                              >
                                <span className="max-w-[160px] truncate">{label}:</span>
                                <span className="font-mono font-bold text-emerald-800">₹{fee}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setServiceFeesMap((prev) => {
                                      const next = { ...prev };
                                      delete next[svcId];
                                      return next;
                                    })
                                  }
                                  aria-label="Remove fee"
                                  className="text-slate-400 hover:text-red-700 cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={savingPanConfig}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      {savingPanConfig ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <CreditCard className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {lang === 'kn' ? 'Paytm QR & ಶುಲ್ಕ ಉಳಿಸಿ' : 'Save Paytm QR & Fees'}
                      </span>
                    </button>
                  </div>
                </form>

                {/* Admin-Only Private Print Portals & Auto-API (NEVER shown to Citizens) */}
                <form
                  onSubmit={handleSaveInstantPortals}
                  className="mt-6 pt-6 border-t border-slate-200 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-[#0A1E3D] flex items-center gap-2">
                        <Lock className="w-4 h-4 text-amber-600" aria-hidden="true" />
                        <span>
                          {lang === 'kn'
                            ? 'ಮಾಲೀಕರ ಖಾಸಗಿ ಪೋರ್ಟಲ್ ಲಿಂಕ್‌ಗಳು & Auto-API (ನಾಗರಿಕರಿಗೆ ಕಾಣಿಸುವುದಿಲ್ಲ)'
                            : 'Owner-Only Private Print Portals & Auto-Fulfill API (Hidden from Citizens)'}
                        </span>
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {lang === 'kn'
                          ? 'ರೇಷನ್/ವೋಟರ್/ಪ್ಯಾನ್/ಜನನ-ಮರಣ ವೆಬ್‌ಸೈಟ್ ಲಿಂಕ್‌ಗಳು ಕೇವಲ ನಿಮಗೆ ಮಾತ್ರ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ — ಗ್ರಾಹಕರಿಗೆ ಯಾವುದೇ ಬಾಹ್ಯ ವೆಬ್‌ಸೈಟ್ ಕಾಣಿಸುವುದಿಲ್ಲ.'
                          : 'External portal URLs stay 100% private to Owner Admin here and are never exposed to citizens.'}
                      </p>
                    </div>
                  </div>

                  {instantPortalsErr && (
                    <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                      {instantPortalsErr}
                    </div>
                  )}
                  {instantPortalsMsg && (
                    <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                      {instantPortalsMsg}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'kn' ? 'Ration Card Print ಪೋರ್ಟಲ್ (ಖಾಸಗಿ)' : 'Private Ration Print Portal URL'}
                      </label>
                      <input
                        type="url"
                        value={rationPortalUrl}
                        onChange={(e) => setRationPortalUrl(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'kn' ? 'Voter ID Print ಪೋರ್ಟಲ್ (ಖಾಸಗಿ)' : 'Private Voter ID Portal URL'}
                      </label>
                      <input
                        type="url"
                        value={voterPortalUrl}
                        onChange={(e) => setVoterPortalUrl(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'kn' ? 'Aadhaar to PAN Find ಪೋರ್ಟಲ್ (ಖಾಸಗಿ)' : 'Private Aadhaar-to-PAN Find Portal URL'}
                      </label>
                      <input
                        type="url"
                        value={panFindPortalUrl}
                        onChange={(e) => setPanFindPortalUrl(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'kn' ? 'Birth / Death Certificate ಪೋರ್ಟಲ್ (ಖಾಸಗಿ)' : 'Private Birth / Death Portal URL'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="url"
                          value={birthPortalUrl}
                          onChange={(e) => setBirthPortalUrl(e.target.value)}
                          placeholder="Birth URL"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                        />
                        <input
                          type="url"
                          value={deathPortalUrl}
                          onChange={(e) => setDeathPortalUrl(e.target.value)}
                          placeholder="Death URL"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'kn' ? 'CIBIL / Credit Score ಪೋರ್ಟಲ್ (ಖಾಸಗಿ - CRIF)' : 'Private CIBIL / Credit Score Portal URL (Owner Only)'}
                      </label>
                      <input
                        type="url"
                        value={cibilPortalUrl}
                        onChange={(e) => setCibilPortalUrl(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'kn' ? 'ಭೂಮಿ RTC & MR ಪೋರ್ಟಲ್ (ಖಾಸಗಿ)' : 'Private Bhoomi RTC & MR Portal URLs'}
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="url"
                          value={rtcPortalUrl}
                          onChange={(e) => setRtcPortalUrl(e.target.value)}
                          placeholder="Bhoomi RTC URL"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                        />
                        <input
                          type="url"
                          value={mrPortalUrl}
                          onChange={(e) => setMrPortalUrl(e.target.value)}
                          placeholder="Bhoomi MR URL"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'kn' ? 'ಕಾವೇರಿ 2.0 EC ಪೋರ್ಟಲ್ (ಖಾಸಗಿ)' : 'Private Kaveri 2.0 EC Portal URL'}
                      </label>
                      <input
                        type="url"
                        value={ecPortalUrl}
                        onChange={(e) => setEcPortalUrl(e.target.value)}
                        placeholder="https://kaveri.karnataka.gov.in/"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'kn' ? 'ABHA ಹೆಲ್ತ್ ಕಾರ್ಡ್ ಪೋರ್ಟಲ್ (ಖಾಸಗಿ - ABDM)' : 'Private ABHA Health Card Portal URL (Owner Only)'}
                      </label>
                      <input
                        type="url"
                        value={abhaPortalUrl}
                        onChange={(e) => setAbhaPortalUrl(e.target.value)}
                        placeholder="https://abha.abdm.gov.in/abha/v3/"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'kn'
                          ? 'ಸ್ವಯಂಚಾಲಿತ Print API Webhook URL (ಐಚ್ಛಿಕ — ಸರ್ವರ್ ಮಾತ್ರ)'
                          : 'Automatic Print Fulfillment Webhook URL (Optional — Server-Side)'}
                      </label>
                      <input
                        type="url"
                        value={autoFulfillWebhookUrl}
                        onChange={(e) => setAutoFulfillWebhookUrl(e.target.value)}
                        placeholder="https://your-print-api.example.com/fulfill"
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        {lang === 'kn'
                          ? `Webhook API Key (${hasAutoFulfillApiKey ? 'ಸೇವ್ ಆಗಿದೆ' : 'ಐಚ್ಛಿಕ'})`
                          : `Webhook X-Api-Key (${hasAutoFulfillApiKey ? 'Saved' : 'Optional'})`}
                      </label>
                      <input
                        type="password"
                        value={autoFulfillApiKeyInput}
                        onChange={(e) => setAutoFulfillApiKeyInput(e.target.value)}
                        placeholder={hasAutoFulfillApiKey ? '•••••••• (Leave blank to keep)' : 'Optional API Secret'}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border-2 border-blue-200 bg-[#F3F8FF] p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#0A1E3D] flex items-center gap-2">
                          <span>
                            {lang === 'kn'
                              ? 'ಭಾರತೀಯ ಶಾಪ್-ಪಿಸಿ Ahara ಆಟೋ-ರಿಲೇ (Karnataka IP Connector)'
                              : 'Indian Shop-PC Ahara Auto-Relay (Karnataka IP Connector)'}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                              relayOnline
                                ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                : 'bg-amber-100 text-amber-900 border border-amber-300'
                            }`}
                          >
                            {relayOnline
                              ? lang === 'kn'
                                ? 'ONLINE (ಸಂಪರ್ಕಿತವಾಗಿದೆ)'
                                : 'ONLINE'
                              : lang === 'kn'
                              ? 'OFFLINE'
                              : 'OFFLINE'}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-700 mt-1 leading-relaxed">
                          {lang === 'kn'
                            ? 'ahara.karnataka.gov.in ವಿದೇಶಿ ಕ್ಲೌಡ್ ಸರ್ವರ್‌ಗಳನ್ನು ಬ್ಲಾಕ್ ಮಾಡುವ ಕಾರಣ, ನಿಮ್ಮ ಅಂಗಡಿಯ ಕಂಪ್ಯೂಟರ್‌ನಲ್ಲಿ ಈ Node ಸ್ಕ್ರಿಪ್ಟ್ (node dhanya-ahara-relay.mjs) ರನ್ ಮಾಡಿದರೆ ಪಾವತಿ ಆದ ತಕ್ಷಣ Ahara ಪುಟ ತಾನಾಗಿಯೇ ತೆರೆಯುತ್ತದೆ & ಸೇವ್ ಮಾಡಿದ PDF ತಕ್ಷಣ ಗ್ರಾಹಕರಿಗೆ ಅಪ್‌ಲೋಡ್ ಆಗುತ್ತದೆ.'
                            : 'Because ahara.karnataka.gov.in blocks non-Indian cloud servers and needs Captcha/OTP, run this script on your Karnataka shop PC (node dhanya-ahara-relay.mjs). It opens Ahara automatically for paid jobs and auto-uploads saved PDFs matching the RC No or Ref ID.'}
                        </p>
                        {lastRelayPollAt && (
                          <p className="text-[10px] font-mono text-slate-500 mt-1">
                            Last heartbeat: {new Date(lastRelayPollAt).toLocaleString()}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={downloadingRelayScript}
                        onClick={() => void handleDownloadRelayScript()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer shrink-0"
                      >
                        {downloadingRelayScript ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {lang === 'kn'
                            ? 'Shop-PC Relay ಸ್ಕ್ರಿಪ್ಟ್ ಡೌನ್‌ಲೋಡ್'
                            : 'Download dhanya-ahara-relay.mjs'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={savingInstantPortals}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-xl cursor-pointer"
                  >
                    {savingInstantPortals ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    )}
                    <span>
                      {lang === 'kn'
                        ? 'ಖಾಸಗಿ ಪೋರ್ಟಲ್ ಲಿಂಕ್‌ಗಳು ಉಳಿಸಿ'
                        : 'Save Private Portals & Auto-API'}
                    </span>
                  </button>
                </form>
              </div>
            ) : activeTab === 'clients' ? (
              <div className="space-y-4">
                {!cloudAdminEmail && (
                  <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-amber-950 flex items-center gap-2">
                        <Cloud className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                        <span>
                          {lang === 'kn'
                            ? 'Cloud ನಲ್ಲಿ ಉಳಿಸಿದ ನಾಗರಿಕ ಖಾತೆಗಳನ್ನು ನೋಡಲು Google Cloud Sync ಸಂಪರ್ಕಿಸಿ'
                            : 'Connect Google Cloud Sync to Load Saved Citizen Accounts'}
                        </span>
                      </p>
                      <p className="text-xs text-amber-900 leading-relaxed">
                        {lang === 'kn'
                          ? `ಸರ್ವರ್ ರಿಸ್ಟಾರ್ಟ್ ಆದ ನಂತರ ಶಾಶ್ವತವಾಗಿ ಉಳಿಸಲಾದ ಖಾತೆಗಳು ಮಾಲೀಕರ Gmail (${OWNER_CLOUD_EMAIL}) ಸಿಂಕ್ ಮಾಡಿದ ತಕ್ಷಣ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.`
                          : `After server restarts, citizen accounts saved in Firestore appear here immediately once synced with owner Gmail (${OWNER_CLOUD_EMAIL}).`}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={cloudSyncBusy}
                      onClick={() => void handleConnectCloudAdmin()}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-xl shrink-0 cursor-pointer transition-colors"
                    >
                      {cloudSyncBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin text-amber-300" aria-hidden="true" />
                      ) : (
                        <Cloud className="w-4 h-4 text-amber-300" aria-hidden="true" />
                      )}
                      <span>
                        {lang === 'kn'
                          ? 'Cloud Database ಸಿಂಕ್ ಮಾಡಿ'
                          : 'Connect Cloud DB'}
                      </span>
                    </button>
                  </div>
                )}

                {clientsList.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 py-14 text-center px-4 space-y-2">
                    <p className="text-base font-bold text-slate-800">
                      {lang === 'kn'
                        ? 'ಇನ್ನೂ ಯಾವುದೇ ಕ್ಲೈಂಟ್‌ಗಳು ನೋಂದಣಿ ಮಾಡಿಲ್ಲ'
                        : 'No registered client accounts yet'}
                    </p>
                    {!cloudAdminEmail && (
                      <p className="text-xs text-slate-500 max-w-md mx-auto">
                        {lang === 'kn'
                          ? 'ಈಗಾಗಲೇ Google ಮೂಲಕ ನೋಂದಣಿ ಮಾಡಿದ ಗ್ರಾಹಕರ ಖಾತೆಗಳಿದ್ದರೆ, ಮೇಲಿನ "Cloud Database ಸಿಂಕ್ ಮಾಡಿ" ಬಟನ್ ಒತ್ತಿ ಲೋಡ್ ಮಾಡಿ.'
                          : 'If citizens already registered via Google Sign-In, click "Connect Cloud DB" above to restore their accounts.'}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead className="bg-[#F3F6FA] border-b border-slate-200 text-slate-700 font-bold">
                          <tr>
                            <th className="px-4 py-3">User ID</th>
                            <th className="px-4 py-3">{lang === 'kn' ? 'ಹೆಸರು' : 'Name'}</th>
                            <th className="px-4 py-3">{lang === 'kn' ? 'ಮೊಬೈಲ್ ನಂಬರ್' : 'Mobile No'}</th>
                            <th className="px-4 py-3">{lang === 'kn' ? 'ಇಮೇಲ್' : 'Email'}</th>
                            <th className="px-4 py-3">{lang === 'kn' ? 'ನೋಂದಣಿ ದಿನಾಂಕ' : 'Registered'}</th>
                            <th className="px-4 py-3 text-right">{lang === 'kn' ? 'ಸಂಪರ್ಕ' : 'Contact'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {clientsList.map((client) => (
                            <tr key={client.clientId} className="hover:bg-slate-50">
                              <td className="px-4 py-3 font-mono font-bold text-[#0A1E3D]">
                                <div className="inline-flex items-center gap-1.5">
                                  <span>{client.userId}</span>
                                  {client.isCloudSynced && (
                                    <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-200 px-1.5 py-0.5 rounded">
                                      Cloud
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3 font-semibold text-slate-900">
                                {client.name}
                              </td>
                              <td className="px-4 py-3 font-mono tabular-nums text-slate-800">
                                {client.phone}
                              </td>
                              <td className="px-4 py-3 text-slate-700">
                                <span className="inline-flex items-center gap-1">
                                  <Mail className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                                  {client.email}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                                {new Date(client.createdAt).toLocaleDateString()}
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <a
                                    href={`tel:${client.phone}`}
                                    className="px-2.5 py-1 text-xs font-bold text-slate-800 bg-[#F3F6FA] hover:bg-slate-200 border border-slate-200 rounded-md"
                                  >
                                    {lang === 'kn' ? 'ಕರೆ' : 'Call'}
                                  </a>
                                  <a
                                    href={`https://wa.me/91${client.phone}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md"
                                  >
                                    WhatsApp
                                  </a>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ) : loadingBatches && batches.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 py-14 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-7 h-7 animate-spin text-blue-900" aria-hidden="true" />
                <p className="text-sm font-medium">
                  {lang === 'kn' ? 'ದಾಖಲೆಗಳನ್ನು ತರಲಾಗುತ್ತಿದೆ...' : 'Loading submissions...'}
                </p>
              </div>
            ) : filteredBatches.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 py-14 text-center px-4 space-y-3">
                <p className="text-base font-bold text-slate-800">
                  {lang === 'kn'
                    ? 'ಯಾವುದೇ ಕ್ಲೈಂಟ್ ದಾಖಲೆಗಳು ಇನ್ನೂ ಲಭ್ಯವಿಲ್ಲ'
                    : 'No client document submissions found'}
                </p>
                <p className="text-xs text-slate-500 max-w-lg mx-auto">
                  {lang === 'kn'
                    ? 'ಕ್ಲೈಂಟ್‌ಗಳು ವೆಬ್‌ಸೈಟ್‌ನಿಂದ ದಾಖಲೆ ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ತಕ್ಷಣ ಇಲ್ಲಿ 6 ಕಾಲಮ್‌ಗಳಲ್ಲಿ ಕಾಣಿಸುತ್ತದೆ.'
                    : 'As soon as clients upload documents from the website, all 6 document columns appear here.'}
                </p>
                {!cloudAdminEmail && (
                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={cloudSyncBusy}
                      onClick={() => void handleConnectCloudAdmin()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-lg cursor-pointer"
                    >
                      <Cloud className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                      <span>
                        {lang === 'kn'
                          ? 'Cloud ನಿಂದ ಹಳೆಯ ದಾಖಲೆಗಳನ್ನು ತರಲು Google Sync ಮಾಡಿ'
                          : 'Sync Cloud DB (Google) to Load Previous Submissions'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                {filteredBatches.map((batch) => {
                  const sixColumns = mapFilesToSixColumns(batch.files);
                  const isCompleted = batch.status === 'completed';

                  return (
                    <article
                      key={batch.batchId}
                      className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
                    >
                      {/* Client Details Header */}
                      <div className="px-5 py-4 bg-[#F3F6FA] border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-white bg-[#0A1E3D] px-2.5 py-0.5 rounded-md tabular-nums">
                              {batch.referenceId}
                            </span>
                            {batch.clientUserId && (
                              <span className="font-mono text-[11px] font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-md">
                                ID: {batch.clientUserId}
                              </span>
                            )}
                            <h2 className="text-base font-bold text-slate-900">
                              {batch.name}
                            </h2>
                            <span className="text-xs font-semibold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                              {batch.serviceLabel}
                            </span>
                            {batch.village && (
                              <span className="text-xs text-slate-600">
                                · {batch.village}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                            <span className="font-mono font-bold text-slate-900 tabular-nums">
                              {batch.phone}
                            </span>
                            {batch.payment ? (
                              <>
                                <span className="text-slate-400">·</span>
                                <span
                                  className={`font-mono font-bold px-2 py-0.5 rounded border ${
                                    batch.payment.method === 'razorpay' || batch.payment.method === 'cashfree'
                                      ? 'text-emerald-900 bg-emerald-100 border-emerald-300'
                                      : batch.payment.method === 'paytm_swipe'
                                      ? 'text-amber-950 bg-amber-100 border-amber-300'
                                      : 'text-[#002970] bg-sky-100 border-sky-300'
                                  }`}
                                >
                                  {batch.payment.method === 'cashfree'
                                    ? `Cashfree ✓ ₹${batch.payment.amount} · ID: ${batch.payment.transactionId}`
                                    : batch.payment.method === 'razorpay'
                                    ? `UPI / Card ✓ ₹${batch.payment.amount} · ID: ${batch.payment.transactionId}`
                                    : batch.payment.method === 'paytm_swipe'
                                    ? `Paytm Swipe POS ₹${batch.payment.amount} · RRN: ${batch.payment.transactionId}`
                                    : `Paytm ₹${batch.payment.amount} · UTR: ${batch.payment.transactionId}`}
                                </span>
                              </>
                            ) : batch.instantDetails ? (
                              <>
                                <span className="text-slate-400">·</span>
                                <span className="font-mono font-bold text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded">
                                  {lang === 'kn' ? 'ಪ್ರಿವ್ಯೂ ಮಾತ್ರ (ಪಾವತಿ ಬಾಕಿ)' : 'Preview Only (Unpaid)'}
                                </span>
                              </>
                            ) : null}
                            <span className="text-slate-400">·</span>
                            <span className="font-mono tabular-nums">
                              {new Date(batch.createdAt).toLocaleString()}
                            </span>
                            {batch.notes && (
                              <>
                                <span className="text-slate-400">·</span>
                                <span className="text-slate-700 font-medium">
                                  {batch.notes}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <a
                            href={`tel:${batch.phone}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors"
                          >
                            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{lang === 'kn' ? 'ಕರೆ' : 'Call'}</span>
                          </a>
                          <a
                            href={`https://wa.me/91${batch.phone}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>

                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(batch)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border cursor-pointer transition-colors ${
                              isCompleted
                                ? 'bg-emerald-50 text-emerald-900 border-emerald-300 hover:bg-emerald-100'
                                : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                            }`}
                          >
                            {isCompleted ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                            )}
                            <span>
                              {isCompleted
                                ? lang === 'kn'
                                  ? 'ಪೂರ್ಣಗೊಂಡಿದೆ'
                                  : 'Completed'
                                : lang === 'kn'
                                ? 'ಬಾಕಿ ಇದೆ'
                                : 'Pending'}
                            </span>
                          </button>

                          {confirmDeleteId === batch.batchId ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleDeleteBatch(batch.batchId)}
                                className="px-2.5 py-1.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                              >
                                {lang === 'kn' ? 'ಖಚಿತ ಅಳಿಸಿ' : 'Confirm Delete'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
                              >
                                {lang === 'kn' ? 'ರದ್ದು' : 'Cancel'}
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(batch.batchId)}
                              aria-label={lang === 'kn' ? 'ಅಳಿಸಿ' : 'Delete submission'}
                              className="p-1.5 text-slate-500 hover:text-red-700 bg-white hover:bg-red-50 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* PAN Card Operator Fast-Apply Desk (1-Click Copy + Rural e-Services Portal Launcher) */}
                      {(batch.serviceId === 'pan-new' || batch.serviceId === 'pan-correction') && (
                        <div className="px-5 py-3.5 bg-[#EFF6FF] border-b border-blue-200 flex flex-col gap-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-xs font-bold text-[#0A1E3D]">
                              {lang === 'kn'
                                ? 'Rural e-Services 1-Click Fast Apply (ವಿವರ ಕಾಪಿ ಮಾಡಿ ಪೋರ್ಟಲ್‌ನಲ್ಲಿ ಪೇಸ್ಟ್ ಮಾಡಿ):'
                                : 'PAN Agent Portal 1-Click Copy Desk:'}
                            </div>
                            <a
                              href={
                                agentPanPortalUrl || 'https://ruraleservices.com/agent/register_pan'
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#002970] hover:bg-blue-900 rounded-lg transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                              <span>
                                {lang === 'kn'
                                  ? 'Rural e-Services ನಲ್ಲಿ Apply ಮಾಡಿ'
                                  : 'Open Rural e-Services PAN Portal'}
                              </span>
                            </a>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {(
                              [
                                {
                                  key: 'name',
                                  label: lang === 'kn' ? 'ಹೆಸರು' : 'Name',
                                  value: batch.name,
                                },
                                batch.panDetails?.fatherName
                                  ? {
                                      key: 'father',
                                      label: lang === 'kn' ? 'ತಂದೆ' : 'Father',
                                      value: batch.panDetails.fatherName,
                                    }
                                  : null,
                                batch.panDetails?.dob
                                  ? {
                                      key: 'dob',
                                      label: 'DOB',
                                      value: batch.panDetails.dob,
                                    }
                                  : null,
                                {
                                  key: 'phone',
                                  label: lang === 'kn' ? 'ಮೊಬೈಲ್' : 'Mobile',
                                  value: batch.phone,
                                },
                                batch.email
                                  ? {
                                      key: 'email',
                                      label: 'Email',
                                      value: batch.email,
                                    }
                                  : null,
                                batch.panDetails?.existingPan
                                  ? {
                                      key: 'oldpan',
                                      label: lang === 'kn' ? 'ಹಳೆಯ PAN' : 'Old PAN',
                                      value: batch.panDetails.existingPan,
                                    }
                                  : null,
                                batch.panDetails?.correctionDetails
                                  ? {
                                      key: 'corr',
                                      label: lang === 'kn' ? 'ತಿದ್ದುಪಡಿ' : 'Correction',
                                      value: batch.panDetails.correctionDetails,
                                    }
                                  : null,
                                batch.village
                                  ? {
                                      key: 'village',
                                      label: lang === 'kn' ? 'ಗ್ರಾಮ' : 'Village',
                                      value: batch.village,
                                    }
                                  : null,
                              ].filter(Boolean) as Array<{ key: string; label: string; value: string }>
                            ).map((field) => {
                              const compoundKey = `${batch.batchId}:${field.key}`;
                              const isCopied = copiedKey === compoundKey;
                              return (
                                <button
                                  key={field.key}
                                  type="button"
                                  onClick={() => {
                                    void navigator.clipboard.writeText(field.value);
                                    setCopiedKey(compoundKey);
                                    window.setTimeout(() => {
                                      setCopiedKey((prev) => (prev === compoundKey ? null : prev));
                                    }, 1800);
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] bg-white hover:bg-blue-50 border border-blue-200 rounded-md text-slate-800 cursor-pointer transition-colors"
                                  title="Click to copy"
                                >
                                  <span className="font-semibold text-slate-500">{field.label}:</span>
                                  <span className="font-mono font-bold text-slate-900 max-w-[180px] truncate">
                                    {field.value}
                                  </span>
                                  {isCopied ? (
                                    <CheckCircle2
                                      className="w-3 h-3 text-emerald-700 shrink-0"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <Copy className="w-3 h-3 text-blue-700 shrink-0" aria-hidden="true" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Instant Print Operator & 1-Click Delivery Desk (Private Portal Links NEVER visible to Citizens) */}
                      {(batch.instantDetails ||
                        batch.serviceId === 'ration-print' ||
                        batch.serviceId === 'voter-print' ||
                        batch.serviceId === 'aadhaar-pan-find' ||
                        batch.serviceId === 'birth-cert' ||
                        batch.serviceId === 'death-cert' ||
                        batch.serviceId === 'cibil-score' ||
                        batch.serviceId === 'rtc-print' ||
                        batch.serviceId === 'ec-print' ||
                        batch.serviceId === 'mr-print' ||
                        batch.serviceId === 'abha-card' ||
                        batch.serviceId === 'pan-new' ||
                        batch.serviceId === 'pan-correction') && (
                        <div className="px-5 py-3.5 bg-emerald-50/70 border-b border-emerald-200 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              {batch.instantDetails && (
                                <>
                                  <span className="text-xs font-bold text-emerald-950">
                                    {lang === 'kn' ? 'ನಾಗರಿಕರು ನಮೂದಿಸಿದ ಸಂಖ್ಯೆ:' : 'Entered Number:'}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void navigator.clipboard.writeText(
                                        batch.instantDetails?.lookupNumber || ''
                                      );
                                      const ck = `${batch.batchId}:lookup`;
                                      setCopiedKey(ck);
                                      setTimeout(
                                        () => setCopiedKey((p) => (p === ck ? null : p)),
                                        1800
                                      );
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border border-emerald-400 rounded-md text-xs font-mono font-extrabold text-slate-950 cursor-pointer"
                                  >
                                    <span>{batch.instantDetails.lookupNumber}</span>
                                    {copiedKey === `${batch.batchId}:lookup` ? (
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5 text-blue-700" />
                                    )}
                                  </button>
                                  {batch.instantDetails.extraInfo && (
                                    <span className="text-xs text-slate-700 font-medium">
                                      ({batch.instantDetails.extraInfo})
                                    </span>
                                  )}
                                </>
                              )}
                            </div>

                            {batch.instantDetails && (
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  disabled={requestingOtpBatchId === batch.batchId}
                                  onClick={() => void handleRequestCitizenOtp(batch)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-amber-950 bg-amber-200 hover:bg-amber-300 border border-amber-400 rounded-lg cursor-pointer"
                                >
                                  {requestingOtpBatchId === batch.batchId ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                  ) : (
                                    <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                  <span>
                                    {lang === 'kn'
                                      ? 'ನಾಗರಿಕರಿಂದ OTP ಕೇಳಿ'
                                      : 'Request OTP from Citizen'}
                                  </span>
                                </button>

                                <a
                                  href={
                                    batch.serviceId === 'ration-print'
                                      ? rationPortalUrl
                                      : batch.serviceId === 'voter-print'
                                      ? voterPortalUrl
                                      : batch.serviceId === 'aadhaar-pan-find'
                                      ? panFindPortalUrl
                                      : batch.serviceId === 'birth-cert'
                                      ? birthPortalUrl
                                      : batch.serviceId === 'cibil-score'
                                      ? cibilPortalUrl
                                      : batch.serviceId === 'rtc-print'
                                      ? rtcPortalUrl
                                      : batch.serviceId === 'ec-print'
                                      ? ecPortalUrl
                                      : batch.serviceId === 'mr-print'
                                      ? mrPortalUrl
                                      : batch.serviceId === 'abha-card'
                                      ? abhaPortalUrl
                                      : deathPortalUrl
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg"
                                >
                                  <ExternalLink className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                                  <span>
                                    {lang === 'kn'
                                      ? 'ಖಾಸಗಿ ಪೋರ್ಟಲ್ ತೆರೆಯಿರಿ (Owner)'
                                      : 'Open Private Print Portal'}
                                  </span>
                                </a>
                              </div>
                            )}
                          </div>

                          {batch.instantDetails &&
                            (batch.instantDetails.dob ||
                              batch.instantDetails.aadhaarNumber ||
                              batch.instantDetails.email) && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
                                <div className="bg-white border border-emerald-300 rounded-lg px-2.5 py-1.5 text-[11px]">
                                  <span className="text-[10px] font-semibold text-slate-500 block">
                                    Full Name / Mobile
                                  </span>
                                  <span className="font-bold text-slate-900 block truncate">
                                    {batch.name}
                                  </span>
                                  <span className="font-mono text-slate-700">{batch.phone}</span>
                                </div>
                                {batch.instantDetails.dob && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void navigator.clipboard.writeText(
                                        batch.instantDetails?.dob || ''
                                      );
                                      const ck = `${batch.batchId}:dob`;
                                      setCopiedKey(ck);
                                      setTimeout(
                                        () => setCopiedKey((p) => (p === ck ? null : p)),
                                        1800
                                      );
                                    }}
                                    className="bg-white hover:bg-emerald-50 border border-emerald-300 rounded-lg px-2.5 py-1.5 text-left text-[11px] cursor-pointer"
                                  >
                                    <span className="text-[10px] font-semibold text-slate-500 flex items-center justify-between">
                                      <span>DOB</span>
                                      {copiedKey === `${batch.batchId}:dob` ? (
                                        <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                                      ) : (
                                        <Copy className="w-3 h-3 text-blue-700" />
                                      )}
                                    </span>
                                    <span className="font-mono font-bold text-slate-950">
                                      {batch.instantDetails.dob}
                                    </span>
                                  </button>
                                )}
                                {batch.instantDetails.aadhaarNumber && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void navigator.clipboard.writeText(
                                        batch.instantDetails?.aadhaarNumber || ''
                                      );
                                      const ck = `${batch.batchId}:aadhaar`;
                                      setCopiedKey(ck);
                                      setTimeout(
                                        () => setCopiedKey((p) => (p === ck ? null : p)),
                                        1800
                                      );
                                    }}
                                    className="bg-white hover:bg-emerald-50 border border-emerald-300 rounded-lg px-2.5 py-1.5 text-left text-[11px] cursor-pointer"
                                  >
                                    <span className="text-[10px] font-semibold text-slate-500 flex items-center justify-between">
                                      <span>Aadhaar No</span>
                                      {copiedKey === `${batch.batchId}:aadhaar` ? (
                                        <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                                      ) : (
                                        <Copy className="w-3 h-3 text-blue-700" />
                                      )}
                                    </span>
                                    <span className="font-mono font-bold text-slate-950">
                                      {batch.instantDetails.aadhaarNumber}
                                    </span>
                                  </button>
                                )}
                                {batch.instantDetails.email && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void navigator.clipboard.writeText(
                                        batch.instantDetails?.email || ''
                                      );
                                      const ck = `${batch.batchId}:email`;
                                      setCopiedKey(ck);
                                      setTimeout(
                                        () => setCopiedKey((p) => (p === ck ? null : p)),
                                        1800
                                      );
                                    }}
                                    className="bg-white hover:bg-emerald-50 border border-emerald-300 rounded-lg px-2.5 py-1.5 text-left text-[11px] cursor-pointer min-w-0"
                                  >
                                    <span className="text-[10px] font-semibold text-slate-500 flex items-center justify-between">
                                      <span>Email ID</span>
                                      {copiedKey === `${batch.batchId}:email` ? (
                                        <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                                      ) : (
                                        <Copy className="w-3 h-3 text-blue-700" />
                                      )}
                                    </span>
                                    <span className="font-medium text-slate-950 block truncate">
                                      {batch.instantDetails.email}
                                    </span>
                                  </button>
                                )}
                              </div>
                            )}

                          {batch.autoFetchMessage && batch.status !== 'completed' && (
                            <p className="text-[11px] font-medium text-amber-950 bg-amber-100/70 border border-amber-300 rounded-lg px-3 py-1.5">
                              {batch.autoFetchMessage}
                            </p>
                          )}

                          {batch.portalOtp && (
                            <div className="rounded-lg bg-amber-50 border border-amber-300 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-amber-950 flex items-center gap-1.5">
                                <KeyRound className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                                <span>
                                  {batch.portalOtp.citizenOtp
                                    ? lang === 'kn'
                                      ? 'ನಾಗರಿಕರು ಕಳುಹಿಸಿದ Portal OTP:'
                                      : 'Citizen Submitted Portal OTP:'
                                    : lang === 'kn'
                                    ? 'ನಾಗರಿಕರಿಗೆ OTP ಪ್ರಾಂಪ್ಟ್ ಕಳುಹಿಸಲಾಗಿದೆ (ನಿರೀಕ್ಷಿಸಲಾಗುತ್ತಿದೆ...)'
                                    : 'OTP Prompt Sent to Citizen (Waiting for Citizen...)'}
                                </span>
                              </span>
                              {batch.portalOtp.citizenOtp && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    void navigator.clipboard.writeText(
                                      batch.portalOtp?.citizenOtp || ''
                                    );
                                    const ck = `${batch.batchId}:otp`;
                                    setCopiedKey(ck);
                                    setTimeout(
                                      () => setCopiedKey((p) => (p === ck ? null : p)),
                                      1800
                                    );
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-white border-2 border-emerald-500 rounded-md text-xs font-mono font-extrabold text-emerald-950 cursor-pointer"
                                >
                                  <span>{batch.portalOtp.citizenOtp}</span>
                                  {copiedKey === `${batch.batchId}:otp` ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5 text-blue-700" />
                                  )}
                                </button>
                              )}
                            </div>
                          )}

                          {batch.instantDetails && !batch.payment && (
                            <div className="rounded-lg bg-white/80 border border-amber-300 p-2.5 space-y-2">
                              <p className="text-[11px] font-bold text-amber-950">
                                {lang === 'kn'
                                  ? 'ಪಾವತಿಗೂ ಮುನ್ನ ವಾಟರ್‌ಮಾರ್ಕ್ ಪ್ರಿವ್ಯೂ ಕಳುಹಿಸಿ (ಪಾವತಿ ನಂತರವೇ ಸ್ವಚ್ಛ ಡೌನ್‌ಲೋಡ್):'
                                  : 'Send Watermarked Preview Before Payment (Clean Download Unlocks After Pay):'}
                              </p>
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                <input
                                  type="text"
                                  value={previewSummaryMap[batch.batchId] || ''}
                                  onChange={(e) =>
                                    setPreviewSummaryMap((prev) => ({
                                      ...prev,
                                      [batch.batchId]: e.target.value,
                                    }))
                                  }
                                  placeholder={
                                    lang === 'kn'
                                      ? 'ಪ್ರಿವ್ಯೂ ವಿವರ (ಉದಾ: ಕಾರ್ಡ್ ಸದಸ್ಯರ ಹೆಸರು)'
                                      : 'Preview summary note (e.g. Cardholder Name)'
                                  }
                                  className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900"
                                />
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-lg text-xs font-bold text-amber-950 cursor-pointer whitespace-nowrap">
                                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span className="max-w-[140px] truncate">
                                    {previewFileMap[batch.batchId]?.name ||
                                      (lang === 'kn' ? 'ಪ್ರಿವ್ಯೂ ಚಿತ್ರ/PDF' : 'Preview Img/PDF')}
                                  </span>
                                  <input
                                    type="file"
                                    accept="application/pdf,image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0] || null;
                                      setPreviewFileMap((prev) => ({
                                        ...prev,
                                        [batch.batchId]: f,
                                      }));
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  disabled={deliveringPreviewBatchId === batch.batchId}
                                  onClick={() => void handleDeliverPreview(batch)}
                                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
                                >
                                  {deliveringPreviewBatchId === batch.batchId ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                  ) : (
                                    <Eye className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                                  )}
                                  <span>
                                    {lang === 'kn' ? 'ವಾಟರ್‌ಮಾರ್ಕ್ ಪ್ರಿವ್ಯೂ ಕಳುಹಿಸಿ' : 'Send Watermarked Preview'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          )}

                          {batch.deliveredResult && (
                            <div className="rounded-lg bg-white border border-emerald-400 px-3 py-2 text-xs text-emerald-950 flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold">
                                {lang === 'kn' ? 'ನಾಗರಿಕರಿಗೆ ಕಳುಹಿಸಲಾಗಿದೆ:' : 'Delivered to Citizen:'}{' '}
                                {batch.deliveredResult.resultText ||
                                  (lang === 'kn' ? 'ಪ್ರಿಂಟ್ PDF ಅಪ್‌ಲೋಡ್ ಆಗಿದೆ' : 'Print File Uploaded')}
                              </span>
                              <span className="font-mono text-[11px] text-slate-500">
                                {new Date(batch.deliveredResult.deliveredAt).toLocaleString()}
                              </span>
                            </div>
                          )}

                          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                            <input
                              type="text"
                              value={deliverResultTextMap[batch.batchId] || ''}
                              onChange={(e) =>
                                setDeliverResultTextMap((prev) => ({
                                  ...prev,
                                  [batch.batchId]: e.target.value,
                                }))
                              }
                              placeholder={
                                batch.serviceId === 'aadhaar-pan-find'
                                  ? lang === 'kn'
                                    ? 'ಪತ್ತೆಯಾದ PAN ನಂಬರ್ ನಮೂದಿಸಿ (ಉದಾ: ABCDE1234F)'
                                    : 'Enter found PAN number (e.g. ABCDE1234F)'
                                  : lang === 'kn'
                                  ? 'ಸಂದೇಶ / ಕಾರ್ಡ್ ಸಂಖ್ಯೆ (ಐಚ್ಛಿಕ) ಅಥವಾ Clean Print PDF ಆಯ್ಕೆಮಾಡಿ'
                                  : 'Optional result note (or attach Clean Print PDF/Image)'
                              }
                              className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900"
                            />

                            <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-blue-50 border border-blue-300 rounded-lg text-xs font-bold text-[#0A1E3D] cursor-pointer whitespace-nowrap">
                              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                              <span className="max-w-[140px] truncate">
                                {deliverFileMap[batch.batchId]?.name ||
                                  (lang === 'kn' ? 'Clean Print PDF / ಚಿತ್ರ' : 'Clean Print PDF/Img')}
                              </span>
                              <input
                                type="file"
                                accept="application/pdf,image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0] || null;
                                  setDeliverFileMap((prev) => ({
                                    ...prev,
                                    [batch.batchId]: f,
                                  }));
                                  e.target.value = '';
                                }}
                              />
                            </label>

                            <button
                              type="button"
                              disabled={deliveringBatchId === batch.batchId}
                              onClick={() => void handleDeliverBatchResult(batch)}
                              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
                            >
                              {deliveringBatchId === batch.batchId ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>
                                {lang === 'kn'
                                  ? 'ಸ್ವಚ್ಛ ಪ್ರಿಂಟ್ ಕಳುಹಿಸಿ (Deliver)'
                                  : 'Deliver Clean Print'}
                              </span>
                            </button>
                          </div>

                          {deliverErrMap[batch.batchId] && (
                            <p className="text-xs font-bold text-red-700">
                              {deliverErrMap[batch.batchId]}
                            </p>
                          )}
                        </div>
                      )}

                      {/* 6 Dedicated Document Columns Grid */}
                      <div className="p-4 sm:p-5">
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                          {sixColumns.map((docItem, colIdx) => {
                            const isPanBatch =
                              batch.serviceId === 'pan-new' || batch.serviceId === 'pan-correction';
                            const isPhotoBatch =
                              batch.serviceId === 'photo-studio-digital' ||
                              batch.serviceId === 'photo-studio-print';
                            const panColNamesKn = [
                              'ಫೋಟೋ',
                              'SSLC (DOB)',
                              'ಆಧಾರ್ (Address)',
                              'ಸಹಿ (Sign)',
                              'ಹಳೆಯ PAN / ಇತರೆ',
                              'Paytm ರಶೀದಿ',
                            ];
                            const panColNamesEn = [
                              'Photo',
                              'SSLC (DOB)',
                              'Aadhaar',
                              'Signature',
                              'Old PAN / Extra',
                              'Paytm Receipt',
                            ];
                            const photoColNamesKn = [
                              'ಪಾಸ್‌ಪೋರ್ಟ್ HD',
                              'ಪ್ರಿಂಟ್ ಶೀಟ್',
                              'ಕಾಲಮ್ 3',
                              'ಕಾಲಮ್ 4',
                              'ಕಾಲಮ್ 5',
                              'Paytm ರಶೀದಿ',
                            ];
                            const photoColNamesEn = [
                              'Passport HD',
                              'Print Sheet',
                              'Column 3',
                              'Column 4',
                              'Column 5',
                              'Paytm Receipt',
                            ];
                            const colTitle = isPanBatch
                              ? lang === 'kn'
                                ? panColNamesKn[colIdx]
                                : panColNamesEn[colIdx]
                              : isPhotoBatch
                              ? lang === 'kn'
                                ? photoColNamesKn[colIdx]
                                : photoColNamesEn[colIdx]
                              : lang === 'kn'
                              ? `ಕಾಲಮ್ ${colIdx + 1}`
                              : `Column ${colIdx + 1}`;

                            return (
                              <div key={colIdx} className="flex flex-col gap-1.5">
                                <div className="text-[11px] font-bold text-slate-600 px-0.5 flex items-center justify-between">
                                  <span>{colTitle}</span>
                                  {docItem && (
                                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                                  )}
                                </div>

                              {docItem ? (
                                <ProtectedAdminDocCell
                                  token={adminToken}
                                  batchId={batch.batchId}
                                  file={docItem}
                                  lang={lang}
                                  onPreview={(file, blobUrl) =>
                                    setPreviewModal({
                                      batchId: batch.batchId,
                                      file,
                                      blobUrl,
                                    })
                                  }
                                  onDownload={(bId, file) =>
                                    void handleSecureDownload(bId, file)
                                  }
                                />
                              ) : (
                                <div className="rounded-xl border border-dashed border-slate-200 bg-[#F3F6FA]/60 h-full min-h-[150px] flex flex-col items-center justify-center text-[11px] text-slate-400">
                                  <span>{lang === 'kn' ? 'ದಾಖಲೆ ಇಲ್ಲ' : 'Empty'}</span>
                                </div>
                              )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Document Zoom / Download Lightbox */}
      {previewModal && adminToken && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewModal(null)}
          className="fixed inset-0 z-50 bg-[#0A1E3D]/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {previewModal.file.originalName}
                </h3>
                <p className="text-xs font-mono text-slate-500 tabular-nums">
                  {formatBytes(previewModal.file.sizeBytes)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    void handleSecureDownload(previewModal.batchId, previewModal.file)
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'kn' ? 'ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ' : 'Download'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  aria-label="Close"
                  className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {previewModal.blobUrl && previewModal.file.mimeType.startsWith('image/') ? (
              <div className="bg-[#F3F6FA] rounded-xl border border-slate-200 p-2 flex justify-center">
                <img
                  src={previewModal.blobUrl}
                  alt={previewModal.file.originalName}
                  className="max-h-[68vh] w-auto object-contain rounded"
                />
              </div>
            ) : (
              <div className="bg-[#F3F6FA] rounded-xl border border-slate-200 py-14 flex flex-col items-center justify-center gap-3 text-slate-700">
                <FileText className="w-12 h-12 text-blue-900" aria-hidden="true" />
                <p className="text-sm font-semibold">
                  {lang === 'kn'
                    ? 'PDF ಫೈಲ್ ಪೂರ್ಣವಾಗಿ ನೋಡಲು ಡೌನ್‌ಲೋಡ್ ಬಟನ್ ಒತ್ತಿ.'
                    : 'Click Download above to open this PDF document.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
