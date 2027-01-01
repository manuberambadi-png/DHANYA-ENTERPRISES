import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  FileImage,
  FileSignature,
  FileText,
  IdCard,
  LayoutTemplate,
  Loader2,
  Lock,
  Printer,
  QrCode,
  ScrollText,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { Language } from '../data/servicesData';
import type { ClientProfile } from './ClientPortal';
import {
  EXAM_RESIZE_PRESETS,
  ExamPresetId,
  FormalLetterData,
  JpegPageInput,
  NameBannerData,
  RentAgreementData,
  ResumeData,
  UpiPosterData,
  buildPdfFromJpegs,
  convertImageToJpegDataUrl,
  loadImageElement,
  renderFormalLetterPage,
  renderIdCardMergeSheet,
  renderNameBannerPage,
  renderRentAgreementPage,
  renderResumePage,
  renderUpiQrPosterPage,
  resizeImageToTargetKb,
} from '../utils/autoToolsEngine';
import {
  getPortalConfigFromCloud,
  saveApplicationToCloud,
  subscribeToPortalConfigInCloud,
} from '../utils/cloudPortalStore';
import { SmartPaytmQr } from './SmartPaytmQr';
import { CounterPaymentToggle, OnlinePayButton } from './OnlinePayButton';
import { VerifiedOnlinePayment } from '../utils/razorpayCheckout';
import { buildUpiUri, generateUpiQrDataUrl } from '../utils/upiQr';

type AutoToolId =
  | 'id-merge'
  | 'exam-resize'
  | 'img-to-pdf'
  | 'resume-pdf'
  | 'upi-qr'
  | 'rent-draft'
  | 'letter-pdf'
  | 'name-poster';

interface AutoToolMeta {
  id: AutoToolId;
  fee: number;
  titleKn: string;
  titleEn: string;
  subtitleKn: string;
  subtitleEn: string;
  code: string;
}

const AUTO_TOOLS: AutoToolMeta[] = [
  {
    id: 'id-merge',
    fee: 20,
    code: 'AUTO-ID',
    titleKn: 'ID ಕಾರ್ಡ್ Front+Back A4',
    titleEn: 'ID Card Front+Back A4',
    subtitleKn: 'ಆಧಾರ್ / ವೋಟರ್ / ಪ್ಯಾನ್ ಮುಂಭಾಗ & ಹಿಂಭಾಗ ಒಂದೇ A4 ಶೀಟ್',
    subtitleEn: 'Aadhaar / Voter / PAN front & back on CR80 A4 sheet',
  },
  {
    id: 'exam-resize',
    fee: 20,
    code: 'AUTO-KB',
    titleKn: 'ಫೋಟೋ & ಸಹಿ KB ರೀಸೈಜ್',
    titleEn: 'Photo & Sign KB Resizer',
    subtitleKn: 'KPSC, SSC, UPSC, PAN ಅಗತ್ಯ ಸೈಜ್ & KB ಗೆ ಆಟೋಮ್ಯಾಟಿಕ್',
    subtitleEn: 'Exact px & KB limits for KPSC, SSC, UPSC & PAN',
  },
  {
    id: 'img-to-pdf',
    fee: 20,
    code: 'AUTO-PDF',
    titleKn: 'ಫೋಟೋ → ಒಂದೇ PDF',
    titleEn: 'Images to Single PDF',
    subtitleKn: '1–10 ಫೋಟೋಗಳನ್ನು ಒಂದೇ ಸ್ವಚ್ಛ A4 PDF ಆಗಿ ಮಾರ್ಪಡಿಸಿ',
    subtitleEn: 'Merge 1–10 photos into one clean A4 PDF instantly',
  },
  {
    id: 'resume-pdf',
    fee: 30,
    code: 'AUTO-CV',
    titleKn: 'ರೆಸ್ಯೂಮ್ / ಬಯೋಡೇಟಾ PDF',
    titleEn: 'Resume / Bio-Data PDF',
    subtitleKn: 'ವಿವರಗಳನ್ನು ತುಂಬಿ ತಕ್ಷಣ ಅಧಿಕೃತ A4 ರೆಸ್ಯೂಮ್ PDF ಪಡೆಯಿರಿ',
    subtitleEn: 'Fill details to auto-build a print-ready A4 Resume PDF',
  },
  {
    id: 'upi-qr',
    fee: 20,
    code: 'AUTO-QR',
    titleKn: 'UPI QR ಸ್ಟ್ಯಾಂಡಿ ಪೋಸ್ಟರ್',
    titleEn: 'UPI QR Standee Poster',
    subtitleKn: 'ಅಂಗಡಿ ಹೆಸರು & UPI ID ಹಾಕಿ ಪ್ರಿಂಟ್ ಸಿದ್ಧ QR ಪೋಸ್ಟರ್ ಪಡೆಯಿರಿ',
    subtitleEn: 'Instant print-ready Scan & Pay shop standee PDF/JPG',
  },
  {
    id: 'rent-draft',
    fee: 30,
    code: 'AUTO-RENT',
    titleKn: 'ಬಾಡಿಗೆ ಕರಾರು ಪತ್ರ PDF',
    titleEn: 'Rent Agreement Draft PDF',
    subtitleKn: 'ಮನೆ / ಅಂಗಡಿ ಬಾಡಿಗೆ ಕರಾರು ಡ್ರಾಫ್ಟ್ ತಕ್ಷಣ A4 PDF',
    subtitleEn: 'Auto-formatted residential / shop rental agreement PDF',
  },
  {
    id: 'letter-pdf',
    fee: 20,
    code: 'AUTO-LTR',
    titleKn: 'ಅರ್ಜಿ / ರಜೆ ಪತ್ರ PDF',
    titleEn: 'Formal / Leave Letter PDF',
    subtitleKn: 'ಶಾಲೆ, ಉದ್ಯೋಗ ರಜೆ, ಬ್ಯಾಂಕ್ ಅಥವಾ ಸ್ವ-ಘೋಷಣೆ ಪತ್ರ PDF',
    subtitleEn: 'Ready leave, bank request & self-declaration letter PDF',
  },
  {
    id: 'name-poster',
    fee: 20,
    code: 'AUTO-SIGN',
    titleKn: 'ಅಂಗಡಿ / ಮನೆ ನೇಮ್‌ಪ್ಲೇಟ್',
    titleEn: 'Shop / House Nameplate',
    subtitleKn: 'A4 ಅಡ್ಡಲಾಗಿ (Landscape) ಪ್ರಿಂಟ್ ಮಾಡುವ ಆಕರ್ಷಕ ಬ್ಯಾನರ್',
    subtitleEn: 'Printable A4 landscape nameplate & welcome banner',
  },
];

const LETTER_TEMPLATES: Record<
  FormalLetterData['letterType'],
  { labelKn: string; labelEn: string; subject: string; bodyText: string; toText: string }
> = {
  'job-leave': {
    labelKn: 'ಉದ್ಯೋಗ ರಜೆ ಪತ್ರ',
    labelEn: 'Job Leave Letter',
    toText: 'The Manager / HR Department\nCompany Name\nCity',
    subject: 'Request for 2 Days Casual Leave',
    bodyText:
      'With due respect, I would like to request leave for 2 days due to urgent personal work at home. I have handed over my pending tasks and will resume duty on time. Kindly grant me leave for the mentioned dates.',
  },
  'school-leave': {
    labelKn: 'ಶಾಲೆ / ಕಾಲೇಜು ರಜೆ ಪತ್ರ',
    labelEn: 'School / College Leave',
    toText: 'The Principal / Class Teacher\nSchool / College Name\nCity',
    subject: 'Application for Medical / Personal Leave',
    bodyText:
      'With due respect, I am unable to attend classes for 2 days due to fever / family function. I kindly request you to grant me leave and excuse my absence for the said period.',
  },
  'bank-address': {
    labelKn: 'ಬ್ಯಾಂಕ್ / ಕಚೇರಿ ಮನವಿ ಪತ್ರ',
    labelEn: 'Bank / Official Request',
    toText: 'The Branch Manager\nBank Name\nBranch Address',
    subject: 'Request for KYC / Mobile Number / Address Update',
    bodyText:
      'I hold an active account at your branch. I kindly request you to update my contact/address/KYC details as per the enclosed self-attested copies of Aadhaar and PAN. I shall be grateful for your prompt assistance.',
  },
  'self-declaration': {
    labelKn: 'ಸ್ವ-ಘೋಷಣೆ ಪತ್ರ (Self Declaration)',
    labelEn: 'Self-Declaration Letter',
    toText: 'The Concerned Authority / Officer\nDepartment Office\nCity',
    subject: 'Self-Declaration of Facts & Residence Details',
    bodyText:
      'I hereby solemnly declare that all particulars furnished in my application and supporting documents are true, complete, and correct to the best of my knowledge and belief. I accept full responsibility if any detail is found incorrect.',
  },
};

interface PanPortalConfig {
  upiId: string;
  merchantName: string;
  hasQrImage: boolean;
  updatedAt: string | null;
}

interface AutoToolsDeskProps {
  lang: Language;
  clientToken: string;
  clientProfile: ClientProfile;
  onSubmitted?: () => void;
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 6000);
}

function triggerDataUrlDownload(dataUrl: string, fileName: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function AutoToolsDesk({
  lang,
  clientToken,
  clientProfile,
  onSubmitted,
}: AutoToolsDeskProps) {
  const [activeTool, setActiveTool] = useState<AutoToolId>('id-merge');

  // Shared unlock state (tracks unlock per tool session)
  const [unlockedTools, setUnlockedTools] = useState<Record<string, string>>({});
  const [config, setConfig] = useState<PanPortalConfig>({
    upiId: '',
    merchantName: 'Dhanya Enterprises',
    hasQrImage: false,
    updatedAt: null,
  });
  const [utrNumber, setUtrNumber] = useState('');
  const [counterPayMode, setCounterPayMode] = useState<'paytm_qr' | 'paytm_swipe'>('paytm_qr');
  const [verifiedOnlinePayment, setVerifiedOnlinePayment] =
    useState<VerifiedOnlinePayment | null>(null);
  const [submittingUnlock, setSubmittingUnlock] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [upiCopied, setUpiCopied] = useState(false);

  // Tool 1: ID Card Front + Back Merge
  const [frontImg, setFrontImg] = useState<HTMLImageElement | null>(null);
  const [backImg, setBackImg] = useState<HTMLImageElement | null>(null);
  const [idCopies, setIdCopies] = useState(1);
  const [idBrightness, setIdBrightness] = useState(4);
  const [idContrast, setIdContrast] = useState(8);
  const [idBorder, setIdBorder] = useState(true);

  // Tool 2: Exam Photo & Signature KB Resizer
  const [resizeImg, setResizeImg] = useState<HTMLImageElement | null>(null);
  const [resizePreset, setResizePreset] = useState<ExamPresetId>('kpsc-photo');
  const [customW, setCustomW] = useState(350);
  const [customH, setCustomH] = useState(450);
  const [customMaxKb, setCustomMaxKb] = useState(50);
  const [resizeBrightness, setResizeBrightness] = useState(0);
  const [resizeContrast, setResizeContrast] = useState(5);

  // Tool 3: Multi-Image to Single PDF
  const [pdfPages, setPdfPages] = useState<Array<{ id: string; name: string; img: HTMLImageElement; thumb: string }>>([]);
  const [pdfOrientation, setPdfOrientation] = useState<'portrait' | 'landscape'>('portrait');

  // Tool 4: Resume / Bio-Data PDF Builder
  const [resume, setResume] = useState<ResumeData>({
    fullName: clientProfile.name || '',
    jobTitle: '',
    phone: clientProfile.phone || '',
    email: clientProfile.email || '',
    address: 'Gundlupet, Chamarajanagar District, Karnataka',
    dob: '',
    objective:
      'Seeking a responsible position where I can apply my skills, dedication, and strong work ethic to contribute to the organization and grow professionally.',
    education: '',
    experience: '',
    skills: 'MS Office, Computer Basics, Communication, Teamwork',
    languages: 'Kannada, English, Hindi',
    declaration:
      'I hereby declare that the above information is true and correct to the best of my knowledge and belief.',
  });

  // Tool 5: UPI QR Standee Poster
  const [upiPoster, setUpiPoster] = useState<UpiPosterData>({
    shopName: '',
    upiId: '',
    amount: '',
    phone: clientProfile.phone || '',
    subtitle: 'Digital Payments Accepted Here',
  });
  const [qrImgEl, setQrImgEl] = useState<HTMLImageElement | null>(null);

  // Tool 6: Rent / Lease Agreement Draft PDF
  const [rentData, setRentData] = useState<RentAgreementData>({
    ownerName: '',
    ownerAddress: 'Gundlupet, Chamarajanagar District, Karnataka',
    tenantName: clientProfile.name || '',
    tenantAddress: '',
    propertyAddress: '',
    monthlyRent: '6000',
    depositAmount: '30000',
    startDate: new Date().toISOString().split('T')[0],
    durationMonths: '11',
    noticeMonths: '1',
    place: 'Gundlupet',
  });

  // Tool 7: Formal Leave / Request / Declaration Letter PDF
  const [letterData, setLetterData] = useState<FormalLetterData>({
    letterType: 'job-leave',
    date: new Date().toISOString().split('T')[0],
    fromText: [clientProfile.name, 'Gundlupet, Karnataka', clientProfile.phone]
      .filter(Boolean)
      .join('\n'),
    toText: LETTER_TEMPLATES['job-leave'].toText,
    subject: LETTER_TEMPLATES['job-leave'].subject,
    bodyText: LETTER_TEMPLATES['job-leave'].bodyText,
    signName: clientProfile.name || '',
  });

  // Tool 8: Printable Shop / House / Event Nameplate Banner
  const [bannerData, setBannerData] = useState<NameBannerData>({
    mainTitle: '',
    subtitle: 'Quality Service & Trusted Support',
    footerText: clientProfile.phone ? `Contact: ${clientProfile.phone}` : 'Gundlupet, Karnataka',
    theme: 'navy',
  });

  useEffect(() => {
    let active = true;
    const cleanUpi = upiPoster.upiId.trim();
    if (!cleanUpi.includes('@') || cleanUpi.length < 5) {
      setQrImgEl(null);
      return;
    }
    const amtNum = Number(upiPoster.amount);
    void generateUpiQrDataUrl({
      upiId: cleanUpi,
      merchantName: upiPoster.shopName.trim() || 'Shop',
      amount: Number.isFinite(amtNum) && amtNum > 0 ? amtNum : undefined,
      note: 'Payment',
    })
      .then((dataUrl) => {
        if (!active || !dataUrl) {
          if (active) setQrImgEl(null);
          return;
        }
        const img = new Image();
        img.onload = () => {
          if (active) setQrImgEl(img);
        };
        img.onerror = () => {
          if (active) setQrImgEl(null);
        };
        img.src = dataUrl;
      })
      .catch(() => {
        if (active) setQrImgEl(null);
      });
    return () => {
      active = false;
    };
  }, [upiPoster.upiId, upiPoster.shopName, upiPoster.amount]);

  useEffect(() => {
    let active = true;
    void getPortalConfigFromCloud().then((cloud) => {
      if (!active || !cloud) return;
      setConfig((prev) => ({
        upiId: cloud.upiId || prev.upiId,
        merchantName: cloud.merchantName || prev.merchantName,
        hasQrImage: prev.hasQrImage,
        updatedAt: prev.updatedAt,
      }));
    });
    const unsub = subscribeToPortalConfigInCloud((cloud) => {
      if (!active || !cloud) return;
      setConfig((prev) => ({
        upiId: cloud.upiId || prev.upiId,
        merchantName: cloud.merchantName || prev.merchantName,
        hasQrImage: prev.hasQrImage,
        updatedAt: prev.updatedAt,
      }));
    });
    void fetch('/api/pan-portal/config', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return;
        const d = (await res.json()) as Partial<PanPortalConfig>;
        if (!active) return;
        setConfig((prev) => ({
          upiId: d.upiId || prev.upiId,
          merchantName: d.merchantName || prev.merchantName,
          hasQrImage: Boolean(d.hasQrImage),
          updatedAt: d.updatedAt || prev.updatedAt,
        }));
      })
      .catch(() => undefined);
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const currentMeta = AUTO_TOOLS.find((t) => t.id === activeTool) || AUTO_TOOLS[0];
  const isUnlocked = Boolean(unlockedTools[activeTool]);

  // Live computed previews
  const idMergePreview = useMemo(() => {
    if (!frontImg && !backImg) return null;
    return renderIdCardMergeSheet(frontImg, backImg, {
      copies: idCopies,
      brightness: idBrightness,
      contrast: idContrast,
      showBorder: idBorder,
      watermark: !isUnlocked,
    });
  }, [frontImg, backImg, idCopies, idBrightness, idContrast, idBorder, isUnlocked]);

  const activePresetObj = useMemo(
    () => EXAM_RESIZE_PRESETS.find((p) => p.id === resizePreset) || EXAM_RESIZE_PRESETS[0],
    [resizePreset]
  );

  const resizePreview = useMemo(() => {
    if (!resizeImg) return null;
    const widthPx = resizePreset === 'custom' ? customW : activePresetObj.widthPx;
    const heightPx = resizePreset === 'custom' ? customH : activePresetObj.heightPx;
    const maxKb = resizePreset === 'custom' ? customMaxKb : activePresetObj.maxKb;
    return resizeImageToTargetKb(resizeImg, {
      widthPx,
      heightPx,
      maxKb,
      brightness: resizeBrightness,
      contrast: resizeContrast,
      watermark: !isUnlocked,
    });
  }, [
    resizeImg,
    resizePreset,
    activePresetObj,
    customW,
    customH,
    customMaxKb,
    resizeBrightness,
    resizeContrast,
    isUnlocked,
  ]);

  const resumePreview = useMemo(() => {
    if (!resume.fullName.trim() && !resume.education.trim() && !resume.jobTitle.trim()) {
      return null;
    }
    return renderResumePage(resume, { watermark: !isUnlocked });
  }, [resume, isUnlocked]);

  const upiPosterPreview = useMemo(() => {
    if (!upiPoster.shopName.trim() && !upiPoster.upiId.trim()) return null;
    return renderUpiQrPosterPage(upiPoster, qrImgEl, { watermark: !isUnlocked });
  }, [upiPoster, qrImgEl, isUnlocked]);

  const rentPreview = useMemo(() => {
    if (!rentData.ownerName.trim() && !rentData.tenantName.trim() && !rentData.propertyAddress.trim()) {
      return null;
    }
    return renderRentAgreementPage(rentData, { watermark: !isUnlocked });
  }, [rentData, isUnlocked]);

  const letterPreview = useMemo(() => {
    if (!letterData.fromText.trim() && !letterData.subject.trim()) return null;
    return renderFormalLetterPage(letterData, { watermark: !isUnlocked });
  }, [letterData, isUnlocked]);

  const bannerPreview = useMemo(() => {
    if (!bannerData.mainTitle.trim()) return null;
    return renderNameBannerPage(bannerData, { watermark: !isUnlocked });
  }, [bannerData, isUnlocked]);

  const hasReadyOutput = useMemo(() => {
    if (activeTool === 'id-merge') return Boolean(frontImg || backImg);
    if (activeTool === 'exam-resize') return Boolean(resizeImg);
    if (activeTool === 'img-to-pdf') return pdfPages.length > 0;
    if (activeTool === 'resume-pdf') return Boolean(resume.fullName.trim().length >= 2);
    if (activeTool === 'upi-qr') {
      return Boolean(upiPoster.shopName.trim().length >= 2 && upiPoster.upiId.includes('@') && qrImgEl);
    }
    if (activeTool === 'rent-draft') {
      return Boolean(rentData.ownerName.trim().length >= 2 && rentData.tenantName.trim().length >= 2);
    }
    if (activeTool === 'letter-pdf') {
      return Boolean(letterData.fromText.trim().length >= 2 && letterData.subject.trim().length >= 2);
    }
    return Boolean(bannerData.mainTitle.trim().length >= 2);
  }, [
    activeTool,
    frontImg,
    backImg,
    resizeImg,
    pdfPages.length,
    resume.fullName,
    upiPoster.shopName,
    upiPoster.upiId,
    qrImgEl,
    rentData.ownerName,
    rentData.tenantName,
    letterData.fromText,
    letterData.subject,
    bannerData.mainTitle,
  ]);

  const buildCleanUploadPreview = (): { name: string; type: string; dataUrl: string } | null => {
    if (activeTool === 'id-merge' && (frontImg || backImg)) {
      const clean = renderIdCardMergeSheet(frontImg, backImg, {
        copies: idCopies,
        brightness: idBrightness,
        contrast: idContrast,
        showBorder: idBorder,
        watermark: false,
      });
      return { name: `id-card-a4-${Date.now()}.jpg`, type: 'image/jpeg', dataUrl: clean.dataUrl };
    }
    if (activeTool === 'exam-resize' && resizeImg) {
      const widthPx = resizePreset === 'custom' ? customW : activePresetObj.widthPx;
      const heightPx = resizePreset === 'custom' ? customH : activePresetObj.heightPx;
      const maxKb = resizePreset === 'custom' ? customMaxKb : activePresetObj.maxKb;
      const clean = resizeImageToTargetKb(resizeImg, {
        widthPx,
        heightPx,
        maxKb,
        brightness: resizeBrightness,
        contrast: resizeContrast,
        watermark: false,
      });
      return { name: `exam-resized-${widthPx}x${heightPx}.jpg`, type: 'image/jpeg', dataUrl: clean.dataUrl };
    }
    if (activeTool === 'img-to-pdf' && pdfPages.length > 0) {
      const first = convertImageToJpegDataUrl(pdfPages[0].img, 1400, 0.85);
      return { name: `merged-doc-page1.jpg`, type: 'image/jpeg', dataUrl: first.dataUrl };
    }
    if (activeTool === 'resume-pdf' && resume.fullName.trim().length >= 2) {
      const clean = renderResumePage(resume, { watermark: false });
      return { name: `resume-${resume.fullName.replace(/\s+/g, '-').toLowerCase()}.jpg`, type: 'image/jpeg', dataUrl: clean.dataUrl };
    }
    if (activeTool === 'upi-qr' && qrImgEl && upiPoster.shopName.trim().length >= 2) {
      const clean = renderUpiQrPosterPage(upiPoster, qrImgEl, { watermark: false });
      return { name: `upi-qr-poster-${Date.now()}.jpg`, type: 'image/jpeg', dataUrl: clean.dataUrl };
    }
    if (activeTool === 'rent-draft' && rentData.ownerName.trim().length >= 2) {
      const clean = renderRentAgreementPage(rentData, { watermark: false });
      return { name: `rent-agreement-${Date.now()}.jpg`, type: 'image/jpeg', dataUrl: clean.dataUrl };
    }
    if (activeTool === 'letter-pdf' && letterData.subject.trim().length >= 2) {
      const clean = renderFormalLetterPage(letterData, { watermark: false });
      return { name: `formal-letter-${Date.now()}.jpg`, type: 'image/jpeg', dataUrl: clean.dataUrl };
    }
    if (activeTool === 'name-poster' && bannerData.mainTitle.trim().length >= 2) {
      const clean = renderNameBannerPage(bannerData, { watermark: false });
      return { name: `nameplate-banner-${Date.now()}.jpg`, type: 'image/jpeg', dataUrl: clean.dataUrl };
    }
    return null;
  };

  const handleUnlockTool = async () => {
    if (submittingUnlock) return;
    setErrorMsg(null);
    if (!hasReadyOutput) {
      setErrorMsg(
        lang === 'kn'
          ? 'ಮೊದಲು ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ವಿವರಗಳನ್ನು ತುಂಬಿ.'
          : 'Please upload an image or fill in the details first.'
      );
      return;
    }
    const cleanUtr = verifiedOnlinePayment?.paymentId || utrNumber.trim();
    if (!verifiedOnlinePayment && cleanUtr.length < 6) {
      setErrorMsg(
        lang === 'kn'
          ? `ದಯವಿಟ್ಟು ₹${currentMeta.fee} ಪಾವತಿಸಿ 12 ಅಂಕಿಯ UTR ನಂಬರ್ ನಮೂದಿಸಿ.`
          : `Please pay ₹${currentMeta.fee} and enter your Transaction ID (UTR).`
      );
      return;
    }

    const cleanSample = buildCleanUploadPreview();
    if (!cleanSample) return;

    setSubmittingUnlock(true);
    try {
      const res = await fetch('/api/documents/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${clientToken}`,
        },
        body: JSON.stringify({
          name: clientProfile.name,
          phone: clientProfile.phone,
          email: clientProfile.email,
          serviceId: `auto-tool-${activeTool}`,
          serviceLabel: `${currentMeta.titleEn} (Auto Instant)`,
          village: '',
          notes: `Automatic Instant Tool · ${currentMeta.code}`,
          payment: verifiedOnlinePayment
            ? {
                method: verifiedOnlinePayment.method,
                amount: verifiedOnlinePayment.amount,
                transactionId: verifiedOnlinePayment.paymentId,
                receiptToken: verifiedOnlinePayment.receiptToken,
              }
            : {
                method: counterPayMode,
                amount: currentMeta.fee,
                transactionId: cleanUtr,
              },
          files: [
            {
              name: cleanSample.name,
              type: cleanSample.type,
              dataBase64: cleanSample.dataUrl.split(',')[1] || '',
              slotIndex: 0,
            },
          ],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        batchId?: string;
        referenceId?: string;
        error?: string;
      };
      if (!res.ok || !data.referenceId) {
        setErrorMsg(
          data.error ||
            (lang === 'kn'
              ? 'ಅನ್‌ಲಾಕ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮರುಪ್ರಯತ್ನಿಸಿ.'
              : 'Could not unlock download. Please try again.')
        );
        return;
      }

      await saveApplicationToCloud({
        batchId: data.batchId || `auto-${Date.now()}`,
        referenceId: data.referenceId,
        clientUserId: clientProfile.userId,
        name: clientProfile.name,
        phone: clientProfile.phone,
        email: clientProfile.email,
        serviceId: `auto-tool-${activeTool}`,
        serviceLabel: `${currentMeta.titleEn} (Auto Instant)`,
        notes: `Automatic Instant Tool · ${currentMeta.code}`,
        applicationType: 'standard',
        paymentAmount: verifiedOnlinePayment?.amount || currentMeta.fee,
        paymentUtr: cleanUtr,
        paymentMethod: verifiedOnlinePayment ? verifiedOnlinePayment.method : counterPayMode,
        fileNames: [cleanSample.name],
      }).catch(() => undefined);

      setUnlockedTools((prev) => ({ ...prev, [activeTool]: data.referenceId || 'UNLOCKED' }));
      setVerifiedOnlinePayment(null);
      setUtrNumber('');
      onSubmitted?.();
    } catch {
      setErrorMsg(
        lang === 'kn' ? 'ಸರ್ವರ್ ಸಂಪರ್ಕಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' : 'Unable to reach server.'
      );
    } finally {
      setSubmittingUnlock(false);
    }
  };

  const handleDownloadClean = (format: 'jpg' | 'pdf') => {
    if (!isUnlocked) return;

    if (activeTool === 'id-merge') {
      const clean = renderIdCardMergeSheet(frontImg, backImg, {
        copies: idCopies,
        brightness: idBrightness,
        contrast: idContrast,
        showBorder: idBorder,
        watermark: false,
      });
      if (format === 'jpg') {
        triggerDataUrlDownload(clean.dataUrl, `Dhanya-ID-Card-A4-${Date.now()}.jpg`);
      } else {
        const pdf = buildPdfFromJpegs([clean], { orientation: 'portrait', marginPt: 0 });
        triggerBlobDownload(pdf, `Dhanya-ID-Card-A4-${Date.now()}.pdf`);
      }
      return;
    }

    if (activeTool === 'exam-resize' && resizeImg) {
      const widthPx = resizePreset === 'custom' ? customW : activePresetObj.widthPx;
      const heightPx = resizePreset === 'custom' ? customH : activePresetObj.heightPx;
      const maxKb = resizePreset === 'custom' ? customMaxKb : activePresetObj.maxKb;
      const clean = resizeImageToTargetKb(resizeImg, {
        widthPx,
        heightPx,
        maxKb,
        brightness: resizeBrightness,
        contrast: resizeContrast,
        watermark: false,
      });
      triggerDataUrlDownload(clean.dataUrl, `Dhanya-${resizePreset}-${widthPx}x${heightPx}.jpg`);
      return;
    }

    if (activeTool === 'img-to-pdf' && pdfPages.length > 0) {
      const pages: JpegPageInput[] = pdfPages.map((p) =>
        convertImageToJpegDataUrl(p.img, 1800, 0.88)
      );
      const pdf = buildPdfFromJpegs(pages, { orientation: pdfOrientation, marginPt: 20 });
      triggerBlobDownload(pdf, `Dhanya-Combined-${pages.length}Pages-${Date.now()}.pdf`);
      return;
    }

    if (activeTool === 'resume-pdf') {
      const clean = renderResumePage(resume, { watermark: false });
      if (format === 'jpg') {
        triggerDataUrlDownload(
          clean.dataUrl,
          `Resume-${(resume.fullName || 'Applicant').replace(/\s+/g, '-')}.jpg`
        );
      } else {
        const pdf = buildPdfFromJpegs([clean], { orientation: 'portrait', marginPt: 0 });
        triggerBlobDownload(
          pdf,
          `Resume-${(resume.fullName || 'Applicant').replace(/\s+/g, '-')}.pdf`
        );
      }
      return;
    }

    if (activeTool === 'upi-qr') {
      const clean = renderUpiQrPosterPage(upiPoster, qrImgEl, { watermark: false });
      const slug = (upiPoster.shopName || 'Shop').replace(/\s+/g, '-');
      if (format === 'jpg') {
        triggerDataUrlDownload(clean.dataUrl, `UPI-QR-Standee-${slug}.jpg`);
      } else {
        const pdf = buildPdfFromJpegs([clean], { orientation: 'portrait', marginPt: 0 });
        triggerBlobDownload(pdf, `UPI-QR-Standee-${slug}.pdf`);
      }
      return;
    }

    if (activeTool === 'rent-draft') {
      const clean = renderRentAgreementPage(rentData, { watermark: false });
      if (format === 'jpg') {
        triggerDataUrlDownload(clean.dataUrl, `Rent-Agreement-Draft-${Date.now()}.jpg`);
      } else {
        const pdf = buildPdfFromJpegs([clean], { orientation: 'portrait', marginPt: 0 });
        triggerBlobDownload(pdf, `Rent-Agreement-Draft-${Date.now()}.pdf`);
      }
      return;
    }

    if (activeTool === 'letter-pdf') {
      const clean = renderFormalLetterPage(letterData, { watermark: false });
      if (format === 'jpg') {
        triggerDataUrlDownload(clean.dataUrl, `Formal-Letter-${letterData.letterType}.jpg`);
      } else {
        const pdf = buildPdfFromJpegs([clean], { orientation: 'portrait', marginPt: 0 });
        triggerBlobDownload(pdf, `Formal-Letter-${letterData.letterType}.pdf`);
      }
      return;
    }

    if (activeTool === 'name-poster') {
      const clean = renderNameBannerPage(bannerData, { watermark: false });
      const slug = (bannerData.mainTitle || 'Banner').replace(/\s+/g, '-');
      if (format === 'jpg') {
        triggerDataUrlDownload(clean.dataUrl, `Nameplate-${slug}.jpg`);
      } else {
        const pdf = buildPdfFromJpegs([clean], { orientation: 'landscape', marginPt: 0 });
        triggerBlobDownload(pdf, `Nameplate-${slug}.pdf`);
      }
    }
  };

  const handleUploadIdFile = async (side: 'front' | 'back', file: File | null) => {
    if (!file) return;
    try {
      const img = await loadImageElement(file);
      if (side === 'front') setFrontImg(img);
      else setBackImg(img);
      setErrorMsg(null);
    } catch {
      setErrorMsg(lang === 'kn' ? 'ದಯವಿಟ್ಟು JPG / PNG ಫೋಟೋ ಆಯ್ಕೆ ಮಾಡಿ.' : 'Please upload a valid JPG/PNG image.');
    }
  };

  const handleUploadPdfImages = async (files: FileList | null) => {
    if (!files || !files.length) return;
    const room = Math.max(0, 10 - pdfPages.length);
    const list = Array.from(files).slice(0, room);
    const loaded: Array<{ id: string; name: string; img: HTMLImageElement; thumb: string }> = [];
    for (const file of list) {
      try {
        const img = await loadImageElement(file);
        const thumbObj = convertImageToJpegDataUrl(img, 320, 0.72);
        loaded.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          img,
          thumb: thumbObj.dataUrl,
        });
      } catch {
        // skip unsupported image
      }
    }
    if (loaded.length) {
      setPdfPages((prev) => [...prev, ...loaded]);
      setErrorMsg(null);
    }
  };

  const movePdfPage = (index: number, delta: -1 | 1) => {
    setPdfPages((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const renderToolIcon = (id: AutoToolId) => {
    switch (id) {
      case 'id-merge':
        return IdCard;
      case 'exam-resize':
        return Sliders;
      case 'img-to-pdf':
        return FileImage;
      case 'resume-pdf':
        return FileText;
      case 'upi-qr':
        return QrCode;
      case 'rent-draft':
        return FileSignature;
      case 'letter-pdf':
        return ScrollText;
      case 'name-poster':
        return LayoutTemplate;
    }
  };

  const upiPayUri = config.upiId
    ? buildUpiUri({
        upiId: config.upiId,
        merchantName: config.merchantName || 'Dhanya Enterprises',
        amount: currentMeta.fee,
        note: `Dhanya ${currentMeta.code}`,
      })
    : '';

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      {/* Header Band */}
      <div className="bg-gradient-to-r from-[#06152B] via-[#0A1E3D] to-[#0B4F6C] px-5 sm:px-6 py-4 text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-400/20 border border-amber-300/60 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-amber-300" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-cyan-200 font-bold">
              {lang === 'kn'
                ? '100% ಆಟೋಮ್ಯಾಟಿಕ್ · ತಕ್ಷಣವೇ ಪ್ರಿವ್ಯೂ & ಡೌನ್‌ಲೋಡ್'
                : '100% Automatic · Instant Preview & Download'}
            </p>
            <h3 className="text-base sm:text-lg font-extrabold text-white">
              {lang === 'kn'
                ? 'ಸ್ವಯಂಚಾಲಿತ ಡಿಜಿಟಲ್ ಟೂಲ್ಸ್ ಸ್ಟುಡಿಯೋ (8 ಸೇವೆಗಳು)'
                : 'Automatic Digital Tools Studio (8 Instant Services)'}
            </h3>
          </div>
        </div>
        <span className="text-[11px] font-bold bg-emerald-500/25 border border-emerald-300/60 text-emerald-100 px-3 py-1 rounded-full">
          {lang === 'kn' ? '24×7 ತಕ್ಷಣ ಸಿದ್ಧ' : 'Instant 24×7 Output'}
        </span>
      </div>

      {/* 4 Tool Selector Cards */}
      <div className="p-4 sm:p-5 bg-slate-50 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {AUTO_TOOLS.map((tool) => {
          const Icon = renderToolIcon(tool.id);
          const selected = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => {
                setActiveTool(tool.id);
                setErrorMsg(null);
              }}
              className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                selected
                  ? 'bg-[#0A1E3D] border-amber-400 text-white shadow-md'
                  : 'bg-white border-slate-200 hover:border-blue-400 text-slate-900'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    selected ? 'bg-amber-400 text-[#06152B]' : 'bg-blue-50 text-[#0B3C8C]'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5" aria-hidden="true" />
                </div>
                <span
                  className={`font-mono text-xs font-extrabold px-2 py-0.5 rounded-md ${
                    selected ? 'bg-emerald-400 text-slate-950' : 'bg-emerald-100 text-emerald-900'
                  }`}
                >
                  ₹{tool.fee}
                </span>
              </div>
              <div>
                <p className="text-xs sm:text-sm font-extrabold leading-snug">
                  {lang === 'kn' ? tool.titleKn : tool.titleEn}
                </p>
                <p
                  className={`text-[11px] leading-snug mt-0.5 ${
                    selected ? 'text-blue-100' : 'text-slate-600'
                  }`}
                >
                  {lang === 'kn' ? tool.subtitleKn : tool.subtitleEn}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Split Workspace */}
      <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Controls & Live Preview */}
        <div className="lg:col-span-7 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-800"
            >
              {errorMsg}
            </div>
          )}

          {/* TOOL 1: ID CARD FRONT + BACK A4 */}
          {activeTool === 'id-merge' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-blue-400 bg-blue-50/50 hover:bg-blue-50 cursor-pointer text-center">
                  <Upload className="w-5 h-5 text-[#0B3C8C]" aria-hidden="true" />
                  <span className="text-xs font-bold text-[#0A1E3D]">
                    {frontImg
                      ? lang === 'kn'
                        ? 'ಮುಂಭಾಗ (Front) ಬದಲಾಯಿಸಿ ✓'
                        : 'Front Side Loaded ✓'
                      : lang === 'kn'
                      ? 'ಮುಂಭಾಗ (Front) ಫೋಟೋ ಅಪ್‌ಲೋಡ್'
                      : 'Upload Front Side'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleUploadIdFile('front', e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                </label>
                <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-blue-400 bg-blue-50/50 hover:bg-blue-50 cursor-pointer text-center">
                  <Upload className="w-5 h-5 text-[#0B3C8C]" aria-hidden="true" />
                  <span className="text-xs font-bold text-[#0A1E3D]">
                    {backImg
                      ? lang === 'kn'
                        ? 'ಹಿಂಭಾಗ (Back) ಬದಲಾಯಿಸಿ ✓'
                        : 'Back Side Loaded ✓'
                      : lang === 'kn'
                      ? 'ಹಿಂಭಾಗ (Back) ಫೋಟೋ ಅಪ್‌ಲೋಡ್'
                      : 'Upload Back Side'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleUploadIdFile('back', e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'ಪ್ರತಿಗಳು (1–4 ಸಾಲುಗಳು)' : 'Copies (Rows)'}
                  </label>
                  <select
                    value={idCopies}
                    onChange={(e) => setIdCopies(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-bold"
                  >
                    {[1, 2, 3, 4].map((n) => (
                      <option key={n} value={n}>
                        {n} {lang === 'kn' ? 'ಕಾಪಿ' : n === 1 ? 'Copy' : 'Copies'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? `ಬೆಳಕು (${idBrightness}%)` : `Brightness (${idBrightness}%)`}
                  </label>
                  <input
                    type="range"
                    min={-25}
                    max={40}
                    value={idBrightness}
                    onChange={(e) => setIdBrightness(Number(e.target.value))}
                    className="w-full accent-[#0B3C8C]"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? `ಕಾಂಟ್ರಾಸ್ಟ್ (${idContrast}%)` : `Contrast (${idContrast}%)`}
                  </label>
                  <input
                    type="range"
                    min={-20}
                    max={45}
                    value={idContrast}
                    onChange={(e) => setIdContrast(Number(e.target.value))}
                    className="w-full accent-[#0B3C8C]"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={idBorder}
                  onChange={(e) => setIdBorder(e.target.checked)}
                  className="accent-[#0B3C8C]"
                />
                <span>{lang === 'kn' ? 'ಕಟ್ ಬಾರ್ಡರ್ ಲೈನ್ ತೋರಿಸಿ' : 'Show dashed cut border'}</span>
              </label>

              {idMergePreview && (
                <div className="rounded-xl border-2 border-slate-300 bg-slate-100 p-2">
                  <img
                    src={idMergePreview.dataUrl}
                    alt="ID Card A4 Sheet Preview"
                    className="w-full max-h-[420px] object-contain mx-auto rounded-lg bg-white"
                  />
                </div>
              )}
            </div>
          )}

          {/* TOOL 2: PHOTO & SIGNATURE KB RESIZER */}
          {activeTool === 'exam-resize' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-blue-400 bg-blue-50/50 hover:bg-blue-50 cursor-pointer text-center sm:col-span-2">
                  <Upload className="w-5 h-5 text-[#0B3C8C]" aria-hidden="true" />
                  <span className="text-xs font-bold text-[#0A1E3D]">
                    {resizeImg
                      ? lang === 'kn'
                        ? 'ಫೋಟೋ / ಸಹಿ ಲೋಡ್ ಆಗಿದೆ (ಬದಲಾಯಿಸಲು ಕ್ಲಿಕ್ ಮಾಡಿ) ✓'
                        : 'Image Loaded — Click to Replace ✓'
                      : lang === 'kn'
                      ? 'ಫೋಟೋ ಅಥವಾ ಸಹಿ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ (JPG / PNG)'
                      : 'Upload Photo or Signature (JPG / PNG)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        void loadImageElement(f)
                          .then((img) => {
                            setResizeImg(img);
                            setErrorMsg(null);
                          })
                          .catch(() => setErrorMsg('Could not read image.'));
                      }
                      e.target.value = '';
                    }}
                  />
                </label>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'ಸರ್ಕಾರಿ ಪರೀಕ್ಷೆ / ಕಾರ್ಡ್ ಪ್ರೀಸೆಟ್ ಆಯ್ಕೆ ಮಾಡಿ' : 'Select Portal Preset'}
                  </label>
                  <select
                    value={resizePreset}
                    onChange={(e) => setResizePreset(e.target.value as ExamPresetId)}
                    className="w-full px-3 py-2.5 bg-white border-2 border-slate-300 rounded-xl text-xs sm:text-sm font-bold text-slate-900"
                  >
                    {EXAM_RESIZE_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {lang === 'kn' ? p.labelKn : p.labelEn}
                      </option>
                    ))}
                  </select>
                </div>

                {resizePreset === 'custom' && (
                  <div className="sm:col-span-2 grid grid-cols-3 gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs">
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Width (px)</label>
                      <input
                        type="number"
                        min={60}
                        max={2400}
                        value={customW}
                        onChange={(e) => setCustomW(Number(e.target.value))}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Height (px)</label>
                      <input
                        type="number"
                        min={60}
                        max={2400}
                        value={customH}
                        onChange={(e) => setCustomH(Number(e.target.value))}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Max KB</label>
                      <input
                        type="number"
                        min={5}
                        max={1000}
                        value={customMaxKb}
                        onChange={(e) => setCustomMaxKb(Number(e.target.value))}
                        className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-mono font-bold"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? `ಬೆಳಕು (${resizeBrightness}%)` : `Brightness (${resizeBrightness}%)`}
                  </label>
                  <input
                    type="range"
                    min={-25}
                    max={40}
                    value={resizeBrightness}
                    onChange={(e) => setResizeBrightness(Number(e.target.value))}
                    className="w-full accent-[#0B3C8C]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? `ಕಾಂಟ್ರಾಸ್ಟ್ (${resizeContrast}%)` : `Contrast (${resizeContrast}%)`}
                  </label>
                  <input
                    type="range"
                    min={-20}
                    max={45}
                    value={resizeContrast}
                    onChange={(e) => setResizeContrast(Number(e.target.value))}
                    className="w-full accent-[#0B3C8C]"
                  />
                </div>
              </div>

              {resizePreview && (
                <div className="rounded-xl border-2 border-slate-300 bg-slate-100 p-4 flex flex-col items-center gap-2.5">
                  <img
                    src={resizePreview.dataUrl}
                    alt="Resized Output Preview"
                    className="max-h-64 rounded-lg border border-slate-300 bg-white shadow-sm"
                  />
                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono font-bold">
                    <span className="px-2.5 py-1 rounded-md bg-white border border-slate-300 text-slate-900">
                      {resizePreview.width} × {resizePreview.height} px
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-emerald-100 border border-emerald-300 text-emerald-950">
                      {(resizePreview.sizeBytes / 1024).toFixed(1)} KB
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-blue-100 border border-blue-300 text-blue-950">
                      JPG
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TOOL 3: MULTI-IMAGE TO SINGLE PDF */}
          {activeTool === 'img-to-pdf' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex-1 min-w-[200px] flex items-center justify-center gap-2 p-4 rounded-xl border-2 border-dashed border-blue-400 bg-blue-50/50 hover:bg-blue-50 cursor-pointer text-xs font-bold text-[#0A1E3D]">
                  <Upload className="w-5 h-5 text-[#0B3C8C]" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? `ಫೋಟೋಗಳನ್ನು ಸೇರಿಸಿ (${pdfPages.length}/10)`
                      : `Add Images (${pdfPages.length}/10)`}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleUploadPdfImages(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
                <select
                  value={pdfOrientation}
                  onChange={(e) => setPdfOrientation(e.target.value as 'portrait' | 'landscape')}
                  className="px-3.5 py-3 bg-white border-2 border-slate-300 rounded-xl text-xs font-bold text-slate-900"
                >
                  <option value="portrait">{lang === 'kn' ? 'A4 Portrait (ಲಂಬ)' : 'A4 Portrait'}</option>
                  <option value="landscape">{lang === 'kn' ? 'A4 Landscape (ಅಡ್ಡ)' : 'A4 Landscape'}</option>
                </select>
              </div>

              {pdfPages.length > 0 && (
                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                  {pdfPages.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <span className="font-mono text-xs font-extrabold text-slate-600 w-6 text-center">
                        #{idx + 1}
                      </span>
                      <img
                        src={p.thumb}
                        alt={p.name}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-300 bg-white shrink-0"
                      />
                      <span className="flex-1 text-xs font-semibold text-slate-800 truncate">
                        {p.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => movePdfPage(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded-lg bg-white border border-slate-300 disabled:opacity-40 cursor-pointer"
                          aria-label="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => movePdfPage(idx, 1)}
                          disabled={idx === pdfPages.length - 1}
                          className="p-1.5 rounded-lg bg-white border border-slate-300 disabled:opacity-40 cursor-pointer"
                          aria-label="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setPdfPages((prev) => prev.filter((item) => item.id !== p.id))
                          }
                          className="p-1.5 rounded-lg bg-red-50 border border-red-200 text-red-700 cursor-pointer"
                          aria-label="Remove page"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TOOL 4: RESUME / BIO-DATA PDF BUILDER */}
          {activeTool === 'resume-pdf' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Full Name *</label>
                  <input
                    type="text"
                    value={resume.fullName}
                    onChange={(e) => setResume((p) => ({ ...p, fullName: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Job Title / Role</label>
                  <input
                    type="text"
                    value={resume.jobTitle}
                    onChange={(e) => setResume((p) => ({ ...p, jobTitle: e.target.value }))}
                    placeholder="e.g. Office Assistant / Accountant"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={resume.phone}
                    onChange={(e) => setResume((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Email ID</label>
                  <input
                    type="email"
                    value={resume.email}
                    onChange={(e) => setResume((p) => ({ ...p, email: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Date of Birth</label>
                  <input
                    type="date"
                    value={resume.dob}
                    onChange={(e) => setResume((p) => ({ ...p, dob: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Languages Known</label>
                  <input
                    type="text"
                    value={resume.languages}
                    onChange={(e) => setResume((p) => ({ ...p, languages: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Address</label>
                  <input
                    type="text"
                    value={resume.address}
                    onChange={(e) => setResume((p) => ({ ...p, address: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Career Objective</label>
                  <textarea
                    rows={2}
                    value={resume.objective}
                    onChange={(e) => setResume((p) => ({ ...p, objective: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Education Qualifications</label>
                  <textarea
                    rows={3}
                    value={resume.education}
                    onChange={(e) => setResume((p) => ({ ...p, education: e.target.value }))}
                    placeholder="e.g. SSLC - 2018 (82%)&#10;PUC - 2020 (78%)&#10;B.Com - 2023 (74%)"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Work Experience / Projects</label>
                  <textarea
                    rows={2}
                    value={resume.experience}
                    onChange={(e) => setResume((p) => ({ ...p, experience: e.target.value }))}
                    placeholder="e.g. Fresher / 1 Year Computer Operator"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Key Skills</label>
                  <input
                    type="text"
                    value={resume.skills}
                    onChange={(e) => setResume((p) => ({ ...p, skills: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {resumePreview && (
                <div className="rounded-xl border-2 border-slate-300 bg-slate-100 p-2">
                  <img
                    src={resumePreview.dataUrl}
                    alt="Resume A4 Preview"
                    className="w-full max-h-[420px] object-contain mx-auto rounded-lg bg-white"
                  />
                </div>
              )}
            </div>
          )}

          {/* TOOL 5: UPI QR STANDEE POSTER */}
          {activeTool === 'upi-qr' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'ಅಂಗಡಿ / ವ್ಯಾಪಾರದ ಹೆಸರು *' : 'Shop / Business Name *'}
                  </label>
                  <input
                    type="text"
                    value={upiPoster.shopName}
                    onChange={(e) => setUpiPoster((p) => ({ ...p, shopName: e.target.value }))}
                    placeholder="e.g. Sri Lakshmi Provision Store"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'UPI ID (PhonePe / GPay / Paytm) *' : 'UPI ID *'}
                  </label>
                  <input
                    type="text"
                    value={upiPoster.upiId}
                    onChange={(e) => setUpiPoster((p) => ({ ...p, upiId: e.target.value }))}
                    placeholder="e.g. 9876543210@ybl"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'ಸ್ಥಿರ ಮೊತ್ತ ₹ (ಐಚ್ಛಿಕ)' : 'Fixed Amount ₹ (Optional)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={upiPoster.amount}
                    onChange={(e) => setUpiPoster((p) => ({ ...p, amount: e.target.value }))}
                    placeholder="Leave blank for any amount"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'ಸಂಪರ್ಕ ಸಂಖ್ಯೆ' : 'Contact Phone'}
                  </label>
                  <input
                    type="tel"
                    value={upiPoster.phone}
                    onChange={(e) => setUpiPoster((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'ಸಬ್‌ಟೈಟಲ್' : 'Subtitle'}
                  </label>
                  <input
                    type="text"
                    value={upiPoster.subtitle}
                    onChange={(e) => setUpiPoster((p) => ({ ...p, subtitle: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              {upiPosterPreview && (
                <div className="rounded-xl border-2 border-slate-300 bg-slate-100 p-2">
                  <img
                    src={upiPosterPreview.dataUrl}
                    alt="UPI QR Standee Preview"
                    className="w-full max-h-[420px] object-contain mx-auto rounded-lg bg-white"
                  />
                </div>
              )}
            </div>
          )}

          {/* TOOL 6: RENT / LEASE AGREEMENT DRAFT PDF */}
          {activeTool === 'rent-draft' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'ಮನೆ / ಅಂಗಡಿ ಮಾಲೀಕರ ಹೆಸರು *' : 'Landlord / Owner Name *'}
                  </label>
                  <input
                    type="text"
                    value={rentData.ownerName}
                    onChange={(e) => setRentData((p) => ({ ...p, ownerName: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'ಬಾಡಿಗೆದಾರರ ಹೆಸರು *' : 'Tenant Name *'}
                  </label>
                  <input
                    type="text"
                    value={rentData.tenantName}
                    onChange={(e) => setRentData((p) => ({ ...p, tenantName: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Owner Address</label>
                  <input
                    type="text"
                    value={rentData.ownerAddress}
                    onChange={(e) => setRentData((p) => ({ ...p, ownerAddress: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tenant Permanent Address</label>
                  <input
                    type="text"
                    value={rentData.tenantAddress}
                    onChange={(e) => setRentData((p) => ({ ...p, tenantAddress: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'ಬಾಡಿಗೆ ಆಸ್ತಿ ವಿಳಾಸ' : 'Rented Property Address'}
                  </label>
                  <input
                    type="text"
                    value={rentData.propertyAddress}
                    onChange={(e) => setRentData((p) => ({ ...p, propertyAddress: e.target.value }))}
                    placeholder="Door No, Street, Village / Town, PIN"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Monthly Rent (₹)</label>
                  <input
                    type="number"
                    value={rentData.monthlyRent}
                    onChange={(e) => setRentData((p) => ({ ...p, monthlyRent: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Security Deposit (₹)</label>
                  <input
                    type="number"
                    value={rentData.depositAmount}
                    onChange={(e) => setRentData((p) => ({ ...p, depositAmount: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Start Date</label>
                  <input
                    type="date"
                    value={rentData.startDate}
                    onChange={(e) => setRentData((p) => ({ ...p, startDate: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Months</label>
                    <input
                      type="number"
                      value={rentData.durationMonths}
                      onChange={(e) => setRentData((p) => ({ ...p, durationMonths: e.target.value }))}
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Notice (m)</label>
                    <input
                      type="number"
                      value={rentData.noticeMonths}
                      onChange={(e) => setRentData((p) => ({ ...p, noticeMonths: e.target.value }))}
                      className="w-full px-2.5 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>
              </div>
              {rentPreview && (
                <div className="rounded-xl border-2 border-slate-300 bg-slate-100 p-2">
                  <img
                    src={rentPreview.dataUrl}
                    alt="Rent Agreement Draft Preview"
                    className="w-full max-h-[420px] object-contain mx-auto rounded-lg bg-white"
                  />
                </div>
              )}
            </div>
          )}

          {/* TOOL 7: FORMAL LEAVE / REQUEST / DECLARATION LETTER PDF */}
          {activeTool === 'letter-pdf' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'ಪತ್ರದ ವಿಧ ಆಯ್ಕೆ ಮಾಡಿ' : 'Letter Template'}
                  </label>
                  <select
                    value={letterData.letterType}
                    onChange={(e) => {
                      const nextType = e.target.value as FormalLetterData['letterType'];
                      const tpl = LETTER_TEMPLATES[nextType];
                      setLetterData((p) => ({
                        ...p,
                        letterType: nextType,
                        toText: tpl.toText,
                        subject: tpl.subject,
                        bodyText: tpl.bodyText,
                      }));
                    }}
                    className="w-full px-3 py-2 bg-white border-2 border-slate-300 rounded-lg font-bold"
                  >
                    {(Object.keys(LETTER_TEMPLATES) as Array<FormalLetterData['letterType']>).map(
                      (k) => (
                        <option key={k} value={k}>
                          {lang === 'kn' ? LETTER_TEMPLATES[k].labelKn : LETTER_TEMPLATES[k].labelEn}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Date</label>
                  <input
                    type="date"
                    value={letterData.date}
                    onChange={(e) => setLetterData((p) => ({ ...p, date: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">From *</label>
                  <textarea
                    rows={3}
                    value={letterData.fromText}
                    onChange={(e) => setLetterData((p) => ({ ...p, fromText: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">To</label>
                  <textarea
                    rows={3}
                    value={letterData.toText}
                    onChange={(e) => setLetterData((p) => ({ ...p, toText: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Subject *</label>
                  <input
                    type="text"
                    value={letterData.subject}
                    onChange={(e) => setLetterData((p) => ({ ...p, subject: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Body Content</label>
                  <textarea
                    rows={4}
                    value={letterData.bodyText}
                    onChange={(e) => setLetterData((p) => ({ ...p, bodyText: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Signature Name</label>
                  <input
                    type="text"
                    value={letterData.signName}
                    onChange={(e) => setLetterData((p) => ({ ...p, signName: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-semibold"
                  />
                </div>
              </div>
              {letterPreview && (
                <div className="rounded-xl border-2 border-slate-300 bg-slate-100 p-2">
                  <img
                    src={letterPreview.dataUrl}
                    alt="Formal Letter Preview"
                    className="w-full max-h-[420px] object-contain mx-auto rounded-lg bg-white"
                  />
                </div>
              )}
            </div>
          )}

          {/* TOOL 8: PRINTABLE SHOP / HOUSE / EVENT NAMEPLATE BANNER */}
          {activeTool === 'name-poster' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">
                    {lang === 'kn' ? 'ಮುಖ್ಯ ಹೆಸರು (Main Title) *' : 'Main Title / Name *'}
                  </label>
                  <input
                    type="text"
                    value={bannerData.mainTitle}
                    onChange={(e) => setBannerData((p) => ({ ...p, mainTitle: e.target.value }))}
                    placeholder="e.g. SHRI NILAYA or DHANYA MOBILES"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-extrabold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Subtitle / Tagline</label>
                  <input
                    type="text"
                    value={bannerData.subtitle}
                    onChange={(e) => setBannerData((p) => ({ ...p, subtitle: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Footer / Contact</label>
                  <input
                    type="text"
                    value={bannerData.footerText}
                    onChange={(e) => setBannerData((p) => ({ ...p, footerText: e.target.value }))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-700 mr-1">
                    {lang === 'kn' ? 'ಬಣ್ಣದ ಥೀಮ್:' : 'Color Theme:'}
                  </span>
                  {(
                    [
                      { id: 'navy', label: 'Royal Navy + Gold', cls: 'bg-[#0A1E3D] text-amber-300' },
                      { id: 'emerald', label: 'Emerald + Gold', cls: 'bg-emerald-900 text-amber-300' },
                      { id: 'crimson', label: 'Crimson + Gold', cls: 'bg-red-900 text-amber-200' },
                    ] as const
                  ).map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setBannerData((p) => ({ ...p, theme: th.id }))}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border-2 cursor-pointer ${th.cls} ${
                        bannerData.theme === th.id ? 'border-amber-400 shadow-sm' : 'border-transparent opacity-75'
                      }`}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>
              </div>
              {bannerPreview && (
                <div className="rounded-xl border-2 border-slate-300 bg-slate-100 p-2">
                  <img
                    src={bannerPreview.dataUrl}
                    alt="Nameplate Banner Preview"
                    className="w-full max-h-[380px] object-contain mx-auto rounded-lg bg-white"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Instant Payment Unlock OR Direct HD Download */}
        <div className="lg:col-span-5 bg-[#F3F8FF] border-2 border-[#002970]/25 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
          {isUnlocked ? (
            <div className="space-y-4 my-auto text-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-mono font-bold text-emerald-800">
                  {unlockedTools[activeTool]} · ₹{currentMeta.fee} UNLOCKED
                </p>
                <h4 className="text-lg font-extrabold text-slate-900 mt-1">
                  {lang === 'kn'
                    ? 'ನಿಮ್ಮ ಫೈಲ್ ತಕ್ಷಣ ಡೌನ್‌ಲೋಡ್‌ಗೆ ಸಿದ್ಧವಾಗಿದೆ!'
                    : 'Your Clean File is Ready to Download!'}
                </h4>
              </div>
              <div className="space-y-2.5">
                {activeTool !== 'exam-resize' && (
                  <button
                    type="button"
                    onClick={() => handleDownloadClean('pdf')}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl shadow-[0_4px_0_#064E3B] cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    <span>{lang === 'kn' ? 'HD PDF ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ' : 'Download Clean PDF'}</span>
                  </button>
                )}
                {activeTool !== 'img-to-pdf' && (
                  <button
                    type="button"
                    onClick={() => handleDownloadClean('jpg')}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-extrabold text-white bg-[#0B3C8C] hover:bg-[#072257] rounded-xl cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-amber-300" aria-hidden="true" />
                    <span>{lang === 'kn' ? 'HD JPG ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ' : 'Download Clean JPG'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-center">
              <div className="flex items-center justify-between text-xs font-bold text-[#002970]">
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? 'ಪಾವತಿ ಮಾಡಿ — ತಕ್ಷಣ ಡೌನ್‌ಲೋಡ್ ಅನ್‌ಲಾಕ್'
                      : 'Pay to Unlock Instant Download'}
                  </span>
                </span>
                <span className="font-mono text-base font-extrabold text-emerald-800 bg-white px-2.5 py-0.5 rounded-md border border-emerald-300">
                  ₹{currentMeta.fee}
                </span>
              </div>

              <OnlinePayButton
                lang={lang}
                serviceId={`auto-tool-${activeTool}`}
                amount={currentMeta.fee}
                description={currentMeta.titleEn}
                customerName={clientProfile.name}
                customerPhone={clientProfile.phone}
                customerEmail={clientProfile.email}
                verifiedPayment={verifiedOnlinePayment}
                onVerified={(payment) => {
                  setVerifiedOnlinePayment(payment);
                  setUtrNumber(payment.paymentId);
                }}
                onClearVerified={() => setVerifiedOnlinePayment(null)}
              />

              <div className="flex flex-col items-center gap-2">
                <SmartPaytmQr
                  hasQrImage={config.hasQrImage}
                  qrImgSrc={`/api/pan-portal/qr${config.updatedAt ? `?v=${encodeURIComponent(config.updatedAt)}` : ''}`}
                  upiId={config.upiId}
                  merchantName={config.merchantName}
                  amount={currentMeta.fee}
                  note={`Dhanya ${currentMeta.code}`}
                  alt="Dhanya Enterprises Paytm QR"
                  className="w-40 h-40 object-contain bg-white rounded-xl border border-slate-200 p-1.5"
                  emptyFallback={
                    <div className="w-40 h-40 rounded-xl border-2 border-dashed border-blue-300 bg-white flex flex-col items-center justify-center p-3 text-[11px] text-slate-500">
                      <QrCode className="w-8 h-8 text-blue-300 mb-1" aria-hidden="true" />
                      <span>{lang === 'kn' ? 'UPI ID ಬಳಸಿ' : 'Use UPI ID'}</span>
                    </div>
                  }
                />

                {config.upiId && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(config.upiId);
                        setUpiCopied(true);
                        setTimeout(() => setUpiCopied(false), 1800);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-blue-200 rounded-lg text-[11px] font-mono font-bold text-slate-800 cursor-pointer"
                    >
                      <span>{config.upiId}</span>
                      {upiCopied ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-blue-700" />
                      )}
                    </button>
                    {upiPayUri && (
                      <a
                        href={upiPayUri}
                        className="inline-flex items-center px-2.5 py-1 bg-[#00BAF2] text-white rounded-lg text-[11px] font-bold"
                      >
                        {lang === 'kn' ? 'UPI ಆ್ಯಪ್‌ನಲ್ಲಿ ಪಾವತಿಸಿ' : 'Open UPI App'}
                      </a>
                    )}
                  </div>
                )}
              </div>

              <CounterPaymentToggle
                lang={lang}
                mode={counterPayMode}
                onChange={setCounterPayMode}
              />

              <div className="text-left">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  {counterPayMode === 'paytm_swipe'
                    ? lang === 'kn'
                      ? 'POS RRN / Ref ನಂಬರ್ *'
                      : 'POS RRN / Ref Number *'
                    : lang === 'kn'
                    ? 'Paytm / UPI UTR ನಂಬರ್ (6–24 ಅಂಕಿ) *'
                    : 'Paytm / UPI Transaction ID (UTR) *'}
                </label>
                <input
                  type="text"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder={lang === 'kn' ? '12 ಅಂಕಿಯ UTR ನಮೂದಿಸಿ' : 'Enter 12-digit UTR'}
                  className="w-full px-3 py-2 bg-white border border-blue-300 rounded-lg text-sm font-mono font-bold text-slate-900"
                />
              </div>

              {!verifiedOnlinePayment && utrNumber.trim().length < 6 && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 px-3 py-2 flex items-center gap-2 text-left text-[11px] font-bold text-amber-950">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'kn'
                      ? `₹${currentMeta.fee} ಪಾವತಿಸುವವರೆಗೆ ಡೌನ್‌ಲೋಡ್ ಲಾಕ್ ಆಗಿದೆ.`
                      : `Download stays locked until ₹${currentMeta.fee} payment.`}
                  </span>
                </div>
              )}

              <button
                type="button"
                disabled={submittingUnlock || !hasReadyOutput}
                onClick={() => void handleUnlockTool()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-extrabold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-55 rounded-xl shadow-[0_4px_0_#064E3B] cursor-pointer"
              >
                {submittingUnlock ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-4 h-4 text-amber-300" aria-hidden="true" />
                )}
                <span>
                  {lang === 'kn'
                    ? `₹${currentMeta.fee} ದೃಢೀಕರಿಸಿ & ತಕ್ಷಣ ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ`
                    : `Unlock & Download Immediately (₹${currentMeta.fee})`}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
