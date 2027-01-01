import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  CreditCard,
  Download,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Phone,
  Printer,
  RefreshCw,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Upload,
  User,
  UserPlus,
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { Language } from '../data/servicesData';
import { auth, googleProvider } from '../firebase';
import {
  getCitizenProfileFromCloud,
  listMyApplicationsFromCloud,
  saveApplicationToCloud,
  saveCitizenProfileToCloud,
  subscribeToMyApplicationsInCloud,
} from '../utils/cloudPortalStore';
import { CitizenInstantPrintDesk } from './CitizenInstantPrintDesk';
import { CitizenPanDesk } from './CitizenPanDesk';
import { CitizenServicesDesk } from './CitizenServicesDesk';
import { PhotoStudioDesk } from './PhotoStudioDesk';
import { AutoToolsDesk } from './AutoToolsDesk';

export interface ClientProfile {
  clientId: string;
  userId: string;
  name: string;
  phone: string;
  email: string;
  createdAt: string;
}

interface ClientSubmissionFile {
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  slotIndex: number;
  isDeliveredResult?: boolean;
  isPreviewOnly?: boolean;
}

interface ClientSubmissionItem {
  batchId: string;
  referenceId: string;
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
    serviceKey: string;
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
    citizenOtp?: string;
    requestedAt?: string;
    submittedAt?: string;
  };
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
  status: 'pending' | 'completed';
  createdAt: string;
  files: ClientSubmissionFile[];
}

interface ClientPortalProps {
  lang: Language;
  clientToken: string | null;
  clientProfile: ClientProfile | null;
  initialTab?: 'login' | 'register';
  onAuthSuccess: (token: string, profile: ClientProfile) => void;
  onLogout: () => void;
  onBackHome: () => void;
  onStartUpload: () => void;
  onToggleLang: (next: Language) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ClientPortal({
  lang,
  clientToken,
  clientProfile,
  initialTab = 'register',
  onAuthSuccess,
  onLogout,
  onBackHome,
  onStartUpload,
  onToggleLang,
}: ClientPortalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialTab);
  const [otpConfig, setOtpConfig] = useState<{
    emailConfigured: boolean;
    smsConfigured: boolean;
    smsActive: boolean;
    smsDepleted: boolean;
  } | null>(null);

  // Login form state (Step 1: Credentials, Step 2: OTP Verification, Step 3: Forgot Password)
  const [loginUserId, setLoginUserId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginStep, setLoginStep] = useState<'credentials' | 'otp' | 'forgot'>('credentials');
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotChallengeId, setForgotChallengeId] = useState<string | null>(null);
  const [forgotMaskedEmail, setForgotMaskedEmail] = useState('');
  const [forgotOtpCode, setForgotOtpCode] = useState('');
  const [forgotNewPassword, setForgotNewPassword] = useState('');
  const [loginSmsRequired, setLoginSmsRequired] = useState(true);
  const [loginPreAuthToken, setLoginPreAuthToken] = useState<string | null>(null);
  const [loginMaskedPhone, setLoginMaskedPhone] = useState('');
  const [loginMaskedEmail, setLoginMaskedEmail] = useState('');
  const [loginMobileChallengeId, setLoginMobileChallengeId] = useState<string | null>(null);
  const [loginEmailChallengeId, setLoginEmailChallengeId] = useState<string | null>(null);
  const [loginMobileCode, setLoginMobileCode] = useState('');
  const [loginEmailCode, setLoginEmailCode] = useState('');
  const [loginMobileToken, setLoginMobileToken] = useState<string | null>(null);
  const [loginEmailToken, setLoginEmailToken] = useState<string | null>(null);
  const [loginMobileCooldown, setLoginMobileCooldown] = useState(0);
  const [loginEmailCooldown, setLoginEmailCooldown] = useState(0);
  const [resendingChannel, setResendingChannel] = useState<'mobile' | 'email' | null>(null);

  // Registration form state (Name, Mobile No + OTP, Email + OTP, User ID, Password)
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regUserId, setRegUserId] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');

  const [regMobileChallengeId, setRegMobileChallengeId] = useState<string | null>(null);
  const [regMobileCode, setRegMobileCode] = useState('');
  const [regMobileToken, setRegMobileToken] = useState<string | null>(null);
  const [regMobileBusy, setRegMobileBusy] = useState(false);
  const [regMobileCooldown, setRegMobileCooldown] = useState(0);

  const [regEmailChallengeId, setRegEmailChallengeId] = useState<string | null>(null);
  const [regEmailCode, setRegEmailCode] = useState('');
  const [regEmailToken, setRegEmailToken] = useState<string | null>(null);
  const [regEmailBusy, setRegEmailBusy] = useState(false);
  const [regEmailCooldown, setRegEmailCooldown] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Logged-in dashboard state & submissions
  const [dashboardTab, setDashboardTab] = useState<'instant' | 'cibil' | 'pan' | 'services' | 'photo' | 'tools'>('instant');
  const [submissions, setSubmissions] = useState<ClientSubmissionItem[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [submissionErr, setSubmissionErr] = useState<string | null>(null);
  const [historyOtpInputMap, setHistoryOtpInputMap] = useState<Record<string, string>>({});
  const [historyOtpBusyId, setHistoryOtpBusyId] = useState<string | null>(null);

  // Google Permanent Cloud Account (Firestore) onboarding / link state
  const [googleBusy, setGoogleBusy] = useState(false);
  const [googlePendingSetup, setGooglePendingSetup] = useState<{
    email: string;
    name: string;
    phone: string;
    userId: string;
  } | null>(null);
  const [cloudUid, setCloudUid] = useState<string | null>(() => auth.currentUser?.uid || null);

  useEffect(() => {
    setMode(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setErrorMsg(null);
    setInfoMsg(null);
  }, [mode, lang]);

  useEffect(() => {
    let active = true;
    fetch('/api/otp/config-status')
      .then(
        (res) =>
          res.json() as Promise<{
            emailConfigured: boolean;
            smsConfigured: boolean;
            smsActive?: boolean;
            smsDepleted?: boolean;
          }>
      )
      .then((data) => {
        if (active) {
          const smsConfigured = Boolean(data.smsConfigured);
          const smsActive =
            typeof data.smsActive === 'boolean' ? data.smsActive : smsConfigured;
          setOtpConfig({
            emailConfigured: Boolean(data.emailConfigured),
            smsConfigured,
            smsActive,
            smsDepleted: Boolean(data.smsDepleted ?? (smsConfigured && !smsActive)),
          });
        }
      })
      .catch(() => {
        // ignore status check failures
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRegMobileCooldown((c) => (c > 0 ? c - 1 : 0));
      setRegEmailCooldown((c) => (c > 0 ? c - 1 : 0));
      setLoginMobileCooldown((c) => (c > 0 ? c - 1 : 0));
      setLoginEmailCooldown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const fetchSubmissions = useCallback(
    async (token: string) => {
      setLoadingSubmissions(true);
      setSubmissionErr(null);
      try {
        const res = await fetch('/api/client/submissions', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.status === 401) {
          onLogout();
          return;
        }
        const serverItems: ClientSubmissionItem[] = res.ok
          ? (((await res.json()) as { submissions?: ClientSubmissionItem[] }).submissions || [])
          : [];

        const uid = auth.currentUser?.uid;
        let cloudItems: ClientSubmissionItem[] = [];
        if (uid && auth.currentUser?.emailVerified) {
          const cloudRecords = await listMyApplicationsFromCloud(uid).catch(() => []);
          cloudItems = cloudRecords.map((rec) => ({
            batchId: rec.batchId,
            referenceId: rec.referenceId,
            serviceId: rec.serviceId,
            serviceLabel: rec.serviceLabel,
            village: rec.village,
            notes: rec.notes,
            ...(rec.applicationType === 'new' || rec.applicationType === 'correction'
              ? {
                  panDetails: {
                    applicationType: rec.applicationType,
                    ...(rec.dob ? { dob: rec.dob } : {}),
                    ...(rec.fatherName ? { fatherName: rec.fatherName } : {}),
                    ...(rec.existingPan ? { existingPan: rec.existingPan } : {}),
                    ...(rec.correctionDetails
                      ? { correctionDetails: rec.correctionDetails }
                      : {}),
                  },
                }
              : {}),
            ...(rec.paymentMethod === 'paytm_qr' ||
            rec.paymentMethod === 'paytm_swipe' ||
            rec.paymentMethod === 'razorpay' ||
            rec.paymentMethod === 'cashfree'
              ? {
                  payment: {
                    method: rec.paymentMethod,
                    amount: rec.paymentAmount,
                    transactionId: rec.paymentUtr,
                    status: 'submitted' as const,
                    paidAt: rec.createdAt,
                  },
                }
              : {}),
            status: rec.status,
            createdAt: rec.createdAt,
            files: rec.fileNames.map((fname, idx) => ({
              fileId: `cloud-${idx}`,
              originalName: fname,
              mimeType: 'application/octet-stream',
              sizeBytes: 0,
              slotIndex: idx,
            })),
          }));
        }

        const mergedMap = new Map<string, ClientSubmissionItem>();
        for (const c of cloudItems) {
          mergedMap.set(c.batchId, c);
        }
        for (const s of serverItems) {
          const prev = mergedMap.get(s.batchId);
          const mergedStatus =
            s.status === 'completed' || prev?.status === 'completed' ? 'completed' : 'pending';
          mergedMap.set(s.batchId, prev ? { ...s, status: mergedStatus } : s);
        }
        const merged = Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setSubmissions(merged);
      } catch {
        setSubmissionErr(
          lang === 'kn'
            ? 'ನಿಮ್ಮ ಅರ್ಜಿ ವಿವರಗಳನ್ನು ತರಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
            : 'Could not load your submitted requests.'
        );
      } finally {
        setLoadingSubmissions(false);
      }
    },
    [lang, onLogout]
  );

  useEffect(() => {
    if (clientToken) {
      void fetchSubmissions(clientToken);
    }
  }, [clientToken, fetchSubmissions]);

  useEffect(() => {
    if (!clientToken) return;
    const hasPendingInstant = submissions.some(
      (s) => s.status === 'pending' && Boolean(s.instantDetails)
    );
    if (!hasPendingInstant) return;
    const timer = window.setInterval(() => {
      void fetchSubmissions(clientToken);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [clientToken, submissions, fetchSubmissions]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setCloudUid(user?.uid || null);
      if (!user || !user.emailVerified || clientToken) return;
      try {
        const cloudProfile = await getCitizenProfileFromCloud(user.uid);
        if (!cloudProfile) return;
        const idToken = await user.getIdToken();
        const res = await fetch('/api/client/google-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            idToken,
            name: cloudProfile.name,
            phone: cloudProfile.phone,
            userId: cloudProfile.userId,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          client?: ClientProfile;
        };
        if (res.ok && data.token && data.client) {
          onAuthSuccess(data.token, data.client);
        }
      } catch {
        // user can manually click sign-in if session restore skipped
      }
    });
    return unsub;
  }, [clientToken, onAuthSuccess]);

  useEffect(() => {
    if (!clientToken || !cloudUid || !auth.currentUser?.emailVerified) return;
    const unsub = subscribeToMyApplicationsInCloud(
      cloudUid,
      (cloudRecords) => {
        setSubmissions((prev) => {
          const mergedMap = new Map<string, ClientSubmissionItem>();
          for (const item of prev) {
            mergedMap.set(item.batchId, item);
          }
          for (const rec of cloudRecords) {
            const existing = mergedMap.get(rec.batchId);
            if (existing) {
              const nextStatus =
                existing.status === 'completed' || rec.status === 'completed'
                  ? 'completed'
                  : 'pending';
              mergedMap.set(rec.batchId, { ...existing, status: nextStatus });
            } else {
              mergedMap.set(rec.batchId, {
                batchId: rec.batchId,
                referenceId: rec.referenceId,
                serviceId: rec.serviceId,
                serviceLabel: rec.serviceLabel,
                village: rec.village,
                notes: rec.notes,
                ...(rec.applicationType === 'new' || rec.applicationType === 'correction'
                  ? {
                      panDetails: {
                        applicationType: rec.applicationType,
                        ...(rec.dob ? { dob: rec.dob } : {}),
                        ...(rec.fatherName ? { fatherName: rec.fatherName } : {}),
                        ...(rec.existingPan ? { existingPan: rec.existingPan } : {}),
                        ...(rec.correctionDetails
                          ? { correctionDetails: rec.correctionDetails }
                          : {}),
                      },
                    }
                  : {}),
                ...(rec.paymentMethod === 'paytm_qr' ||
                rec.paymentMethod === 'paytm_swipe' ||
                rec.paymentMethod === 'razorpay' ||
                rec.paymentMethod === 'cashfree'
                  ? {
                      payment: {
                        method: rec.paymentMethod,
                        amount: rec.paymentAmount,
                        transactionId: rec.paymentUtr,
                        status: 'submitted' as const,
                        paidAt: rec.createdAt,
                      },
                    }
                  : {}),
                status: rec.status,
                createdAt: rec.createdAt,
                files: rec.fileNames.map((fname, idx) => ({
                  fileId: `cloud-${idx}`,
                  originalName: fname,
                  mimeType: 'application/octet-stream',
                  sizeBytes: 0,
                  slotIndex: idx,
                })),
              });
            }
          }
          return Array.from(mergedMap.values()).sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        });
      },
      () => {
        // fallback polling handles transient listener issues
      }
    );
    return unsub;
  }, [clientToken, cloudUid]);

  const suggestUserId = () => {
    const cleanWord =
      regName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 8) || 'citizen';
    const digits =
      regPhone.replace(/\D/g, '').slice(-4) ||
      String(Math.floor(1000 + Math.random() * 9000));
    setRegUserId(`${cleanWord}${digits}`);
  };

  const handleSendRegOtp = async (channel: 'mobile' | 'email') => {
    setErrorMsg(null);
    setInfoMsg(null);

    const target = channel === 'mobile' ? regPhone.trim() : regEmail.trim();
    if (!target) {
      setErrorMsg(
        channel === 'mobile'
          ? lang === 'kn'
            ? 'ದಯವಿಟ್ಟು ಮೊದಲು 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ನಂಬರ್ ನಮೂದಿಸಿ.'
            : 'Please enter a 10-digit mobile number first.'
          : lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಮೊದಲು ಸರಿಯಾದ ಇಮೇಲ್ ವಿಳಾಸ ನಮೂದಿಸಿ.'
          : 'Please enter a valid email address first.'
      );
      return;
    }

    if (channel === 'mobile') setRegMobileBusy(true);
    else setRegEmailBusy(true);

    try {
      const res = await fetch('/api/client/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel, target }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        challengeId?: string;
        maskedTarget?: string;
        skippedSmsDueToBalance?: boolean;
        smsActive?: boolean;
        error?: string;
      };
      if (res.ok && data.skippedSmsDueToBalance) {
        setOtpConfig((prev) =>
          prev
            ? { ...prev, smsActive: false, smsDepleted: true }
            : {
                emailConfigured: true,
                smsConfigured: true,
                smsActive: false,
                smsDepleted: true,
              }
        );
        setRegMobileChallengeId(null);
        setRegMobileCode('');
        setRegMobileToken(null);
        setInfoMsg(
          lang === 'kn'
            ? 'SMS ಬ್ಯಾಲೆನ್ಸ್ ಮುಗಿದಿರುವುದರಿಂದ ಮೊಬೈಲ್ OTP ಅನ್ನು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಆಫ್ ಮಾಡಲಾಗಿದೆ. ದಯವಿಟ್ಟು Email OTP ಮಾತ್ರ ದೃಢೀಕರಿಸಿ.'
            : 'SMS balance is exhausted, so Mobile OTP has been turned off automatically. Please complete verification via Email OTP.'
        );
        return;
      }

      if (!res.ok || !data.challengeId) {
        setErrorMsg(
          data.error ||
            (lang === 'kn' ? 'OTP ಕಳುಹಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to send OTP.')
        );
        return;
      }

      if (channel === 'mobile') {
        setRegMobileChallengeId(data.challengeId);
        setRegMobileCode('');
        setRegMobileCooldown(45);
        setInfoMsg(
          lang === 'kn'
            ? `ಮೊಬೈಲ್ ಸಂಖ್ಯೆ (${data.maskedTarget || ''}) ಗೆ 6 ಅಂಕಿಯ OTP ಕಳುಹಿಸಲಾಗಿದೆ.`
            : `6-digit OTP sent to mobile (${data.maskedTarget || ''}).`
        );
      } else {
        setRegEmailChallengeId(data.challengeId);
        setRegEmailCode('');
        setRegEmailCooldown(45);
        setInfoMsg(
          lang === 'kn'
            ? `ಇಮೇಲ್ (${data.maskedTarget || ''}) ಗೆ 6 ಅಂಕಿಯ OTP ಕಳುಹಿಸಲಾಗಿದೆ.`
            : `6-digit OTP sent to email (${data.maskedTarget || ''}).`
        );
      }
    } catch {
      setErrorMsg(
        lang === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
          : 'Unable to reach verification server.'
      );
    } finally {
      if (channel === 'mobile') setRegMobileBusy(false);
      else setRegEmailBusy(false);
    }
  };

  const handleVerifyRegOtp = async (channel: 'mobile' | 'email') => {
    setErrorMsg(null);
    setInfoMsg(null);
    const challengeId = channel === 'mobile' ? regMobileChallengeId : regEmailChallengeId;
    const code = (channel === 'mobile' ? regMobileCode : regEmailCode).trim();
    if (!challengeId || code.length !== 6) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು 6 ಅಂಕಿಯ OTP ಕೋಡ್ ನಮೂದಿಸಿ.'
          : 'Please enter the 6-digit OTP code.'
      );
      return;
    }

    if (channel === 'mobile') setRegMobileBusy(true);
    else setRegEmailBusy(true);

    try {
      const res = await fetch('/api/client/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ challengeId, code }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        verified?: boolean;
        verificationToken?: string;
        error?: string;
      };
      if (!res.ok || !data.verified || !data.verificationToken) {
        setErrorMsg(
          data.error ||
            (lang === 'kn' ? 'ತಪ್ಪು ಅಥವಾ ಅವಧಿ ಮುಗಿದ OTP.' : 'Incorrect or expired OTP.')
        );
        return;
      }

      if (channel === 'mobile') {
        setRegMobileToken(data.verificationToken);
        setRegMobileChallengeId(null);
        setRegMobileCode('');
      } else {
        setRegEmailToken(data.verificationToken);
        setRegEmailChallengeId(null);
        setRegEmailCode('');
      }
    } catch {
      setErrorMsg(
        lang === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
          : 'Unable to reach verification server.'
      );
    } finally {
      if (channel === 'mobile') setRegMobileBusy(false);
      else setRegEmailBusy(false);
    }
  };

  const smsOtpActive = otpConfig ? otpConfig.smsActive : false;

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);

    if (smsOtpActive && !regMobileToken) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಮೊಬೈಲ್ ಸಂಖ್ಯೆಗೆ OTP ಕಳುಹಿಸಿ ದೃಢೀಕರಿಸಿ.'
          : 'Please verify your 10-digit mobile number with OTP first.'
      );
      return;
    }
    if (!regEmailToken) {
      setErrorMsg(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ಇಮೇಲ್ ವಿಳಾಸಕ್ಕೆ OTP ಕಳುಹಿಸಿ ದೃಢೀಕರಿಸಿ.'
          : 'Please verify your email address with OTP first.'
      );
      return;
    }

    if (regPassword !== regConfirmPassword) {
      setErrorMsg(
        lang === 'kn'
          ? 'ಎರಡೂ ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಒಂದೇ ಆಗಿರಬೇಕು.'
          : 'Passwords do not match.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/client/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          phone: regPhone.trim(),
          email: regEmail.trim(),
          userId: regUserId.trim(),
          password: regPassword,
          ...(regMobileToken ? { mobileVerificationToken: regMobileToken } : {}),
          emailVerificationToken: regEmailToken,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        client?: ClientProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.client) {
        setErrorMsg(
          data.error ||
            (lang === 'kn' ? 'ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ.' : 'Registration failed.')
        );
        return;
      }
      setRegPassword('');
      setRegConfirmPassword('');
      setRegMobileToken(null);
      setRegEmailToken(null);
      onAuthSuccess(data.token, data.client);
    } catch {
      setErrorMsg(
        lang === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
          : 'Unable to connect to server.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetLoginOtpStep = () => {
    setLoginStep('credentials');
    setLoginSmsRequired(true);
    setLoginPreAuthToken(null);
    setLoginMobileChallengeId(null);
    setLoginEmailChallengeId(null);
    setLoginMobileCode('');
    setLoginEmailCode('');
    setLoginMobileToken(null);
    setLoginEmailToken(null);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleLoginInitiate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/client/login/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: loginUserId.trim(),
          password: loginPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        requiresOtp?: boolean;
        smsRequired?: boolean;
        smsAutoDisabled?: boolean;
        loginPreAuthToken?: string;
        mobileChallengeId?: string | null;
        emailChallengeId?: string;
        maskedPhone?: string | null;
        maskedEmail?: string;
        error?: string;
      };
      const needsSms = data.smsRequired !== false;
      if (
        !res.ok ||
        !data.requiresOtp ||
        !data.loginPreAuthToken ||
        !data.emailChallengeId ||
        (needsSms && !data.mobileChallengeId)
      ) {
        setErrorMsg(
          data.error ||
            (lang === 'kn'
              ? 'ತಪ್ಪು ಯೂಸರ್ ಐಡಿ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್.'
              : 'Invalid User ID or Password.')
        );
        return;
      }

      if (!needsSms) {
        setOtpConfig((prev) =>
          prev ? { ...prev, smsActive: false, smsDepleted: prev.smsConfigured } : prev
        );
      }
      if (data.smsAutoDisabled) {
        setInfoMsg(
          lang === 'kn'
            ? 'SMS ಬ್ಯಾಲೆನ್ಸ್ ಮುಗಿದಿರುವುದರಿಂದ Email OTP ಮೂಲಕ ಲಾಗಿನ್ ಕಳುಹಿಸಲಾಗಿದೆ.'
            : 'SMS balance exhausted; verification OTP sent to your registered email.'
        );
      }

      setLoginPassword('');
      setLoginSmsRequired(needsSms);
      setLoginPreAuthToken(data.loginPreAuthToken);
      setLoginMobileChallengeId(data.mobileChallengeId || null);
      setLoginEmailChallengeId(data.emailChallengeId);
      setLoginMaskedPhone(data.maskedPhone || '******');
      setLoginMaskedEmail(data.maskedEmail || '***');
      setLoginMobileCode('');
      setLoginEmailCode('');
      setLoginMobileToken(null);
      setLoginEmailToken(null);
      setLoginMobileCooldown(45);
      setLoginEmailCooldown(45);
      setLoginStep('otp');
    } catch {
      setErrorMsg(
        lang === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
          : 'Unable to connect to server.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginResendOtp = async (channel: 'mobile' | 'email') => {
    if (!loginPreAuthToken) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setResendingChannel(channel);
    try {
      const res = await fetch('/api/client/login/resend-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginPreAuthToken, channel }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        challengeId?: string;
        maskedTarget?: string;
        error?: string;
      };
      if (!res.ok || !data.challengeId) {
        setErrorMsg(
          data.error ||
            (lang === 'kn' ? 'OTP ಮರುಕಳುಹಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to resend OTP.')
        );
        return;
      }

      if (channel === 'mobile') {
        setLoginMobileChallengeId(data.challengeId);
        setLoginMobileCode('');
        setLoginMobileToken(null);
        setLoginMobileCooldown(45);
        setInfoMsg(
          lang === 'kn'
            ? `ಮೊಬೈಲ್ (${data.maskedTarget || ''}) ಗೆ ಹೊಸ OTP ಕಳುಹಿಸಲಾಗಿದೆ.`
            : `New Mobile OTP sent to ${data.maskedTarget || ''}.`
        );
      } else {
        setLoginEmailChallengeId(data.challengeId);
        setLoginEmailCode('');
        setLoginEmailToken(null);
        setLoginEmailCooldown(45);
        setInfoMsg(
          lang === 'kn'
            ? `ಇಮೇಲ್ (${data.maskedTarget || ''}) ಗೆ ಹೊಸ OTP ಕಳುಹಿಸಲಾಗಿದೆ.`
            : `New Email OTP sent to ${data.maskedTarget || ''}.`
        );
      }
    } catch {
      setErrorMsg(
        lang === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
          : 'Unable to reach server.'
      );
    } finally {
      setResendingChannel(null);
    }
  };

  const handleLoginCompleteOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !loginPreAuthToken) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      let resolvedMobileToken = loginMobileToken;
      let resolvedEmailToken = loginEmailToken;

      if (loginSmsRequired && !resolvedMobileToken) {
        if (!loginMobileChallengeId || loginMobileCode.trim().length !== 6) {
          setErrorMsg(
            lang === 'kn'
              ? 'ದಯವಿಟ್ಟು ಮೊಬೈಲ್ 6 ಅಂಕಿಯ OTP ನಮೂದಿಸಿ.'
              : 'Please enter the 6-digit Mobile OTP.'
          );
          setSubmitting(false);
          return;
        }
        const mRes = await fetch('/api/client/otp/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            challengeId: loginMobileChallengeId,
            code: loginMobileCode.trim(),
          }),
        });
        const mData = (await mRes.json().catch(() => ({}))) as {
          verified?: boolean;
          verificationToken?: string;
          error?: string;
        };
        if (!mRes.ok || !mData.verified || !mData.verificationToken) {
          setErrorMsg(
            mData.error ||
              (lang === 'kn'
                ? 'ಮೊಬೈಲ್ OTP ತಪ್ಪಾಗಿದೆ. ದಯವಿಟ್ಟು ಸರಿಯಾಗಿ ಪರಿಶೀಲಿಸಿ.'
                : 'Mobile OTP is incorrect or expired.')
          );
          setSubmitting(false);
          return;
        }
        resolvedMobileToken = mData.verificationToken;
        setLoginMobileToken(resolvedMobileToken);
      }

      if (!resolvedEmailToken) {
        if (!loginEmailChallengeId || loginEmailCode.trim().length !== 6) {
          setErrorMsg(
            lang === 'kn'
              ? loginSmsRequired
                ? 'ಮೊಬೈಲ್ OTP ಸರಿಯಾಗಿದೆ! ಈಗ ಇಮೇಲ್ 6 ಅಂಕಿಯ OTP ನಮೂದಿಸಿ.'
                : 'ದಯವಿಟ್ಟು ಇಮೇಲ್ 6 ಅಂಕಿಯ OTP ನಮೂದಿಸಿ.'
              : loginSmsRequired
              ? 'Mobile OTP verified! Now please enter the 6-digit Email OTP.'
              : 'Please enter the 6-digit Email OTP.'
          );
          setSubmitting(false);
          return;
        }
        const eRes = await fetch('/api/client/otp/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            challengeId: loginEmailChallengeId,
            code: loginEmailCode.trim(),
          }),
        });
        const eData = (await eRes.json().catch(() => ({}))) as {
          verified?: boolean;
          verificationToken?: string;
          error?: string;
        };
        if (!eRes.ok || !eData.verified || !eData.verificationToken) {
          setErrorMsg(
            eData.error ||
              (lang === 'kn'
                ? 'ಇಮೇಲ್ OTP ತಪ್ಪಾಗಿದೆ. ದಯವಿಟ್ಟು ಸರಿಯಾಗಿ ಪರಿಶೀಲಿಸಿ.'
                : 'Email OTP is incorrect or expired.')
          );
          setSubmitting(false);
          return;
        }
        resolvedEmailToken = eData.verificationToken;
        setLoginEmailToken(resolvedEmailToken);
      }

      const finalRes = await fetch('/api/client/login/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          loginPreAuthToken,
          ...(resolvedMobileToken ? { mobileVerificationToken: resolvedMobileToken } : {}),
          emailVerificationToken: resolvedEmailToken,
        }),
      });
      const finalData = (await finalRes.json().catch(() => ({}))) as {
        token?: string;
        client?: ClientProfile;
        error?: string;
      };
      if (!finalRes.ok || !finalData.token || !finalData.client) {
        setErrorMsg(
          finalData.error ||
            (lang === 'kn' ? 'ಲಾಗಿನ್ ಪೂರ್ಣಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not complete sign-in.')
        );
        return;
      }

      resetLoginOtpStep();
      onAuthSuccess(finalData.token, finalData.client);
    } catch {
      setErrorMsg(
        lang === 'kn'
          ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'
          : 'Unable to connect to server.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/client/forgot/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: forgotIdentifier.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        challengeId?: string;
        maskedEmail?: string;
        error?: string;
      };
      if (!res.ok || !data.challengeId) {
        setErrorMsg(
          data.error ||
            (lang === 'kn' ? 'ಖಾತೆ ಕಂಡುಬಂದಿಲ್ಲ ಅಥವಾ OTP ಕಳುಹಿಸಲಾಗಲಿಲ್ಲ.' : 'Account not found.')
        );
        return;
      }
      setForgotChallengeId(data.challengeId);
      setForgotMaskedEmail(data.maskedEmail || '');
      setForgotOtpCode('');
      setInfoMsg(
        lang === 'kn'
          ? `ನಿಮ್ಮ ಇಮೇಲ್ (${data.maskedEmail || ''}) ಗೆ 6 ಅಂಕಿಯ Reset OTP ಕಳುಹಿಸಲಾಗಿದೆ.`
          : `6-digit password reset OTP sent to ${data.maskedEmail || 'your email'}.`
      );
    } catch {
      setErrorMsg(lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || !forgotChallengeId) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/client/forgot/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: forgotChallengeId,
          otpCode: forgotOtpCode.trim(),
          newPassword: forgotNewPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reset?: boolean;
        userId?: string;
        error?: string;
      };
      if (!res.ok || !data.reset) {
        setErrorMsg(
          data.error ||
            (lang === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್ ಬದಲಾಯಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Could not reset password.')
        );
        return;
      }
      setLoginUserId(data.userId || '');
      setLoginPassword('');
      setForgotChallengeId(null);
      setForgotOtpCode('');
      setForgotNewPassword('');
      setLoginStep('credentials');
      setInfoMsg(
        lang === 'kn'
          ? `ಪಾಸ್‌ವರ್ಡ್ ಬದಲಾಯಿಸಲಾಗಿದೆ! ನಿಮ್ಮ User ID: ${data.userId || ''} — ಈಗ ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ಹಾಕಿ ಲಾಗಿನ್ ಮಾಡಿ.`
          : `Password updated! Your User ID is ${data.userId || ''} — sign in with your new password.`
      );
    } catch {
      setErrorMsg(lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (googleBusy) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setGoogleBusy(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      if (!user || !user.email) {
        setErrorMsg(
          lang === 'kn' ? 'Google ಖಾತೆ ದೃಢೀಕರಿಸಲಾಗಲಿಲ್ಲ.' : 'Could not verify Google account.'
        );
        return;
      }

      const idToken = await user.getIdToken();
      let existingCloud = await getCitizenProfileFromCloud(user.uid).catch(() => null);

      // If logged-in password user is linking Google for permanent backup, prefill from existing profile
      if (!existingCloud && clientProfile && (clientToken || clientProfile.email.toLowerCase() === user.email.toLowerCase())) {
        existingCloud = await saveCitizenProfileToCloud({
          name: clientProfile.name,
          phone: clientProfile.phone,
          userId: clientProfile.userId,
        });
      }

      if (existingCloud) {
        if (submissions.length > 0) {
          for (const sub of submissions) {
            await saveApplicationToCloud({
              batchId: sub.batchId,
              referenceId: sub.referenceId,
              clientUserId: existingCloud.userId,
              name: clientProfile?.name || existingCloud.name,
              phone: clientProfile?.phone || existingCloud.phone,
              email: existingCloud.email,
              serviceId: sub.serviceId,
              serviceLabel: sub.serviceLabel,
              village: sub.village,
              notes: sub.notes,
              applicationType: sub.panDetails?.applicationType || 'standard',
              dob: sub.panDetails?.dob,
              fatherName: sub.panDetails?.fatherName,
              existingPan: sub.panDetails?.existingPan,
              correctionDetails: sub.panDetails?.correctionDetails,
              paymentAmount: sub.payment?.amount,
              paymentUtr: sub.payment?.transactionId,
              paymentMethod: sub.payment?.method || 'none',
              fileNames: sub.files.map((f) => f.originalName),
            }).catch(() => undefined);
          }
        }
        const res = await fetch('/api/client/google-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            idToken,
            name: existingCloud.name,
            phone: existingCloud.phone,
            userId: existingCloud.userId,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          token?: string;
          client?: ClientProfile;
          error?: string;
        };
        if (res.ok && data.token && data.client) {
          setGooglePendingSetup(null);
          onAuthSuccess(data.token, data.client);
          setInfoMsg(
            lang === 'kn'
              ? 'ನಿಮ್ಮ ಶಾಶ್ವತ Google Cloud ಖಾತೆ ಯಶಸ್ವಿಯಾಗಿ ಸಂಪರ್ಕಗೊಂಡಿದೆ!'
              : 'Connected to your permanent Cloud account!'
          );
          return;
        }
        setErrorMsg(data.error || 'Could not start session.');
        return;
      }

      // Check if server already has an account for this email before prompting mobile/User ID
      const res = await fetch('/api/client/google-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        needsProfileSetup?: boolean;
        suggestedName?: string;
        email?: string;
        token?: string;
        client?: ClientProfile;
        error?: string;
      };
      if (res.ok && data.token && data.client) {
        const savedCloud = await saveCitizenProfileToCloud({
          name: data.client.name,
          phone: data.client.phone,
          userId: data.client.userId,
        });
        onAuthSuccess(data.token, {
          clientId: savedCloud.uid,
          userId: savedCloud.userId,
          name: savedCloud.name,
          phone: savedCloud.phone,
          email: savedCloud.email,
          createdAt: savedCloud.createdAt,
        });
        return;
      }

      const baseWord =
        (user.displayName || user.email.split('@')[0] || 'citizen')
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
          .slice(0, 10) || 'citizen';
      const suggestedUid = `${baseWord}${Math.floor(100 + Math.random() * 899)}`;

      setGooglePendingSetup({
        email: user.email.toLowerCase(),
        name: (data.suggestedName || user.displayName || '').trim(),
        phone: clientProfile?.phone || '',
        userId: clientProfile?.userId || suggestedUid,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setErrorMsg(
          msg.includes('unauthorized-domain')
            ? lang === 'kn'
              ? 'ಈ ವೆಬ್‌ಸೈಟ್ ಡೊಮೇನ್ ಅನ್ನು Firebase Authorized Domains ನಲ್ಲಿ ಸೇರಿಸಬೇಕಾಗಿದೆ (ಅಥವಾ ಕೆಳಗಿನ Email OTP ಲಾಗಿನ್ ಬಳಸಿ).'
              : 'Add this domain to Firebase Authorized Domains (or use Email OTP login below).'
            : lang === 'kn'
            ? 'Google ಲಾಗಿನ್ ಪೂರ್ಣಗೊಳ್ಳಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮರುಪ್ರಯತ್ನಿಸಿ.'
            : 'Google Sign-In failed. Please try again.'
        );
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleCompleteGoogleProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googlePendingSetup || googleBusy) return;
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanName = googlePendingSetup.name.trim();
    const cleanPhone = googlePendingSetup.phone.replace(/\D/g, '').slice(-10);
    const cleanUserId = googlePendingSetup.userId.trim();

    if (cleanName.length < 2) {
      setErrorMsg(lang === 'kn' ? 'ದಯವಿಟ್ಟು ಪೂರ್ಣ ಹೆಸರು ನಮೂದಿಸಿ.' : 'Enter your full name.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setErrorMsg(
        lang === 'kn' ? '10 ಅಂಕಿಯ ಮೊಬೈಲ್ ನಂಬರ್ ನಮೂದಿಸಿ.' : 'Enter a valid 10-digit mobile number.'
      );
      return;
    }
    if (!/^[A-Za-z0-9_.-]{4,32}$/.test(cleanUserId)) {
      setErrorMsg(
        lang === 'kn'
          ? 'User ID ಕನಿಷ್ಠ 4 ಅಕ್ಷರ/ಅಂಕಿಗಳಿರಬೇಕು.'
          : 'User ID must be 4–32 valid characters.'
      );
      return;
    }

    setGoogleBusy(true);
    try {
      const user = auth.currentUser;
      if (!user) {
        setGooglePendingSetup(null);
        setErrorMsg(lang === 'kn' ? 'ದಯವಿಟ್ಟು ಮತ್ತೊಮ್ಮೆ Google ಲಾಗಿನ್ ಮಾಡಿ.' : 'Please sign in again.');
        return;
      }

      const savedProfile = await saveCitizenProfileToCloud({
        name: cleanName,
        phone: cleanPhone,
        userId: cleanUserId,
      });

      const idToken = await user.getIdToken();
      const res = await fetch('/api/client/google-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idToken,
          name: savedProfile.name,
          phone: savedProfile.phone,
          userId: savedProfile.userId,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        client?: ClientProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.client) {
        setErrorMsg(data.error || 'Could not complete cloud setup.');
        return;
      }
      setGooglePendingSetup(null);
      onAuthSuccess(data.token, data.client);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to save permanent cloud profile.'
      );
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleClientDownload = async (batchId: string, file: ClientSubmissionFile) => {
    if (!clientToken || file.isPreviewOnly) return;
    try {
      const res = await fetch(
        `/api/client/submissions/${encodeURIComponent(batchId)}/file/${encodeURIComponent(
          file.fileId
        )}`,
        { headers: { Authorization: `Bearer ${clientToken}` } }
      );
      if (res.status === 401) {
        onLogout();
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
      // ignore download errors
    }
  };

  const handleClientPrint = async (batchId: string, file: ClientSubmissionFile) => {
    if (!clientToken || file.isPreviewOnly) return;
    try {
      const res = await fetch(
        `/api/client/submissions/${encodeURIComponent(batchId)}/file/${encodeURIComponent(
          file.fileId
        )}?inline=1`,
        { headers: { Authorization: `Bearer ${clientToken}` } }
      );
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) return;
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.src = blobUrl;
      iframe.onload = () => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch {
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = file.originalName;
          document.body.appendChild(a);
          a.click();
          a.remove();
        }
        setTimeout(() => {
          iframe.remove();
          URL.revokeObjectURL(blobUrl);
        }, 60000);
      };
      document.body.appendChild(iframe);
    } catch {
      // ignore print errors
    }
  };

  const handleSubmitHistoryOtp = async (batchId: string) => {
    if (!clientToken || historyOtpBusyId) return;
    const otpCode = (historyOtpInputMap[batchId] || '').trim();
    if (!/^[A-Za-z0-9]{3,12}$/.test(otpCode)) {
      setSubmissionErr(
        lang === 'kn' ? 'ದಯವಿಟ್ಟು ಸರಿಯಾದ 4–8 ಅಂಕಿಯ OTP ನಮೂದಿಸಿ.' : 'Please enter a valid 4–8 digit OTP.'
      );
      return;
    }
    setSubmissionErr(null);
    setHistoryOtpBusyId(batchId);
    try {
      const res = await fetch('/api/client/instant-service/submit-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clientToken}`,
        },
        body: JSON.stringify({ batchId, otpCode }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setSubmissionErr(d.error || 'Could not submit OTP.');
        return;
      }
      setHistoryOtpInputMap((prev) => ({ ...prev, [batchId]: '' }));
      await fetchSubmissions(clientToken);
    } catch {
      setSubmissionErr(lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.');
    } finally {
      setHistoryOtpBusyId(null);
    }
  };

  const missingEmailProvider = otpConfig && !otpConfig.emailConfigured;

  return (
    <section className="py-10 sm:py-14 bg-digital-surface min-h-[78vh]">
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{lang === 'kn' ? 'ಮುಖ್ಯ ಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ' : 'Back to Home'}</span>
          </button>

          <div className="flex items-center gap-2.5">
            {clientToken && (
              <button
                type="button"
                onClick={() => {
                  void signOut(auth).catch(() => undefined);
                  onLogout();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-lg cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'kn' ? 'ಲಾಗ್ ಔಟ್' : 'Sign Out'}</span>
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

        {/* Auth Form OR Logged-in Citizen Dashboard */}
        {!clientToken || !clientProfile ? (
          <div className="citizen-card-3d max-w-xl mx-auto rounded-2xl overflow-hidden">
            <div className="citizen-header-3d text-white px-6 py-5">
              <p className="text-xs font-bold text-amber-300 mb-1">
                {lang === 'kn'
                  ? 'ಧನ್ಯ ಎಂಟರ್ಪ್ರೈಸಸ್ · ನಾಗರಿಕ ಇ-ಸೇವಾ ಪೋರ್ಟಲ್'
                  : 'DHANYA ENTERPRISES · CITIZEN E-SEVA PORTAL'}
              </p>
              <h1 className="hero-title-3d text-xl sm:text-2xl font-extrabold">
                {mode === 'register'
                  ? lang === 'kn'
                    ? 'ನಾಗರಿಕ ಇ-ಸೇವಾ ಖಾತೆ ನೋಂದಣಿ'
                    : 'Citizen e-Seva Account Registration'
                  : lang === 'kn'
                  ? 'ನಾಗರಿಕ ಇ-ಸೇವಾ ಪೋರ್ಟಲ್ ಲಾಗಿನ್'
                  : 'Citizen e-Seva Portal Login'}
              </h1>
              <p className="text-xs text-slate-300 mt-1">
                {smsOtpActive
                  ? lang === 'kn'
                    ? 'ಭದ್ರತೆಗಾಗಿ ಮೊಬೈಲ್ OTP ಮತ್ತು ಇಮೇಲ್ OTP ಎರಡೂ ದೃಢೀಕರಣ ಕಡ್ಡಾಯವಾಗಿದೆ.'
                    : 'Both Mobile OTP and Email OTP verification are mandatory for security.'
                  : lang === 'kn'
                  ? 'ಭದ್ರತೆಗಾಗಿ ಇಮೇಲ್ OTP ದೃಢೀಕರಣ ಕಡ್ಡಾಯವಾಗಿದೆ.'
                  : 'Email OTP verification is required for portal security.'}
              </p>
            </div>

            {/* Register / Login Toggle Tabs */}
            <div className="grid grid-cols-2 border-b border-slate-200 bg-[#F3F6FA]">
              <button
                type="button"
                onClick={() => setMode('register')}
                className={`py-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  mode === 'register'
                    ? 'bg-white text-[#0A1E3D] border-b-2 border-[#0A1E3D]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'kn' ? 'ಹೊಸ ನೋಂದಣಿ' : 'Register'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className={`py-3 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-[#0A1E3D] border-b-2 border-[#0A1E3D]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{lang === 'kn' ? 'ಲಾಗಿನ್ ಮಾಡಿ' : 'Login'}</span>
              </button>
            </div>

            <div className="p-6 space-y-4">
              {missingEmailProvider && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="leading-relaxed">
                    <span className="font-bold">
                      {lang === 'kn'
                        ? 'ಲೈವ್ Email OTP ಸೇವೆ ಸೆಟಪ್ ಬಾಕಿ ಇದೆ: '
                        : 'Live Email OTP Gateway Setup Needed: '}
                    </span>
                    {lang === 'kn'
                      ? 'ಇಮೇಲ್ OTP ಗಾಗಿ BREVO_API_KEY + OWNER_EMAIL (ಅಥವಾ SMTP) ವಿವರಗಳನ್ನು Secrets ನಲ್ಲಿ ಸೇರಿಸಬೇಕಾಗಿದೆ.'
                      : 'Configure BREVO_API_KEY + OWNER_EMAIL (or SMTP) on the server to send Email OTPs.'}
                  </div>
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800"
                >
                  {errorMsg}
                </div>
              )}

              {infoMsg && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
                  {infoMsg}
                </div>
              )}

              {/* Permanent Google Cloud Login / Profile Completion Card */}
              {googlePendingSetup ? (
                <form
                  onSubmit={handleCompleteGoogleProfile}
                  className="rounded-xl border-2 border-emerald-400 bg-emerald-50/70 p-4 space-y-3"
                >
                  <div>
                    <p className="text-xs font-bold text-emerald-950">
                      {lang === 'kn'
                        ? `Google ಖಾತೆ (${googlePendingSetup.email}) ದೃಢೀಕರಿಸಲಾಗಿದೆ!`
                        : `Google Account (${googlePendingSetup.email}) Verified!`}
                    </p>
                    <p className="text-[11px] text-emerald-900 mt-0.5">
                      {lang === 'kn'
                        ? 'ನಿಮ್ಮ ಖಾತೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಉಳಿಸಲು ಹೆಸರು, ಮೊಬೈಲ್ ಮತ್ತು User ID ನೀಡಿ.'
                        : 'Complete your Name, Mobile Number & User ID to save your permanent account.'}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {lang === 'kn' ? 'ಪೂರ್ಣ ಹೆಸರು *' : 'Full Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={googlePendingSetup.name}
                      onChange={(e) =>
                        setGooglePendingSetup((prev) =>
                          prev ? { ...prev, name: e.target.value } : prev
                        )
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {lang === 'kn' ? '10 ಅಂಕಿಯ ಮೊಬೈಲ್ *' : '10-Digit Mobile *'}
                      </label>
                      <input
                        type="tel"
                        inputMode="numeric"
                        required
                        value={googlePendingSetup.phone}
                        onChange={(e) =>
                          setGooglePendingSetup((prev) =>
                            prev ? { ...prev, phone: e.target.value } : prev
                          )
                        }
                        placeholder="e.g. 9876543210"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {lang === 'kn' ? 'User ID *' : 'Portal User ID *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={googlePendingSetup.userId}
                        onChange={(e) =>
                          setGooglePendingSetup((prev) =>
                            prev ? { ...prev, userId: e.target.value } : prev
                          )
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={googleBusy}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
                    >
                      {googleBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {lang === 'kn'
                          ? 'ಶಾಶ್ವತ ಖಾತೆ ಉಳಿಸಿ & ತೆರೆಯಿರಿ'
                          : 'Save Permanent Account & Open'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGooglePendingSetup(null);
                        void signOut(auth).catch(() => undefined);
                      }}
                      className="px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
                    >
                      {lang === 'kn' ? 'ರದ್ದು' : 'Cancel'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="rounded-xl border-2 border-[#002970]/25 bg-[#F3F8FF] p-4 space-y-2.5">
                  <button
                    type="button"
                    disabled={googleBusy}
                    onClick={() => void handleGoogleSignIn()}
                    className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 text-xs sm:text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-xl shadow-xs cursor-pointer transition-colors"
                  >
                    {googleBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin text-amber-300" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    )}
                    <span>
                      {lang === 'kn'
                        ? 'Google ಮೂಲಕ 1-ಕ್ಲಿಕ್ ಶಾಶ್ವತ ಖಾತೆ ಲಾಗಿನ್ / ನೋಂದಣಿ'
                        : 'Continue with Google (Permanent Cloud Account)'}
                    </span>
                  </button>
                  <p className="text-[11px] text-center text-slate-700 font-medium">
                    {lang === 'kn'
                      ? 'ಶಾಶ್ವತ Cloud ಸುರಕ್ಷತೆ — ಸರ್ವರ್ ಅಪ್‌ಡೇಟ್ ಆದರೂ ನಿಮ್ಮ ಖಾತೆ & ಅರ್ಜಿಗಳು ಎಂದಿಗೂ ಅಳಿಸುವುದಿಲ್ಲ.'
                      : 'Permanent cloud storage — your account & applications never reset across updates.'}
                  </p>
                </div>
              )}

              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200" />
                <span className="shrink mx-3 text-[11px] font-bold text-slate-500">
                  {lang === 'kn'
                    ? mode === 'register'
                      ? 'ಅಥವಾ Email OTP + ಪಾಸ್‌ವರ್ಡ್ ಮೂಲಕ ನೋಂದಣಿ ಮಾಡಿ'
                      : 'ಅಥವಾ User ID / ಪಾಸ್‌ವರ್ಡ್ ಬಳಸಿ'
                    : mode === 'register'
                    ? 'OR REGISTER WITH EMAIL OTP & PASSWORD'
                    : 'OR USE USER ID & PASSWORD'}
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>

              {mode === 'register' ? (
                <form onSubmit={handleRegister} className="space-y-4">
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-[11px] font-medium text-amber-950 leading-relaxed">
                    {lang === 'kn'
                      ? 'ಸಲಹೆ: ಮೇಲಿನ Google 1-ಕ್ಲಿಕ್ ಬಟನ್ ಬಳಸಿದರೆ ನಿಮ್ಮ ಖಾತೆ ಶಾಶ್ವತವಾಗಿ Cloud ನಲ್ಲಿ ಉಳಿಯುತ್ತದೆ. ಇಲ್ಲಿ ನೋಂದಣಿ ಮಾಡಿದ ನಂತರವೂ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ನಲ್ಲಿ Google ಜೋಡಿಸಬಹುದು.'
                      : 'Tip: Using the Google button above saves your account permanently in Cloud Storage. If you register below, link Google inside your dashboard for permanent backup.'}
                  </div>
                  <div>
                    <label
                      htmlFor="regName"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {lang === 'kn' ? 'ಪೂರ್ಣ ಹೆಸರು *' : 'Full Name *'}
                    </label>
                    <input
                      id="regName"
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder={lang === 'kn' ? 'ಉದಾ: ರಮೇಶ್ ಕುಮಾರ್' : 'e.g. Ramesh Kumar'}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                    />
                  </div>

                  {/* Mobile Number (+ Mobile OTP while SMS balance active) */}
                  <div className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="regPhone"
                        className="text-xs font-bold text-slate-800 flex items-center gap-1.5"
                      >
                        <Smartphone className="w-3.5 h-3.5 text-blue-900" aria-hidden="true" />
                        <span>
                          {smsOtpActive
                            ? lang === 'kn'
                              ? 'ಮೊಬೈಲ್ ನಂಬರ್ & OTP *'
                              : 'Mobile Number & OTP *'
                            : lang === 'kn'
                            ? 'ಮೊಬೈಲ್ ನಂಬರ್ *'
                            : 'Mobile Number *'}
                        </span>
                      </label>
                      {regMobileToken ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>{lang === 'kn' ? 'ದೃಢೀಕರಿಸಲಾಗಿದೆ' : 'Verified'}</span>
                        </span>
                      ) : !smsOtpActive ? (
                        <span className="text-[11px] font-semibold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                          {lang === 'kn' ? 'Email OTP ಮೋಡ್' : 'Email OTP Mode'}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex gap-2">
                      <input
                        id="regPhone"
                        type="tel"
                        inputMode="numeric"
                        required
                        disabled={Boolean(smsOtpActive && regMobileToken)}
                        value={regPhone}
                        onChange={(e) => {
                          setRegPhone(e.target.value);
                          setRegMobileChallengeId(null);
                          setRegMobileToken(null);
                          setRegMobileCode('');
                        }}
                        placeholder="10-digit mobile"
                        className="flex-1 px-3 py-2 bg-white border border-slate-300 disabled:bg-slate-100 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                      {smsOtpActive &&
                        (regMobileToken ? (
                          <button
                            type="button"
                            onClick={() => {
                              setRegMobileToken(null);
                              setRegMobileChallengeId(null);
                              setRegMobileCode('');
                            }}
                            className="px-3 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg whitespace-nowrap cursor-pointer"
                          >
                            {lang === 'kn' ? 'ಬದಲಿಸಿ' : 'Change'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={regMobileBusy || regMobileCooldown > 0}
                            onClick={() => void handleSendRegOtp('mobile')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
                          >
                            {regMobileBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Send className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                            )}
                            <span>
                              {regMobileCooldown > 0
                                ? `${regMobileCooldown}s`
                                : regMobileChallengeId
                                ? lang === 'kn'
                                  ? 'ಮರುಕಳುಹಿಸಿ'
                                  : 'Resend'
                                : lang === 'kn'
                                ? 'OTP ಕಳುಹಿಸಿ'
                                : 'Send OTP'}
                            </span>
                          </button>
                        ))}
                    </div>

                    {smsOtpActive && regMobileChallengeId && !regMobileToken && (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={regMobileCode}
                          onChange={(e) => setRegMobileCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder={lang === 'kn' ? '6 ಅಂಕಿಯ ಮೊಬೈಲ್ OTP' : 'Enter 6-digit Mobile OTP'}
                          className="flex-1 px-3 py-2 bg-white border border-blue-400 rounded-lg text-sm font-mono tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                        <button
                          type="button"
                          disabled={regMobileBusy || regMobileCode.length !== 6}
                          onClick={() => void handleVerifyRegOtp('mobile')}
                          className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          {lang === 'kn' ? 'ದೃಢೀಕರಿಸಿ' : 'Verify OTP'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Email ID + Email OTP Verification Box */}
                  <div className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="regEmail"
                        className="text-xs font-bold text-slate-800 flex items-center gap-1.5"
                      >
                        <Mail className="w-3.5 h-3.5 text-blue-900" aria-hidden="true" />
                        <span>{lang === 'kn' ? 'ಇಮೇಲ್ ವಿಳಾಸ & OTP *' : 'Email Address & OTP *'}</span>
                      </label>
                      {regEmailToken && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>{lang === 'kn' ? 'ದೃಢೀಕರಿಸಲಾಗಿದೆ' : 'Verified'}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <input
                        id="regEmail"
                        type="email"
                        required
                        disabled={Boolean(regEmailToken)}
                        value={regEmail}
                        onChange={(e) => {
                          setRegEmail(e.target.value);
                          setRegEmailChallengeId(null);
                          setRegEmailToken(null);
                          setRegEmailCode('');
                        }}
                        placeholder="name@gmail.com"
                        className="flex-1 px-3 py-2 bg-white border border-slate-300 disabled:bg-slate-100 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                      {regEmailToken ? (
                        <button
                          type="button"
                          onClick={() => {
                            setRegEmailToken(null);
                            setRegEmailChallengeId(null);
                            setRegEmailCode('');
                          }}
                          className="px-3 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          {lang === 'kn' ? 'ಬದಲಿಸಿ' : 'Change'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={regEmailBusy || regEmailCooldown > 0}
                          onClick={() => void handleSendRegOtp('email')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          {regEmailBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Send className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                          )}
                          <span>
                            {regEmailCooldown > 0
                              ? `${regEmailCooldown}s`
                              : regEmailChallengeId
                              ? lang === 'kn'
                                ? 'ಮರುಕಳುಹಿಸಿ'
                                : 'Resend'
                              : lang === 'kn'
                              ? 'OTP ಕಳುಹಿಸಿ'
                              : 'Send OTP'}
                          </span>
                        </button>
                      )}
                    </div>

                    {regEmailChallengeId && !regEmailToken && (
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          value={regEmailCode}
                          onChange={(e) => setRegEmailCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder={lang === 'kn' ? '6 ಅಂಕಿಯ ಇಮೇಲ್ OTP' : 'Enter 6-digit Email OTP'}
                          className="flex-1 px-3 py-2 bg-white border border-blue-400 rounded-lg text-sm font-mono tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                        <button
                          type="button"
                          disabled={regEmailBusy || regEmailCode.length !== 6}
                          onClick={() => void handleVerifyRegOtp('email')}
                          className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg whitespace-nowrap cursor-pointer"
                        >
                          {lang === 'kn' ? 'ದೃಢೀಕರಿಸಿ' : 'Verify OTP'}
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="regUserId"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        {lang === 'kn'
                          ? 'ಲಾಗಿನ್ ಯೂಸರ್ ಐಡಿ (User ID) *'
                          : 'Choose Login User ID *'}
                      </label>
                      <button
                        type="button"
                        onClick={suggestUserId}
                        className="text-[11px] font-bold text-blue-800 hover:underline cursor-pointer"
                      >
                        {lang === 'kn' ? 'ಸ್ವಯಂ ರಚಿಸಿ' : 'Auto-suggest'}
                      </button>
                    </div>
                    <input
                      id="regUserId"
                      type="text"
                      required
                      value={regUserId}
                      onChange={(e) => setRegUserId(e.target.value)}
                      placeholder="e.g. ramesh1234"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      {lang === 'kn'
                        ? 'ಕನಿಷ್ಠ 4 ಅಕ್ಷರ/ಅಂಕಿಗಳು (ಉದಾ: ramesh1234) — ಲಾಗಿನ್ ಆಗಲು ಬಳಸಿ'
                        : '4–32 characters (letters, numbers, ., _, -) — used for login'}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label
                        htmlFor="regPass"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        {lang === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್ (Password) *' : 'Password *'}
                      </label>
                      <input
                        id="regPass"
                        type="password"
                        autoComplete="new-password"
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="regPassConfirm"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        {lang === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ *' : 'Confirm Password *'}
                      </label>
                      <input
                        id="regPassConfirm"
                        type="password"
                        autoComplete="new-password"
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !regEmailToken || (smsOtpActive && !regMobileToken)}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>
                      {lang === 'kn'
                        ? 'ಇ-ಸೇವಾ ಖಾತೆ ನೋಂದಾಯಿಸಿ'
                        : 'Create e-Seva Account'}
                    </span>
                  </button>
                </form>
              ) : loginStep === 'credentials' ? (
                <form onSubmit={handleLoginInitiate} className="space-y-4">
                  <div>
                    <label
                      htmlFor="loginUid"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {lang === 'kn'
                        ? 'ಯೂಸರ್ ಐಡಿ / ಮೊಬೈಲ್ / ಇಮೇಲ್ *'
                        : 'User ID / Mobile Number / Email *'}
                    </label>
                    <input
                      id="loginUid"
                      type="text"
                      autoComplete="username"
                      required
                      value={loginUserId}
                      onChange={(e) => setLoginUserId(e.target.value)}
                      placeholder={
                        lang === 'kn'
                          ? 'User ID, 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಅಥವಾ Email'
                          : 'e.g. manubm, 8971691220, or email'
                      }
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="loginPass"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        {lang === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್ (Password) *' : 'Password *'}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setInfoMsg(null);
                          setForgotIdentifier(loginUserId);
                          setForgotChallengeId(null);
                          setForgotOtpCode('');
                          setForgotNewPassword('');
                          setLoginStep('forgot');
                        }}
                        className="text-[11px] font-bold text-blue-800 hover:underline cursor-pointer"
                      >
                        {lang === 'kn'
                          ? 'User ID / ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿದ್ದೀರಾ?'
                          : 'Forgot User ID / Password?'}
                      </button>
                    </div>
                    <input
                      id="loginPass"
                      type="password"
                      autoComplete="current-password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <KeyRound className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    )}
                    <span>
                      {smsOtpActive
                        ? lang === 'kn'
                          ? 'ಪರಿಶೀಲಿಸಿ & ಮೊಬೈಲ್ + ಇಮೇಲ್ OTP ಪಡೆಯಿರಿ'
                          : 'Verify Password & Send Mobile + Email OTP'
                        : lang === 'kn'
                        ? 'ಪರಿಶೀಲಿಸಿ & ಇಮೇಲ್ OTP ಪಡೆಯಿರಿ'
                        : 'Verify Password & Send Email OTP'}
                    </span>
                  </button>

                  <p className="text-center text-xs text-slate-600 pt-1">
                    {lang === 'kn' ? 'ಹೊಸ ಅರ್ಜಿದಾರರೇ? ' : 'New applicant? '}
                    <button
                      type="button"
                      onClick={() => setMode('register')}
                      className="font-bold text-blue-800 hover:underline cursor-pointer"
                    >
                      {lang === 'kn' ? 'ಇಲ್ಲಿ ನೋಂದಣಿ ಮಾಡಿ' : 'Register here'}
                    </button>
                  </p>
                </form>
              ) : loginStep === 'forgot' ? (
                !forgotChallengeId ? (
                  <form onSubmit={handleForgotSendOtp} className="space-y-4">
                    <div className="rounded-xl bg-[#F3F6FA] border border-slate-200 p-3.5 text-xs text-slate-700 flex items-center justify-between gap-2">
                      <span>
                        {lang === 'kn'
                          ? 'ನಿಮ್ಮ User ID, ಮೊಬೈಲ್ ಅಥವಾ ಇಮೇಲ್ ನಮೂದಿಸಿ — Email OTP ಮೂಲಕ ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ಸೆಟ್ ಮಾಡಿ.'
                          : 'Enter your User ID, Mobile, or Email to reset password via Email OTP.'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setInfoMsg(null);
                          setLoginStep('credentials');
                        }}
                        className="font-bold text-blue-800 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        {lang === 'kn' ? 'ಹಿಂದೆ' : 'Back'}
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {lang === 'kn'
                          ? 'ಯೂಸರ್ ಐಡಿ / ಮೊಬೈಲ್ / ಇಮೇಲ್ *'
                          : 'User ID / Mobile Number / Email *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={forgotIdentifier}
                        onChange={(e) => setForgotIdentifier(e.target.value)}
                        placeholder="e.g. 8971691220 or manubm or email"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono text-slate-900"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Send className="w-4 h-4 text-amber-300" aria-hidden="true" />
                      )}
                      <span>
                        {lang === 'kn' ? 'Email OTP ಕಳುಹಿಸಿ' : 'Send Reset Email OTP'}
                      </span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleForgotComplete} className="space-y-4">
                    <div className="rounded-xl bg-[#F3F6FA] border border-slate-200 p-3.5 text-xs text-slate-700 flex items-center justify-between gap-2">
                      <span>
                        {lang === 'kn'
                          ? `ಇಮೇಲ್ (${forgotMaskedEmail}) ಗೆ ಬಂದ OTP ಮತ್ತು ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ ನಮೂದಿಸಿ.`
                          : `Enter OTP sent to ${forgotMaskedEmail} and choose a new password.`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotChallengeId(null);
                          setLoginStep('credentials');
                        }}
                        className="font-bold text-blue-800 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        {lang === 'kn' ? 'ಹಿಂದೆ' : 'Back'}
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {lang === 'kn' ? '6 ಅಂಕಿಯ ಇಮೇಲ್ OTP *' : '6-digit Email OTP *'}
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={forgotOtpCode}
                        onChange={(e) =>
                          setForgotOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="6-digit OTP"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm font-mono tracking-widest text-slate-900"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {lang === 'kn'
                          ? 'ಹೊಸ ಪಾಸ್‌ವರ್ಡ್ (ಕನಿಷ್ಠ 6 ಅಕ್ಷರ) *'
                          : 'New Password (min 6 characters) *'}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={forgotNewPassword}
                        onChange={(e) => setForgotNewPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-lg text-sm text-slate-900"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {lang === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್ ಬದಲಾಯಿಸಿ' : 'Reset Password'}
                      </span>
                    </button>
                  </form>
                )
              ) : (
                <form onSubmit={handleLoginCompleteOtp} className="space-y-4">
                  <div className="rounded-xl bg-[#F3F6FA] border border-slate-200 p-3.5 text-xs text-slate-700 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#0A1E3D]">
                        {loginSmsRequired
                          ? lang === 'kn'
                            ? '2-ಹಂತದ OTP ದೃಢೀಕರಣ'
                            : '2-Channel OTP Verification'
                          : lang === 'kn'
                          ? 'ಇಮೇಲ್ OTP ದೃಢೀಕರಣ'
                          : 'Email OTP Verification'}
                      </p>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {loginSmsRequired
                          ? lang === 'kn'
                            ? 'ನಿಮ್ಮ ಮೊಬೈಲ್ ಮತ್ತು ಇಮೇಲ್‌ಗೆ ಕಳುಹಿಸಿದ 6 ಅಂಕಿಯ ಕೋಡ್ ನಮೂದಿಸಿ.'
                            : 'Enter both 6-digit OTPs sent to your registered mobile and email.'
                          : lang === 'kn'
                          ? 'ನಿಮ್ಮ ನೋಂದಾಯಿತ ಇಮೇಲ್‌ಗೆ ಕಳುಹಿಸಿದ 6 ಅಂಕಿಯ ಕೋಡ್ ನಮೂದಿಸಿ.'
                          : 'Enter the 6-digit OTP sent to your registered email.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={resetLoginOtpStep}
                      className="text-xs font-bold text-blue-800 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      {lang === 'kn' ? 'ಹಿಂದೆ' : 'Back'}
                    </button>
                  </div>

                  {/* Login Mobile OTP (shown only when SMS OTP is active for this session) */}
                  {loginSmsRequired && (
                    <div className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="loginMobileOtp"
                          className="text-xs font-bold text-slate-800 flex items-center gap-1.5"
                        >
                          <Smartphone className="w-3.5 h-3.5 text-blue-900" aria-hidden="true" />
                          <span>
                            {lang === 'kn'
                              ? `ಮೊಬೈಲ್ OTP (${loginMaskedPhone}) *`
                              : `Mobile OTP (${loginMaskedPhone}) *`}
                          </span>
                        </label>
                        {loginMobileToken ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            <span>{lang === 'kn' ? 'ದೃಢೀಕರಿಸಲಾಗಿದೆ' : 'Verified'}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={resendingChannel === 'mobile' || loginMobileCooldown > 0}
                            onClick={() => void handleLoginResendOtp('mobile')}
                            className="text-[11px] font-bold text-blue-800 hover:underline disabled:text-slate-400 cursor-pointer"
                          >
                            {loginMobileCooldown > 0
                              ? `${loginMobileCooldown}s`
                              : lang === 'kn'
                              ? 'ಮರುಕಳುಹಿಸಿ'
                              : 'Resend'}
                          </button>
                        )}
                      </div>
                      {!loginMobileToken && (
                        <input
                          id="loginMobileOtp"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          required
                          value={loginMobileCode}
                          onChange={(e) =>
                            setLoginMobileCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          placeholder="6-digit Mobile OTP"
                          className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                      )}
                    </div>
                  )}

                  {/* Login Email OTP */}
                  <div className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="loginEmailOtp"
                        className="text-xs font-bold text-slate-800 flex items-center gap-1.5"
                      >
                        <Mail className="w-3.5 h-3.5 text-blue-900" aria-hidden="true" />
                        <span>
                          {lang === 'kn'
                            ? `ಇಮೇಲ್ OTP (${loginMaskedEmail}) *`
                            : `Email OTP (${loginMaskedEmail}) *`}
                        </span>
                      </label>
                      {loginEmailToken ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          <span>{lang === 'kn' ? 'ದೃಢೀಕರಿಸಲಾಗಿದೆ' : 'Verified'}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={resendingChannel === 'email' || loginEmailCooldown > 0}
                          onClick={() => void handleLoginResendOtp('email')}
                          className="text-[11px] font-bold text-blue-800 hover:underline disabled:text-slate-400 cursor-pointer"
                        >
                          {loginEmailCooldown > 0
                            ? `${loginEmailCooldown}s`
                            : lang === 'kn'
                            ? 'ಮರುಕಳುಹಿಸಿ'
                            : 'Resend'}
                        </button>
                      )}
                    </div>
                    {!loginEmailToken && (
                      <input
                        id="loginEmailOtp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={loginEmailCode}
                        onChange={(e) =>
                          setLoginEmailCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        placeholder="6-digit Email OTP"
                        className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-lg text-sm font-mono tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-xl cursor-pointer transition-colors"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>
                      {loginSmsRequired
                        ? lang === 'kn'
                          ? 'OTP ದೃಢೀಕರಿಸಿ & ಖಾತೆ ತೆರೆಯಿರಿ'
                          : 'Verify Both OTPs & Sign In'
                        : lang === 'kn'
                        ? 'ಇಮೇಲ್ OTP ದೃಢೀಕರಿಸಿ & ಖಾತೆ ತೆರೆಯಿರಿ'
                        : 'Verify Email OTP & Sign In'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* 3D Client Profile Header Card */}
            <div className="citizen-header-3d text-white rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-300">
                  <ShieldCheck className="w-4 h-4 icon-blink" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? 'ಅಧಿಕೃತ ನಾಗರಿಕ ಇ-ಸೇವಾ ಖಾತೆ · ಸ್ವಾಗತ'
                      : 'OFFICIAL CITIZEN E-SEVA ACCOUNT'}
                  </span>
                </div>
                <h1 className="hero-title-3d text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5">
                  <span className="citizen-logo-3d w-9 h-9 rounded-xl flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 text-white" aria-hidden="true" />
                  </span>
                  <span>{clientProfile.name}</span>
                </h1>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-200 pt-1">
                  <span className="font-mono font-bold bg-white/15 px-2.5 py-1 rounded-md">
                    User ID: {clientProfile.userId}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    {clientProfile.phone}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    {clientProfile.email}
                  </span>
                  {cloudUid ? (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-300 bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 rounded-md">
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      {lang === 'kn' ? 'Cloud ಖಾತೆ ಸುರಕ್ಷಿತವಾಗಿದೆ' : 'Cloud Synced'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={googleBusy}
                      onClick={() => void handleGoogleSignIn()}
                      className="inline-flex items-center gap-1 font-bold text-slate-950 bg-amber-300 hover:bg-amber-200 px-2.5 py-0.5 rounded-md cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {lang === 'kn'
                          ? 'ಶಾಶ್ವತ Cloud Backup ಗಾಗಿ Gmail ಜೋಡಿಸಿ'
                          : 'Link Google for Permanent Backup'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setDashboardTab('instant')}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl whitespace-nowrap cursor-pointer ${
                    dashboardTab === 'instant'
                      ? 'citizen-tab-3d-active text-slate-950'
                      : 'citizen-tab-3d text-white'
                  }`}
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? 'ತ್ವರಿತ ಪ್ರಿಂಟ್ ಸೇವೆಗಳು'
                      : 'Instant Print Services'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDashboardTab('cibil')}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl whitespace-nowrap cursor-pointer ${
                    dashboardTab === 'cibil'
                      ? 'citizen-tab-3d-active text-slate-950'
                      : 'citizen-tab-3d text-white'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 icon-blink" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? 'ಸಿಬಿಲ್ / ಕ್ರೆಡಿಟ್ ಸ್ಕೋರ್ (₹100)'
                      : 'CIBIL Score PDF (₹100)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDashboardTab('pan')}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl whitespace-nowrap cursor-pointer ${
                    dashboardTab === 'pan'
                      ? 'citizen-tab-3d-active text-slate-950'
                      : 'citizen-tab-3d text-white'
                  }`}
                >
                  <CreditCard className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'kn' ? 'PAN ಕಾರ್ಡ್ ಅರ್ಜಿ' : 'PAN Card Apply'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDashboardTab('services')}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl whitespace-nowrap cursor-pointer ${
                    dashboardTab === 'services'
                      ? 'citizen-tab-3d-active text-slate-950'
                      : 'citizen-tab-3d text-white'
                  }`}
                >
                  <ClipboardList className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {lang === 'kn' ? 'ಎಲ್ಲಾ ಇತರೆ ಸೇವೆಗಳು (40+)' : 'All Other Services (40+)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDashboardTab('photo')}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl whitespace-nowrap cursor-pointer ${
                    dashboardTab === 'photo'
                      ? 'citizen-tab-3d-active text-slate-950'
                      : 'citizen-tab-3d text-white'
                  }`}
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? 'ಫೋಟೋ ಸ್ಟುಡಿಯೋ'
                      : 'Photo Studio'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDashboardTab('tools')}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold rounded-xl whitespace-nowrap cursor-pointer ${
                    dashboardTab === 'tools'
                      ? 'citizen-tab-3d-active text-slate-950'
                      : 'citizen-tab-3d text-white'
                  }`}
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? 'ಆಟೋ ಟೂಲ್ಸ್ (8)'
                      : 'Auto Tools (8)'}
                  </span>
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}
            {infoMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{infoMsg}</span>
              </div>
            )}

            {!cloudUid && (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-amber-950 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                    <span>
                      {lang === 'kn'
                        ? 'ನಿಮ್ಮ ಖಾತೆಯನ್ನು ಶಾಶ್ವತವಾಗಿ ಉಳಿಸಿ (Permanent Cloud Backup)'
                        : 'Save Your Account Permanently (Cloud Backup)'}
                    </span>
                  </p>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    {lang === 'kn'
                      ? 'ಸರ್ವರ್ ರಿಸ್ಟಾರ್ಟ್ ಆದರೂ ನಿಮ್ಮ User ID ಮತ್ತು ಸಲ್ಲಿಸಿದ ಅರ್ಜಿಗಳು ಅಳಿಸದಂತೆ ಇರಲು ಈಗಲೇ 1-ಕ್ಲಿಕ್ Google Cloud ಜೋಡಿಸಿ.'
                      : 'Link Google in 1 click so your Citizen account and submitted applications remain safely saved across server restarts.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={() => void handleGoogleSignIn()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-xl shrink-0 cursor-pointer transition-colors"
                >
                  {googleBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin text-amber-300" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-amber-300" aria-hidden="true" />
                  )}
                  <span>
                    {lang === 'kn'
                      ? 'Google Cloud ಜೋಡಿಸಿ'
                      : 'Link Google Backup'}
                  </span>
                </button>
              </div>
            )}

            {dashboardTab === 'instant' ? (
              <CitizenInstantPrintDesk
                key="instant"
                lang={lang}
                clientToken={clientToken}
                clientProfile={clientProfile}
                onSubmitted={() => void fetchSubmissions(clientToken)}
              />
            ) : dashboardTab === 'cibil' ? (
              <CitizenInstantPrintDesk
                key="cibil"
                lang={lang}
                clientToken={clientToken}
                clientProfile={clientProfile}
                initialServiceId="cibil-score"
                onSubmitted={() => void fetchSubmissions(clientToken)}
              />
            ) : dashboardTab === 'pan' ? (
              <CitizenPanDesk
                lang={lang}
                clientToken={clientToken}
                clientProfile={clientProfile}
                onSubmitted={() => void fetchSubmissions(clientToken)}
              />
            ) : dashboardTab === 'services' ? (
              <CitizenServicesDesk
                lang={lang}
                clientToken={clientToken}
                clientProfile={clientProfile}
                onSubmitted={() => void fetchSubmissions(clientToken)}
              />
            ) : dashboardTab === 'tools' ? (
              <AutoToolsDesk
                lang={lang}
                clientToken={clientToken}
                clientProfile={clientProfile}
                onSubmitted={() => void fetchSubmissions(clientToken)}
              />
            ) : (
              <PhotoStudioDesk
                lang={lang}
                isOwnerMode={false}
                clientToken={clientToken}
                clientProfile={clientProfile}
                onSubmitted={() => void fetchSubmissions(clientToken)}
              />
            )}

            {/* 3D Client Own Submissions List */}
            <div className="citizen-card-3d rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-200 mb-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {lang === 'kn'
                      ? `ನೀವು ಸಲ್ಲಿಸಿದ ಅರ್ಜಿಗಳು (${submissions.length})`
                      : `Your Submitted Applications (${submissions.length})`}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {lang === 'kn'
                      ? 'ನಿಮ್ಮ ಖಾತೆಯಿಂದ ಅಪ್‌ಲೋಡ್ ಮಾಡಿದ ಅರ್ಜಿಗಳ ಸ್ಥಿತಿ ಮತ್ತು ದಾಖಲೆಗಳು ಮಾತ್ರ ಇಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.'
                      : 'Track the status and download files from requests submitted under your account.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void fetchSubmissions(clientToken)}
                  disabled={loadingSubmissions}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-slate-800 bg-[#F3F6FA] hover:bg-slate-200 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loadingSubmissions ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{lang === 'kn' ? 'ರಿಫ್ರೆಶ್' : 'Refresh'}</span>
                </button>
              </div>

              {submissionErr && (
                <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                  {submissionErr}
                </div>
              )}

              {loadingSubmissions && submissions.length === 0 ? (
                <div className="py-10 flex justify-center">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-900" aria-hidden="true" />
                </div>
              ) : submissions.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-700">
                    {lang === 'kn'
                      ? 'ನೀವು ಇನ್ನೂ ಯಾವುದೇ ದಾಖಲೆಗಳನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿಲ್ಲ.'
                      : 'No document requests uploaded from this account yet.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDashboardTab('services');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-lg cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {lang === 'kn' ? 'ಈಗ ಸೇವೆ & ದಾಖಲೆ ಸಲ್ಲಿಸಿ' : 'Submit Request & Documents'}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {submissions.map((sub) => {
                    const isCompleted = sub.status === 'completed';
                    return (
                      <div
                        key={sub.batchId}
                        className="rounded-xl border border-slate-200 bg-[#F3F6FA] p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-white bg-[#0A1E3D] px-2.5 py-0.5 rounded-md tabular-nums">
                              {sub.referenceId}
                            </span>
                            <span className="text-sm font-bold text-slate-900">
                              {sub.serviceLabel}
                            </span>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-lg border ${
                              isCompleted
                                ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                : 'bg-amber-50 text-amber-900 border-amber-300'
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
                                ? 'ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿದೆ'
                                : 'Pending'}
                            </span>
                          </span>
                        </div>

                        <div className="text-xs text-slate-500 font-mono tabular-nums flex flex-wrap items-center gap-2">
                          <span>{new Date(sub.createdAt).toLocaleString()}</span>
                          {sub.village ? <span>· {sub.village}</span> : null}
                          {sub.instantDetails?.lookupNumber ? (
                            <span className="bg-white border border-slate-300 px-2 py-0.5 rounded font-bold text-slate-800">
                              {sub.serviceId === 'cibil-score' ? 'PAN: ' : 'No: '}
                              {sub.instantDetails.lookupNumber}
                            </span>
                          ) : null}
                          {sub.instantDetails?.dob ? (
                            <span className="bg-white border border-slate-300 px-2 py-0.5 rounded font-semibold text-slate-700">
                              DOB: {sub.instantDetails.dob}
                            </span>
                          ) : null}
                          {sub.instantDetails?.aadhaarNumber ? (
                            <span className="bg-white border border-slate-300 px-2 py-0.5 rounded font-semibold text-slate-700">
                              Aadhaar: {sub.instantDetails.aadhaarNumber}
                            </span>
                          ) : null}
                          {sub.instantDetails?.email ? (
                            <span className="bg-white border border-slate-300 px-2 py-0.5 rounded font-medium text-slate-700 font-sans break-all">
                              {sub.instantDetails.email}
                            </span>
                          ) : null}
                          {sub.payment && (
                            <span
                              className={`px-2 py-0.5 rounded font-bold border ${
                                sub.payment.method === 'razorpay' || sub.payment.method === 'cashfree'
                                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                                  : sub.payment.method === 'paytm_swipe'
                                  ? 'bg-amber-50 text-amber-950 border-amber-300'
                                  : 'bg-sky-50 text-sky-900 border-sky-200'
                              }`}
                            >
                              {sub.payment.method === 'cashfree'
                                ? `Cashfree UPI / Card ₹${sub.payment.amount} · ID: ${sub.payment.transactionId}`
                                : sub.payment.method === 'razorpay'
                                ? `UPI / Card ₹${sub.payment.amount} · ID: ${sub.payment.transactionId}`
                                : sub.payment.method === 'paytm_swipe'
                                ? `Paytm Swipe POS ₹${sub.payment.amount} · RRN: ${sub.payment.transactionId}`
                                : `Paytm ₹${sub.payment.amount} · UTR: ${sub.payment.transactionId}`}
                            </span>
                          )}
                        </div>

                        {sub.portalOtp?.required && sub.status !== 'completed' && (
                          <div className="rounded-lg bg-amber-50 border border-amber-300 px-3.5 py-2.5 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                                <KeyRound className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
                                <span>
                                  {sub.portalOtp.promptMessage ||
                                    (lang === 'kn'
                                      ? 'ಮೊಬೈಲ್‌ಗೆ OTP ಬಂದಿದ್ದರೆ ನಮೂದಿಸಿ ಸಲ್ಲಿಸಿ:'
                                      : 'Enter Portal OTP if received on mobile:')}
                                </span>
                              </span>
                              {sub.portalOtp.citizenOtp && (
                                <span className="text-[11px] font-mono font-bold bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 rounded">
                                  {lang === 'kn'
                                    ? `ಸಲ್ಲಿಸಲಾಗಿದೆ: ${sub.portalOtp.citizenOtp}`
                                    : `Submitted: ${sub.portalOtp.citizenOtp}`}
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <input
                                type="text"
                                inputMode="numeric"
                                maxLength={10}
                                value={historyOtpInputMap[sub.batchId] || ''}
                                onChange={(e) =>
                                  setHistoryOtpInputMap((prev) => ({
                                    ...prev,
                                    [sub.batchId]: e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 10),
                                  }))
                                }
                                placeholder={lang === 'kn' ? 'OTP ನಮೂದಿಸಿ' : 'Enter 4–8 digit OTP'}
                                className="flex-1 min-w-[140px] px-3 py-1.5 bg-white border border-amber-400 rounded-md text-xs font-mono font-bold text-slate-900"
                              />
                              <button
                                type="button"
                                disabled={
                                  historyOtpBusyId === sub.batchId ||
                                  (historyOtpInputMap[sub.batchId] || '').trim().length < 3
                                }
                                onClick={() => void handleSubmitHistoryOtp(sub.batchId)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 disabled:opacity-60 rounded-md cursor-pointer"
                              >
                                <Send className="w-3 h-3 text-amber-300" aria-hidden="true" />
                                <span>{lang === 'kn' ? 'OTP ಸಲ್ಲಿಸಿ' : 'Submit OTP'}</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {sub.deliveredResult?.resultText && (
                          <div className="rounded-lg bg-emerald-50 border border-emerald-300 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="text-[11px] font-bold text-emerald-900 block">
                                {lang === 'kn' ? 'ಸಿದ್ಧ ಫಲಿತಾಂಶ / ಪತ್ತೆ ವಿವರ:' : 'Ready Output / Result:'}
                              </span>
                              <span className="text-base font-mono font-extrabold text-slate-950">
                                {sub.deliveredResult.resultText}
                              </span>
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {sub.files.map((file, idx) => {
                            const resultUnlocked =
                              !file.isDeliveredResult ||
                              (isCompleted && Boolean(sub.payment));
                            return (
                              <div
                                key={file.fileId}
                                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border ${
                                  file.isDeliveredResult && resultUnlocked
                                    ? 'bg-emerald-50 border-emerald-400'
                                    : file.isPreviewOnly || !resultUnlocked
                                    ? 'bg-amber-50 border-amber-300'
                                    : 'bg-white border-slate-200'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {file.isPreviewOnly || !resultUnlocked ? (
                                    <Lock className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
                                  ) : (
                                    <FileText
                                      className={`w-4 h-4 shrink-0 ${
                                        file.isDeliveredResult ? 'text-emerald-700' : 'text-blue-900'
                                      }`}
                                      aria-hidden="true"
                                    />
                                  )}
                                  <div className="min-w-0">
                                    <p className="text-xs font-semibold text-slate-900 truncate">
                                      {file.isPreviewOnly
                                        ? lang === 'kn'
                                          ? `ವಾಟರ್‌ಮಾರ್ಕ್ ಪ್ರಿವ್ಯೂ: ${file.originalName}`
                                          : `Watermarked Preview: ${file.originalName}`
                                        : file.isDeliveredResult
                                        ? resultUnlocked
                                          ? lang === 'kn'
                                            ? `ಪ್ರಿಂಟ್ ಸಿದ್ಧ: ${file.originalName}`
                                            : `Ready Print: ${file.originalName}`
                                          : lang === 'kn'
                                          ? `ಡೌನ್‌ಲೋಡ್ ಬಾಕಿ: ${file.originalName}`
                                          : `Download Pending: ${file.originalName}`
                                        : `${idx + 1}. ${file.originalName}`}
                                    </p>
                                    <p className="text-[10px] font-mono text-slate-500 tabular-nums">
                                      {file.isPreviewOnly || !resultUnlocked
                                        ? lang === 'kn'
                                          ? 'ಪಾವತಿ ದೃಢೀಕರಣದ ನಂತರ ಡೌನ್‌ಲೋಡ್'
                                          : 'Pay & verify to unlock PDF'
                                        : file.sizeBytes > 0
                                        ? formatBytes(file.sizeBytes)
                                        : lang === 'kn'
                                        ? 'Cloud ದಾಖಲೆ'
                                        : 'Cloud Record'}
                                    </p>
                                  </div>
                                </div>
                                {!file.fileId.startsWith('cloud-') &&
                                !file.isPreviewOnly &&
                                resultUnlocked ? (
                                  <div className="flex items-center gap-1 shrink-0">
                                    {file.isDeliveredResult && (
                                      <button
                                        type="button"
                                        onClick={() => void handleClientPrint(sub.batchId, file)}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-white bg-[#0A1E3D] hover:bg-blue-900 rounded-md cursor-pointer"
                                      >
                                        <Printer className="w-3 h-3 text-amber-300" aria-hidden="true" />
                                        <span>{lang === 'kn' ? 'ಪ್ರಿಂಟ್' : 'Print'}</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => void handleClientDownload(sub.batchId, file)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-blue-900 bg-[#F3F6FA] hover:bg-blue-100 border border-slate-200 rounded-md cursor-pointer"
                                    >
                                      <Download className="w-3 h-3" aria-hidden="true" />
                                      <span>{lang === 'kn' ? 'ಸೇವ್' : 'Save'}</span>
                                    </button>
                                  </div>
                                ) : file.isDeliveredResult && !resultUnlocked ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-bold text-amber-950 bg-amber-100 border border-amber-300 rounded-md shrink-0">
                                    <Lock className="w-3 h-3" aria-hidden="true" />
                                    <span>{lang === 'kn' ? 'ಪೆಂಡಿಂಗ್' : 'Pending'}</span>
                                  </span>
                                ) : null}
                              </div>
                            );
                          })}
                          {sub.serviceId === 'cibil-score' &&
                            !sub.files.some((f) => f.isDeliveredResult) &&
                            !isCompleted && (
                              <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-amber-300 bg-amber-50">
                                <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                                  <Lock className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                                  <span>
                                    {sub.payment
                                      ? lang === 'kn'
                                        ? 'ಪಾವತಿ ದಾಖಲಾಗಿದೆ — PDF ವರದಿ ಪ್ರಕ್ರಿಯೆಯಲ್ಲಿದೆ (ಸಿದ್ಧವಾದ ತಕ್ಷಣ ಇಲ್ಲಿ ಅನ್‌ಲಾಕ್ ಆಗುತ್ತದೆ)'
                                        : 'Payment submitted — PDF download pending verification & upload'
                                      : lang === 'kn'
                                      ? 'ಡೌನ್‌ಲೋಡ್ ಪೆಂಡಿಂಗ್ — ₹100 ಪಾವತಿ ಮಾಡಿದ ನಂತರ PDF ಅನ್‌ಲಾಕ್ ಆಗುತ್ತದೆ'
                                      : 'Download Pending — Complete ₹100 payment to unlock PDF'}
                                  </span>
                                </div>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-200 text-amber-950 shrink-0">
                                  {lang === 'kn' ? 'ಪೆಂಡಿಂಗ್' : 'Pending'}
                                </span>
                              </div>
                            )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
