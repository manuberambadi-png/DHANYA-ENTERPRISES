import React, { useEffect, useState } from 'react';
import { generateUpiQrDataUrl } from '../utils/upiQr';

interface SmartPaytmQrProps {
  hasQrImage: boolean;
  qrImgSrc?: string;
  upiId?: string;
  merchantName?: string;
  amount?: number;
  note?: string;
  alt: string;
  className?: string;
  emptyFallback: React.ReactNode;
}

export function SmartPaytmQr({
  hasQrImage,
  qrImgSrc,
  upiId,
  merchantName,
  amount,
  note,
  alt,
  className = 'w-48 h-48 object-contain rounded-lg border border-slate-200 bg-white p-1',
  emptyFallback,
}: SmartPaytmQrProps) {
  const [serverImgError, setServerImgError] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState('');

  useEffect(() => {
    setServerImgError(false);
  }, [qrImgSrc, hasQrImage]);

  const hasAmount = typeof amount === 'number' && Number.isFinite(amount) && amount > 0;
  const shouldGenerate =
    Boolean(upiId?.trim()) && (hasAmount || !hasQrImage || !qrImgSrc || serverImgError);

  useEffect(() => {
    if (!shouldGenerate || !upiId?.trim()) {
      setGeneratedUrl('');
      return;
    }
    let active = true;
    generateUpiQrDataUrl({
      upiId: upiId.trim(),
      merchantName,
      amount,
      note,
    })
      .then((url) => {
        if (active) setGeneratedUrl(url);
      })
      .catch(() => {
        if (active) setGeneratedUrl('');
      });
    return () => {
      active = false;
    };
  }, [shouldGenerate, upiId, merchantName, amount, note]);

  if (hasAmount && generatedUrl) {
    return (
      <div className="flex flex-col items-center gap-1.5">
        <img src={generatedUrl} alt={alt} className={className} />
        <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
          ₹{Math.round(amount)} Auto-Amount QR
        </span>
      </div>
    );
  }

  if (hasQrImage && qrImgSrc && !serverImgError) {
    return (
      <img
        src={qrImgSrc}
        alt={alt}
        className={className}
        onError={() => setServerImgError(true)}
      />
    );
  }

  if (generatedUrl) {
    return <img src={generatedUrl} alt={alt} className={className} />;
  }

  return <>{emptyFallback}</>;
}
