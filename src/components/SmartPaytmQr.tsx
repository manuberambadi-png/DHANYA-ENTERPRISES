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

  const shouldGenerate = Boolean(upiId?.trim()) && (!hasQrImage || !qrImgSrc || serverImgError);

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
