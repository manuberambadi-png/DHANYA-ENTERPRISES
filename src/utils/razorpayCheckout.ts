export interface PaymentGatewayConfig {
  onlineGatewayEnabled: boolean;
  activeGateway: 'cashfree' | 'razorpay' | null;
  cashfreeEnabled: boolean;
  cashfreeEnv: 'production' | 'sandbox';
  razorpayKeyId: string | null;
  methods: Array<'upi' | 'card'>;
  currency: 'INR';
  merchantName: string;
}

export interface VerifiedOnlinePayment {
  paymentId: string;
  orderId: string;
  amount: number;
  receiptToken: string;
  method: 'cashfree' | 'razorpay';
}

interface RazorpaySuccessResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayCheckoutOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    name?: string;
    contact?: string;
    email?: string;
  };
  theme?: {
    color?: string;
  };
  config?: {
    display?: {
      preferences?: {
        show_default_blocks?: boolean;
      };
    };
  };
  handler: (response: RazorpaySuccessResponse) => void;
  modal?: {
    ondismiss?: () => void;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (res: { error?: { description?: string } }) => void) => void;
}

interface CashfreeCheckoutResult {
  error?: { message?: string; code?: string; type?: string };
  redirect?: boolean;
  paymentDetails?: { paymentMessage?: string };
}

interface CashfreeInstance {
  checkout: (options: {
    paymentSessionId: string;
    redirectTarget: '_modal' | '_self' | '_blank' | '_top';
  }) => Promise<CashfreeCheckoutResult>;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayInstance;
    Cashfree?: (options: { mode: 'production' | 'sandbox' }) => CashfreeInstance;
  }
}

let cachedConfig: PaymentGatewayConfig | null = null;
let configPromise: Promise<PaymentGatewayConfig> | null = null;
let razorpayScriptPromise: Promise<boolean> | null = null;
let cashfreeScriptPromise: Promise<boolean> | null = null;

export async function fetchPaymentGatewayConfig(force = false): Promise<PaymentGatewayConfig> {
  if (!force && cachedConfig) return cachedConfig;
  if (!force && configPromise) return configPromise;

  const fallback: PaymentGatewayConfig = {
    onlineGatewayEnabled: false,
    activeGateway: null,
    cashfreeEnabled: false,
    cashfreeEnv: 'production',
    razorpayKeyId: null,
    methods: ['upi', 'card'],
    currency: 'INR',
    merchantName: 'Dhanya Enterprises',
  };

  configPromise = fetch('/api/payments/config', { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) return fallback;
      const data = (await res.json()) as Partial<PaymentGatewayConfig>;
      const cashfreeEnabled = Boolean(data.cashfreeEnabled);
      const razorpayKeyId = typeof data.razorpayKeyId === 'string' ? data.razorpayKeyId : null;
      const activeGateway: 'cashfree' | 'razorpay' | null =
        data.activeGateway === 'cashfree' || cashfreeEnabled
          ? 'cashfree'
          : data.activeGateway === 'razorpay' || razorpayKeyId
          ? 'razorpay'
          : null;
      const normalized: PaymentGatewayConfig = {
        onlineGatewayEnabled: Boolean(data.onlineGatewayEnabled && activeGateway),
        activeGateway,
        cashfreeEnabled,
        cashfreeEnv: data.cashfreeEnv === 'sandbox' ? 'sandbox' : 'production',
        razorpayKeyId,
        methods: ['upi', 'card'],
        currency: 'INR',
        merchantName:
          typeof data.merchantName === 'string' && data.merchantName.trim()
            ? data.merchantName.trim()
            : 'Dhanya Enterprises',
      };
      cachedConfig = normalized;
      return normalized;
    })
    .catch(() => fallback)
    .finally(() => {
      configPromise = null;
    });

  return configPromise;
}

function loadCashfreeScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Cashfree) return Promise.resolve(true);
  if (cashfreeScriptPromise) return cashfreeScriptPromise;

  cashfreeScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://sdk.cashfree.com/js/v3/cashfree.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Cashfree)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Cashfree));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  return cashfreeScriptPromise;
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

async function startCashfreePayment(params: {
  serviceId: string;
  amountRupees?: number;
  description: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
}): Promise<VerifiedOnlinePayment> {
  const loaded = await loadCashfreeScript();
  if (!loaded || !window.Cashfree) {
    throw new Error('Unable to load Cashfree payment window. Please check your internet connection.');
  }

  const orderRes = await fetch('/api/payments/cashfree/order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      serviceId: params.serviceId,
      ...(typeof params.amountRupees === 'number' && params.amountRupees > 0
        ? { customAmount: Math.round(params.amountRupees) }
        : {}),
      description: params.description.slice(0, 120),
      ...(params.customerName?.trim() ? { customerName: params.customerName.trim() } : {}),
      ...(params.customerPhone?.trim()
        ? { customerPhone: params.customerPhone.replace(/\D/g, '').slice(-10) }
        : {}),
      ...(params.customerEmail?.trim() ? { customerEmail: params.customerEmail.trim() } : {}),
    }),
  });

  const orderData = (await orderRes.json().catch(() => ({}))) as {
    orderId?: string;
    paymentSessionId?: string;
    amountRupees?: number;
    env?: 'production' | 'sandbox';
    error?: string;
  };

  if (!orderRes.ok || !orderData.orderId || !orderData.paymentSessionId) {
    throw new Error(
      orderData.error || 'Cashfree online gateway is not enabled yet. Please use UPI QR below.'
    );
  }

  const cashfree = window.Cashfree({
    mode: orderData.env === 'sandbox' ? 'sandbox' : 'production',
  });

  const checkoutResult = await cashfree.checkout({
    paymentSessionId: orderData.paymentSessionId,
    redirectTarget: '_modal',
  });

  if (checkoutResult?.error) {
    const errText = checkoutResult.error.message || '';
    if (/cancel|dismiss|closed/i.test(errText)) {
      throw new Error('PAYMENT_CANCELLED');
    }
    throw new Error(errText || 'Payment was not completed. Please try again.');
  }

  const verifyRes = await fetch('/api/payments/cashfree/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId: orderData.orderId }),
  });

  const verifyData = (await verifyRes.json().catch(() => ({}))) as {
    verified?: boolean;
    paymentId?: string;
    orderId?: string;
    amount?: number;
    receiptToken?: string;
    error?: string;
  };

  if (
    !verifyRes.ok ||
    !verifyData.verified ||
    !verifyData.paymentId ||
    !verifyData.receiptToken
  ) {
    throw new Error(verifyData.error || 'Payment verification failed. Please retry.');
  }

  return {
    paymentId: verifyData.paymentId,
    orderId: verifyData.orderId || orderData.orderId,
    amount: verifyData.amount || orderData.amountRupees || 0,
    receiptToken: verifyData.receiptToken,
    method: 'cashfree',
  };
}

export async function startOnlineUpiCardPayment(params: {
  serviceId: string;
  amountRupees?: number;
  description: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
}): Promise<VerifiedOnlinePayment> {
  const cfg = await fetchPaymentGatewayConfig();
  if (cfg.activeGateway === 'cashfree') {
    return startCashfreePayment(params);
  }

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    throw new Error('Unable to load secure payment window. Please check your internet connection.');
  }

  const orderRes = await fetch('/api/payments/razorpay/order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      serviceId: params.serviceId,
      ...(typeof params.amountRupees === 'number' && params.amountRupees > 0
        ? { customAmount: Math.round(params.amountRupees) }
        : {}),
      description: params.description.slice(0, 120),
    }),
  });

  const orderData = (await orderRes.json().catch(() => ({}))) as {
    orderId?: string;
    amountPaise?: number;
    amountRupees?: number;
    currency?: string;
    keyId?: string;
    merchantName?: string;
    description?: string;
    error?: string;
  };

  if (!orderRes.ok || !orderData.orderId || !orderData.keyId || !orderData.amountPaise) {
    throw new Error(
      orderData.error || 'Online UPI/Card gateway is not enabled yet. Please use UPI QR below.'
    );
  }

  return new Promise<VerifiedOnlinePayment>((resolve, reject) => {
    let settled = false;
    const RazorpayCtor = window.Razorpay;
    if (!RazorpayCtor) {
      reject(new Error('Payment window failed to initialize.'));
      return;
    }

    const checkout = new RazorpayCtor({
      key: orderData.keyId!,
      amount: orderData.amountPaise!,
      currency: orderData.currency || 'INR',
      name: orderData.merchantName || 'Dhanya Enterprises',
      description: orderData.description || params.description.slice(0, 120),
      order_id: orderData.orderId!,
      prefill: {
        ...(params.customerName?.trim() ? { name: params.customerName.trim() } : {}),
        ...(params.customerPhone?.trim()
          ? { contact: params.customerPhone.replace(/\D/g, '').slice(-10) }
          : {}),
        ...(params.customerEmail?.trim() ? { email: params.customerEmail.trim() } : {}),
      },
      theme: {
        color: '#0A1E3D',
      },
      config: {
        display: {
          preferences: {
            show_default_blocks: true,
          },
        },
      },
      handler: (response) => {
        void fetch('/api/payments/razorpay/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          }),
        })
          .then(async (verifyRes) => {
            const verifyData = (await verifyRes.json().catch(() => ({}))) as {
              verified?: boolean;
              paymentId?: string;
              orderId?: string;
              amount?: number;
              receiptToken?: string;
              error?: string;
            };
            if (
              !verifyRes.ok ||
              !verifyData.verified ||
              !verifyData.paymentId ||
              !verifyData.receiptToken
            ) {
              throw new Error(verifyData.error || 'Payment signature verification failed.');
            }
            if (!settled) {
              settled = true;
              resolve({
                paymentId: verifyData.paymentId,
                orderId: verifyData.orderId || response.razorpay_order_id,
                amount: verifyData.amount || orderData.amountRupees || 0,
                receiptToken: verifyData.receiptToken,
                method: 'razorpay',
              });
            }
          })
          .catch((err) => {
            if (!settled) {
              settled = true;
              reject(err instanceof Error ? err : new Error('Unable to verify payment.'));
            }
          });
      },
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            reject(new Error('PAYMENT_CANCELLED'));
          }
        },
      },
    });

    checkout.on('payment.failed', (res) => {
      if (!settled) {
        settled = true;
        reject(new Error(res.error?.description || 'Payment failed. Please try again.'));
      }
    });

    checkout.open();
  });
}
