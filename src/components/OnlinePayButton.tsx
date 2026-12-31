import { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Loader2, ShieldCheck, Smartphone } from 'lucide-react';
import { Language } from '../data/servicesData';
import {
  fetchPaymentGatewayConfig,
  startOnlineUpiCardPayment,
  VerifiedOnlinePayment,
} from '../utils/razorpayCheckout';

interface OnlinePayButtonProps {
  lang: Language;
  serviceId: string;
  amount: number;
  description: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  verifiedPayment?: VerifiedOnlinePayment | null;
  onVerified: (payment: VerifiedOnlinePayment) => void;
  onClearVerified?: () => void;
}

export function OnlinePayButton({
  lang,
  serviceId,
  amount,
  description,
  customerName,
  customerPhone,
  customerEmail,
  verifiedPayment,
  onVerified,
  onClearVerified,
}: OnlinePayButtonProps) {
  const [gatewayEnabled, setGatewayEnabled] = useState<boolean | null>(null);
  const [activeGateway, setActiveGateway] = useState<'cashfree' | 'razorpay' | null>(null);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  useEffect(() => {
    let active = true;
    void fetchPaymentGatewayConfig().then((cfg) => {
      if (active) {
        setGatewayEnabled(cfg.onlineGatewayEnabled);
        setActiveGateway(cfg.activeGateway);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const validAmount = Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;

  const handlePayNow = async () => {
    setErrMsg('');
    if (!validAmount) {
      setErrMsg(
        lang === 'kn' ? 'ದಯವಿಟ್ಟು ಮೊತ್ತವನ್ನು (₹) ನಮೂದಿಸಿ.' : 'Please enter a valid amount (₹).'
      );
      return;
    }
    setBusy(true);
    try {
      const verified = await startOnlineUpiCardPayment({
        serviceId,
        amountRupees: validAmount,
        description,
        customerName,
        customerPhone,
        customerEmail,
      });
      onVerified(verified);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg !== 'PAYMENT_CANCELLED') {
        setErrMsg(
          msg ||
            (lang === 'kn'
              ? 'ಆನ್‌ಲೈನ್ ಪಾವತಿ ವಿಫಲವಾಗಿದೆ. ದಯವಿಟ್ಟು ಕೆಳಗಿನ UPI QR ಬಳಸಿ.'
              : 'Online payment failed. You can also pay via the UPI QR below.')
        );
      }
    } finally {
      setBusy(false);
    }
  };

  if (verifiedPayment) {
    return (
      <div className="rounded-xl bg-emerald-50 border border-emerald-300 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" />
          <div className="min-w-0 text-left">
            <p className="text-xs font-extrabold text-emerald-950">
              {verifiedPayment.method === 'cashfree'
                ? lang === 'kn'
                  ? `Cashfree ಪಾವತಿ ದೃಢೀಕರಿಸಲಾಗಿದೆ — ₹${verifiedPayment.amount}`
                  : `Cashfree Payment Verified — ₹${verifiedPayment.amount}`
                : lang === 'kn'
                ? `UPI / ಕಾರ್ಡ್ ಪಾವತಿ ದೃಢೀಕರಿಸಲಾಗಿದೆ — ₹${verifiedPayment.amount}`
                : `UPI / Card Payment Verified — ₹${verifiedPayment.amount}`}
            </p>
            <p className="text-[11px] font-mono text-emerald-800 break-all">
              ID: {verifiedPayment.paymentId}
            </p>
          </div>
        </div>
        {onClearVerified && (
          <button
            type="button"
            onClick={onClearVerified}
            className="text-[11px] font-bold text-slate-600 hover:text-slate-900 underline cursor-pointer"
          >
            {lang === 'kn' ? 'ಬದಲಿಸಿ' : 'Change'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white border border-blue-200 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px] font-bold text-slate-700">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-[#002970]">
            <Smartphone className="w-3 h-3" aria-hidden="true" />
            <span>UPI</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-900">
            <CreditCard className="w-3 h-3" aria-hidden="true" />
            <span>Visa · Mastercard · RuPay</span>
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-950">
            <CreditCard className="w-3 h-3" aria-hidden="true" />
            <span>{lang === 'kn' ? 'Paytm ಸ್ವೈಪ್ ಮಷಿನ್ (POS)' : 'Paytm Swipe Machine (POS)'}</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800">
          <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{lang === 'kn' ? 'ಸುರಕ್ಷಿತ ಪಾವತಿ' : 'Secure Checkout'}</span>
        </span>
      </div>

      {gatewayEnabled ? (
        <button
          type="button"
          onClick={() => void handlePayNow()}
          disabled={busy || validAmount <= 0}
          className="w-full py-2.5 px-4 text-xs sm:text-sm font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          {busy ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <CreditCard className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {lang === 'kn'
              ? `${activeGateway === 'cashfree' ? 'Cashfree ' : ''}UPI / ಕಾರ್ಡ್ / ನೆಟ್‌ಬ್ಯಾಂಕಿಂಗ್ ಪಾವತಿಸಿ${validAmount ? ` (₹${validAmount})` : ''}`
              : `Pay via ${activeGateway === 'cashfree' ? 'Cashfree ' : ''}UPI / Card / NetBanking${validAmount ? ` (₹${validAmount})` : ''}`}
          </span>
        </button>
      ) : (
        <p className="text-[11px] font-medium text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 leading-snug">
          {gatewayEnabled === null
            ? lang === 'kn'
              ? 'ಪಾವತಿ ವಿಧಾನಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...'
              : 'Checking payment options...'
            : lang === 'kn'
            ? 'Cashfree ಆನ್‌ಲೈನ್ ಪಾವತಿ ಗೇಟ್‌ವೇ (UPI / ಕಾರ್ಡ್ / ನೆಟ್‌ಬ್ಯಾಂಕಿಂಗ್) API ಕೀಗಳನ್ನು Settings → Secrets ನಲ್ಲಿ ಸೇರಿಸಿದ ತಕ್ಷಣ ಸಕ್ರಿಯವಾಗುತ್ತದೆ — ಈಗ ಕೆಳಗಿನ UPI / Paytm QR ಮೂಲಕ ತಕ್ಷಣ ಪಾವತಿಸಬಹುದು.'
            : 'Cashfree online gateway (UPI / Card / NetBanking) activates as soon as CASHFREE_APP_ID & CASHFREE_SECRET_KEY are added in Settings → Secrets — you can pay right now using the UPI / Paytm QR below.'}
        </p>
      )}

      {errMsg && (
        <p className="text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 rounded px-2.5 py-1.5">
          {errMsg}
        </p>
      )}
    </div>
  );
}

interface CounterPaymentToggleProps {
  lang: Language;
  mode: 'paytm_qr' | 'paytm_swipe';
  onChange: (mode: 'paytm_qr' | 'paytm_swipe') => void;
}

export function CounterPaymentToggle({
  lang,
  mode,
  onChange,
}: CounterPaymentToggleProps) {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100 border border-slate-200">
        <button
          type="button"
          onClick={() => onChange('paytm_qr')}
          className={`px-2 py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
            mode === 'paytm_qr'
              ? 'bg-[#002970] text-white'
              : 'text-slate-700 hover:bg-white'
          }`}
        >
          {lang === 'kn' ? 'Paytm / UPI QR' : 'Paytm / UPI QR'}
        </button>
        <button
          type="button"
          onClick={() => onChange('paytm_swipe')}
          className={`px-2 py-1.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
            mode === 'paytm_swipe'
              ? 'bg-amber-600 text-white'
              : 'text-slate-700 hover:bg-white'
          }`}
        >
          {lang === 'kn' ? 'Paytm ಸ್ವೈಪ್ ಮಷಿನ್' : 'Paytm Swipe Machine'}
        </button>
      </div>
      {mode === 'paytm_swipe' && (
        <p className="text-[11px] font-medium text-amber-950 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 leading-snug">
          {lang === 'kn'
            ? 'ಕೌಂಟರ್‌ನಲ್ಲಿರುವ Paytm EDC ಮಷಿನ್‌ನಲ್ಲಿ Debit / Credit / RuPay ಕಾರ್ಡ್ ಸ್ವೈಪ್ ಅಥವಾ ಟ್ಯಾಪ್ ಮಾಡಿ, ಪ್ರಿಂಟ್ ಸ್ಲಿಪ್‌ನಲ್ಲಿರುವ RRN / Approval Code ನಮೂದಿಸಿ.'
            : 'Swipe or Tap your Debit / Credit / RuPay card on our counter Paytm EDC machine, then enter the RRN / Approval Code printed on the slip.'}
        </p>
      )}
    </div>
  );
}

