import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';

export interface CloudCitizenProfile {
  uid: string;
  userId: string;
  name: string;
  phone: string;
  email: string;
  role: 'citizen';
  createdAt: string;
}

export interface CloudApplicationRecord {
  batchId: string;
  referenceId: string;
  ownerUid: string;
  clientUserId: string;
  name: string;
  phone: string;
  email: string;
  serviceId: string;
  serviceLabel: string;
  village: string;
  notes: string;
  applicationType: 'new' | 'correction' | 'standard' | 'photo';
  dob: string;
  fatherName: string;
  existingPan: string;
  correctionDetails: string;
  paymentAmount: number;
  paymentUtr: string;
  paymentMethod: 'none' | 'paytm_qr' | 'paytm_swipe' | 'razorpay' | 'cashfree';
  fileNames: string[];
  status: 'pending' | 'completed';
  createdAt: string;
}

export interface CloudPortalConfig {
  newPanFee: number;
  correctionPanFee: number;
  photoDigitalFee: number;
  photoPrintFee: number;
  otherServiceDefaultFee?: number;
  serviceFees?: Record<string, number>;
  upiId: string;
  merchantName: string;
  agentPanPortalUrl: string;
}

function sanitizeServiceFeesMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = k.trim().slice(0, 60);
    const num = Number(v);
    if (cleanKey && /^[a-zA-Z0-9_-]{2,60}$/.test(cleanKey) && Number.isFinite(num) && num >= 1 && num <= 50000) {
      out[cleanKey] = Math.round(num);
    }
  }
  return out;
}

function parseServiceFeesJson(raw: unknown): Record<string, number> {
  if (typeof raw !== 'string' || !raw.trim()) return {};
  try {
    return sanitizeServiceFeesMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

function serializeServiceFees(fees: Record<string, number> | undefined): string {
  const cleaned = sanitizeServiceFeesMap(fees);
  const entries = Object.entries(cleaned);
  const kept: Record<string, number> = {};
  for (const [k, v] of entries) {
    const candidate = JSON.stringify({ ...kept, [k]: v });
    if (candidate.length <= 2450) {
      kept[k] = v;
    } else {
      break;
    }
  }
  return JSON.stringify(kept);
}

const UID_RE = /^[a-zA-Z0-9_-]{6,128}$/;
const USER_ID_RE = /^[A-Za-z0-9_.-]{4,32}$/;
const PHONE_RE = /^\d{10}$/;
const BATCH_ID_RE = /^[a-zA-Z0-9_-]{16,64}$/;
const REF_ID_RE = /^DE-[0-9]{4,8}$/;

function toIsoDate(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) {
    return val;
  }
  return new Date().toISOString();
}

export async function getCitizenProfileFromCloud(
  uid: string
): Promise<CloudCitizenProfile | null> {
  if (!UID_RE.test(uid)) return null;
  const path = `citizenProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'citizenProfiles', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || uid),
      userId: String(d.userId || ''),
      name: String(d.name || ''),
      phone: String(d.phone || ''),
      email: String(d.email || ''),
      role: 'citizen',
      createdAt: toIsoDate(d.createdAt),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCitizenProfileToCloud(input: {
  userId: string;
  name: string;
  phone: string;
}): Promise<CloudCitizenProfile> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !user.email) {
    throw new Error('Verified Google session is required.');
  }

  const uid = user.uid;
  const cleanUserId = input.userId.trim();
  const cleanName = input.name.trim().slice(0, 120);
  const cleanPhone = input.phone.replace(/\D/g, '').slice(-10);
  const cleanEmail = user.email.trim().toLowerCase().slice(0, 120);

  if (!UID_RE.test(uid)) throw new Error('Invalid account identifier.');
  if (!USER_ID_RE.test(cleanUserId)) {
    throw new Error('User ID must be 4–32 characters (letters, numbers, ., _, -).');
  }
  if (cleanName.length < 2) throw new Error('Full name must be at least 2 characters.');
  if (!PHONE_RE.test(cleanPhone)) {
    throw new Error('Mobile number must be exactly 10 digits.');
  }

  const ref = doc(db, 'citizenProfiles', uid);
  const path = `citizenProfiles/${uid}`;

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        userId: cleanUserId,
        name: cleanName,
        phone: cleanPhone,
        updatedAt: serverTimestamp(),
      });
      return {
        uid,
        userId: cleanUserId,
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        role: 'citizen',
        createdAt: toIsoDate(existing.data().createdAt),
      };
    }

    await setDoc(ref, {
      uid,
      userId: cleanUserId,
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      role: 'citizen',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      userId: cleanUserId,
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      role: 'citizen',
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveApplicationToCloud(input: {
  batchId: string;
  referenceId: string;
  clientUserId?: string;
  name: string;
  phone: string;
  email?: string;
  serviceId: string;
  serviceLabel: string;
  village?: string;
  notes?: string;
  applicationType?: 'new' | 'correction' | 'standard' | 'photo';
  dob?: string;
  fatherName?: string;
  existingPan?: string;
  correctionDetails?: string;
  paymentAmount?: number;
  paymentUtr?: string;
  paymentMethod?: 'none' | 'paytm_qr' | 'paytm_swipe' | 'razorpay' | 'cashfree';
  fileNames?: string[];
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const uid = user.uid;
  if (!UID_RE.test(uid)) return;
  if (!BATCH_ID_RE.test(input.batchId) || !REF_ID_RE.test(input.referenceId)) return;

  const cleanPhone = input.phone.replace(/\D/g, '').slice(-10);
  if (!PHONE_RE.test(cleanPhone)) return;

  const cleanName = input.name.trim().slice(0, 120);
  const cleanServiceId = input.serviceId.trim().slice(0, 60);
  const cleanServiceLabel = input.serviceLabel.trim().slice(0, 180);
  if (cleanName.length < 2 || cleanServiceId.length < 2 || cleanServiceLabel.length < 2) {
    return;
  }

  // Ensure citizenProfiles/{uid} exists before writing to satisfy rule invariant
  const profileRef = doc(db, 'citizenProfiles', uid);
  const profileSnap = await getDoc(profileRef).catch(() => null);
  if (!profileSnap || !profileSnap.exists()) {
    return;
  }

  const safeFiles = (input.fileNames || [])
    .slice(0, 6)
    .map((f) => String(f || 'document').slice(0, 120));

  const payload = {
    batchId: input.batchId,
    referenceId: input.referenceId,
    ownerUid: uid,
    clientUserId: (input.clientUserId || String(profileSnap.data().userId || '')).slice(0, 32),
    name: cleanName,
    phone: cleanPhone,
    email: (input.email || user.email || '').trim().toLowerCase().slice(0, 120),
    serviceId: cleanServiceId,
    serviceLabel: cleanServiceLabel,
    village: (input.village || '').trim().slice(0, 120),
    notes: (input.notes || '').trim().slice(0, 800),
    applicationType: input.applicationType || 'standard',
    dob: (input.dob || '').trim().slice(0, 20),
    fatherName: (input.fatherName || '').trim().slice(0, 120),
    existingPan: (input.existingPan || '').trim().toUpperCase().slice(0, 20),
    correctionDetails: (input.correctionDetails || '').trim().slice(0, 240),
    paymentAmount:
      typeof input.paymentAmount === 'number' && Number.isFinite(input.paymentAmount)
        ? Math.max(0, Math.min(100000, Math.round(input.paymentAmount)))
        : 0,
    paymentUtr: (input.paymentUtr || '').trim().slice(0, 64),
    paymentMethod:
      input.paymentMethod === 'cashfree'
        ? 'cashfree'
        : input.paymentMethod === 'razorpay'
        ? 'razorpay'
        : input.paymentMethod === 'paytm_swipe'
        ? 'paytm_swipe'
        : input.paymentMethod === 'paytm_qr'
        ? 'paytm_qr'
        : 'none',
    fileNames: safeFiles,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'applications', input.batchId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `applications/${input.batchId}`);
  }
}

export async function listMyApplicationsFromCloud(
  uid: string
): Promise<CloudApplicationRecord[]> {
  if (!UID_RE.test(uid)) return [];
  try {
    const q = query(
      collection(db, 'applications'),
      where('ownerUid', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const items: CloudApplicationRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        batchId: String(data.batchId || d.id),
        referenceId: String(data.referenceId || ''),
        ownerUid: String(data.ownerUid || uid),
        clientUserId: String(data.clientUserId || ''),
        name: String(data.name || ''),
        phone: String(data.phone || ''),
        email: String(data.email || ''),
        serviceId: String(data.serviceId || ''),
        serviceLabel: String(data.serviceLabel || ''),
        village: String(data.village || ''),
        notes: String(data.notes || ''),
        applicationType:
          data.applicationType === 'new' ||
          data.applicationType === 'correction' ||
          data.applicationType === 'photo'
            ? data.applicationType
            : 'standard',
        dob: String(data.dob || ''),
        fatherName: String(data.fatherName || ''),
        existingPan: String(data.existingPan || ''),
        correctionDetails: String(data.correctionDetails || ''),
        paymentAmount: Number(data.paymentAmount || 0),
        paymentUtr: String(data.paymentUtr || ''),
        paymentMethod:
          data.paymentMethod === 'cashfree'
            ? 'cashfree'
            : data.paymentMethod === 'razorpay'
            ? 'razorpay'
            : data.paymentMethod === 'paytm_swipe'
            ? 'paytm_swipe'
            : data.paymentMethod === 'paytm_qr'
            ? 'paytm_qr'
            : 'none',
        fileNames: Array.isArray(data.fileNames)
          ? data.fileNames.map((n) => String(n))
          : [],
        status: data.status === 'completed' ? 'completed' : 'pending',
        createdAt: toIsoDate(data.createdAt),
      };
    });
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'applications');
  }
}

export async function listAllCitizenProfilesForAdmin(): Promise<CloudCitizenProfile[]> {
  try {
    const q = query(collection(db, 'citizenProfiles'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          userId: String(data.userId || ''),
          name: String(data.name || ''),
          phone: String(data.phone || ''),
          email: String(data.email || ''),
          role: 'citizen' as const,
          createdAt: toIsoDate(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'citizenProfiles');
  }
}

export async function listAllApplicationsForAdmin(): Promise<CloudApplicationRecord[]> {
  try {
    const q = query(collection(db, 'applications'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d): CloudApplicationRecord => {
        const data = d.data();
        return {
          batchId: String(data.batchId || d.id),
          referenceId: String(data.referenceId || ''),
          ownerUid: String(data.ownerUid || ''),
          clientUserId: String(data.clientUserId || ''),
          name: String(data.name || ''),
          phone: String(data.phone || ''),
          email: String(data.email || ''),
          serviceId: String(data.serviceId || ''),
          serviceLabel: String(data.serviceLabel || ''),
          village: String(data.village || ''),
          notes: String(data.notes || ''),
          applicationType:
            data.applicationType === 'new' ||
            data.applicationType === 'correction' ||
            data.applicationType === 'photo'
              ? data.applicationType
              : 'standard',
          dob: String(data.dob || ''),
          fatherName: String(data.fatherName || ''),
          existingPan: String(data.existingPan || ''),
          correctionDetails: String(data.correctionDetails || ''),
          paymentAmount: Number(data.paymentAmount || 0),
          paymentUtr: String(data.paymentUtr || ''),
          paymentMethod:
            data.paymentMethod === 'cashfree'
              ? 'cashfree'
              : data.paymentMethod === 'razorpay'
              ? 'razorpay'
              : data.paymentMethod === 'paytm_swipe'
              ? 'paytm_swipe'
              : data.paymentMethod === 'paytm_qr'
              ? 'paytm_qr'
              : 'none',
          fileNames: Array.isArray(data.fileNames)
            ? data.fileNames.map((n) => String(n))
            : [],
          status: data.status === 'completed' ? 'completed' : 'pending',
          createdAt: toIsoDate(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'applications');
  }
}

export async function updateApplicationStatusInCloud(
  batchId: string,
  status: 'pending' | 'completed'
): Promise<void> {
  if (!BATCH_ID_RE.test(batchId)) return;
  try {
    const ref = doc(db, 'applications', batchId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `applications/${batchId}`);
  }
}

export async function deleteApplicationInCloud(batchId: string): Promise<void> {
  if (!BATCH_ID_RE.test(batchId)) return;
  try {
    const ref = doc(db, 'applications', batchId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await deleteDoc(ref);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `applications/${batchId}`);
  }
}

export async function getPortalConfigFromCloud(): Promise<CloudPortalConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'portalConfig', 'main'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      newPanFee: Number(d.newPanFee || 200),
      correctionPanFee: Number(d.correctionPanFee || 200),
      photoDigitalFee: Number(d.photoDigitalFee || 20),
      photoPrintFee: Number(d.photoPrintFee || 50),
      otherServiceDefaultFee: Math.max(0, Math.min(50000, Math.round(Number(d.otherServiceDefaultFee || 0)))),
      serviceFees: parseServiceFeesJson(d.serviceFeesJson),
      upiId: String(d.upiId || ''),
      merchantName: String(d.merchantName || 'Dhanya Enterprises'),
      agentPanPortalUrl: String(
        d.agentPanPortalUrl || 'https://ruraleservices.com/agent/register_pan'
      ),
    };
  } catch {
    return null;
  }
}

export async function savePortalConfigToCloud(cfg: CloudPortalConfig): Promise<void> {
  const payload = {
    newPanFee: Math.max(1, Math.min(50000, Math.round(cfg.newPanFee || 200))),
    correctionPanFee: Math.max(1, Math.min(50000, Math.round(cfg.correctionPanFee || 200))),
    photoDigitalFee: Math.max(1, Math.min(5000, Math.round(cfg.photoDigitalFee || 20))),
    photoPrintFee: Math.max(1, Math.min(5000, Math.round(cfg.photoPrintFee || 50))),
    otherServiceDefaultFee: Math.max(0, Math.min(50000, Math.round(Number(cfg.otherServiceDefaultFee || 0)))),
    serviceFeesJson: serializeServiceFees(cfg.serviceFees),
    upiId: cfg.upiId.trim().slice(0, 120),
    merchantName: (cfg.merchantName.trim() || 'Dhanya Enterprises').slice(0, 120),
    agentPanPortalUrl: (
      cfg.agentPanPortalUrl.trim() || 'https://ruraleservices.com/agent/register_pan'
    ).slice(0, 300),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'portalConfig', 'main'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'portalConfig/main');
  }
}

function mapDocToCloudApplication(
  id: string,
  data: Record<string, unknown>,
  fallbackOwnerUid = ''
): CloudApplicationRecord {
  return {
    batchId: String(data.batchId || id),
    referenceId: String(data.referenceId || ''),
    ownerUid: String(data.ownerUid || fallbackOwnerUid),
    clientUserId: String(data.clientUserId || ''),
    name: String(data.name || ''),
    phone: String(data.phone || ''),
    email: String(data.email || ''),
    serviceId: String(data.serviceId || ''),
    serviceLabel: String(data.serviceLabel || ''),
    village: String(data.village || ''),
    notes: String(data.notes || ''),
    applicationType:
      data.applicationType === 'new' ||
      data.applicationType === 'correction' ||
      data.applicationType === 'photo'
        ? data.applicationType
        : 'standard',
    dob: String(data.dob || ''),
    fatherName: String(data.fatherName || ''),
    existingPan: String(data.existingPan || ''),
    correctionDetails: String(data.correctionDetails || ''),
    paymentAmount: Number(data.paymentAmount || 0),
    paymentUtr: String(data.paymentUtr || ''),
    paymentMethod:
      data.paymentMethod === 'cashfree'
        ? 'cashfree'
        : data.paymentMethod === 'razorpay'
        ? 'razorpay'
        : data.paymentMethod === 'paytm_swipe'
        ? 'paytm_swipe'
        : data.paymentMethod === 'paytm_qr'
        ? 'paytm_qr'
        : 'none',
    fileNames: Array.isArray(data.fileNames)
      ? data.fileNames.map((n) => String(n))
      : [],
    status: data.status === 'completed' ? 'completed' : 'pending',
    createdAt: toIsoDate(data.createdAt),
  };
}

export function subscribeToMyApplicationsInCloud(
  uid: string,
  onData: (records: CloudApplicationRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!UID_RE.test(uid)) return () => {};
  const q = query(
    collection(db, 'applications'),
    where('ownerUid', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToCloudApplication(d.id, d.data() as Record<string, unknown>, uid))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(items);
    },
    (err) => {
      if (onError) {
        onError(err);
        return;
      }
      handleFirestoreError(err, OperationType.LIST, 'applications');
    }
  );
}

export function subscribeToAdminApplicationsInCloud(
  onData: (records: CloudApplicationRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'applications'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToCloudApplication(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(items);
    },
    (err) => {
      if (onError) {
        onError(err);
        return;
      }
      handleFirestoreError(err, OperationType.LIST, 'applications');
    }
  );
}

export function subscribeToAdminCitizenProfilesInCloud(
  onData: (profiles: CloudCitizenProfile[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'citizenProfiles'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            userId: String(data.userId || ''),
            name: String(data.name || ''),
            phone: String(data.phone || ''),
            email: String(data.email || ''),
            role: 'citizen' as const,
            createdAt: toIsoDate(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      onData(items);
    },
    (err) => {
      if (onError) {
        onError(err);
        return;
      }
      handleFirestoreError(err, OperationType.LIST, 'citizenProfiles');
    }
  );
}

export function subscribeToPortalConfigInCloud(
  onData: (config: CloudPortalConfig | null) => void
): () => void {
  return onSnapshot(
    doc(db, 'portalConfig', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        newPanFee: Number(d.newPanFee || 200),
        correctionPanFee: Number(d.correctionPanFee || 200),
        photoDigitalFee: Number(d.photoDigitalFee || 20),
        photoPrintFee: Number(d.photoPrintFee || 50),
        otherServiceDefaultFee: Math.max(
          0,
          Math.min(50000, Math.round(Number(d.otherServiceDefaultFee || 0)))
        ),
        serviceFees: parseServiceFeesJson(d.serviceFeesJson),
        upiId: String(d.upiId || ''),
        merchantName: String(d.merchantName || 'Dhanya Enterprises'),
        agentPanPortalUrl: String(
          d.agentPanPortalUrl || 'https://ruraleservices.com/agent/register_pan'
        ),
      });
    },
    () => {
      // ignore transient listener errors for public config
    }
  );
}

