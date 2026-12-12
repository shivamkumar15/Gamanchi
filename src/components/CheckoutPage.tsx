import { type FormEvent, useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { useCart } from '../Cart';
import {
  INDIAN_STATES,
  validateIndianPhone,
  validateShippingAddress,
} from '../lib/address';
import type { AdminOrder } from '../lib/admin-types';
import { formatPrice, HANDLING_AND_OTHER_FEE } from '../lib/shopify';
import { PageShell } from '../Layout';

declare global {
  interface Window {
    Cashfree?: (opts: { mode: 'sandbox' | 'production' }) => {
      checkout: (opts: {
        paymentSessionId: string;
        redirectTarget?: '_modal' | '_self' | '_blank';
      }) => Promise<{ error?: { message?: string }; redirect?: boolean; paymentDetails?: unknown }>;
    };
  }
}

const API_BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');

let sdkPromise: Promise<void> | null = null;
function loadCashfreeSdk(): Promise<void> {
  if (typeof window !== 'undefined' && typeof window.Cashfree === 'function') {
    return Promise.resolve();
  }
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error('Could not load Cashfree payment SDK. Please check your connection and try again.'));
    };
    document.head.appendChild(script);
  });
  return sdkPromise;
}

function getReturnOrderId(): string | null {
  const fromSearch = new URLSearchParams(window.location.search).get('cf_order_id');
  if (fromSearch) return fromSearch;
  const hashQuery = window.location.hash.split('?')[1];
  if (!hashQuery) return null;
  return new URLSearchParams(hashQuery).get('cf_order_id');
}

export function CheckoutPage() {
  const { items, total: cartSubtotal, clear } = useCart();

  const [config, setConfig] = useState<{ enabled: boolean; mode: 'sandbox' | 'production' } | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingState, setShippingState] = useState('');
  const [postcode, setPostcode] = useState('');
  const [notes, setNotes] = useState('');

  const [promoInput, setPromoInput] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [handlingFee, setHandlingFee] = useState(HANDLING_AND_OTHER_FEE);
  const [promoMessage, setPromoMessage] = useState('');
  const [promoError, setPromoError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<AdminOrder | null>(null);

  const activeHandlingFee = items.length > 0 ? handlingFee : 0;
  const payableTotal = items.length > 0 ? Math.max(1, cartSubtotal - discountAmount + activeHandlingFee) : 0;

  const verifyOrder = async (orderId: string) => {
    setVerifying(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/checkout/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        status?: string;
        order?: AdminOrder;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? 'Could not verify payment.');
      if (data.ok && data.order) {
        setConfirmedOrder(data.order);
        clear();
        if (window.location.search.includes('cf_order_id')) {
          window.history.replaceState({}, '', `${window.location.pathname}#/checkout`);
        }
      } else {
        setError(`Payment is ${data.status ?? 'not completed yet'}. You can retry below.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify payment.');
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    fetch(`${API_BASE}/api/checkout/config`)
      .then((res) => res.json())
      .then((data: { enabled: boolean; mode: 'sandbox' | 'production' }) => setConfig(data))
      .catch(() => setConfig({ enabled: false, mode: 'sandbox' }));

    const returnOrderId = getReturnOrderId();
    if (returnOrderId) {
      void verifyOrder(returnOrderId);
    }
  }, []);

  const handleApplyPromo = async () => {
    setPromoMessage('');
    setPromoError('');
    if (!promoInput.trim()) {
      setAppliedCode(null);
      setDiscountAmount(0);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/checkout/quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({ variantId: i.variantId, qty: i.qty })),
          discountCode: promoInput.trim(),
        }),
      });
      const data = (await res.json()) as {
        handlingFee?: number;
        discountCode?: string | null;
        discountAmount?: number;
        discountError?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? 'Could not validate code.');
      if (typeof data.handlingFee === 'number') setHandlingFee(data.handlingFee);
      if (data.discountError) {
        setAppliedCode(null);
        setDiscountAmount(0);
        setPromoError(data.discountError);
        return;
      }
      if (data.discountCode) {
        setAppliedCode(data.discountCode);
        setDiscountAmount(data.discountAmount ?? 0);
        setPromoMessage(
          data.discountAmount && data.discountAmount > 0
            ? `${data.discountCode} applied (${formatPrice(data.discountAmount)} off)`
            : `${data.discountCode} applied`,
        );
      }
    } catch (err) {
      setPromoError(err instanceof Error ? err.message : 'Could not apply code.');
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    const addressError =
      validateIndianPhone(phone) ??
      validateShippingAddress({
        customerName,
        shippingAddress,
        shippingCity,
        shippingState,
        postcode,
      });
    if (addressError) {
      setError(addressError);
      return;
    }
    setSubmitting(true);
    try {
      const [res] = await Promise.all([
        fetch(`${API_BASE}/api/checkout/create-order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerName,
            customerEmail,
            phone,
            shippingAddress,
            shippingCity,
            shippingState,
            postcode,
            notes,
            discountCode: appliedCode,
            items: items.map((i) => ({ variantId: i.variantId, qty: i.qty })),
          }),
        }),
        loadCashfreeSdk(),
      ]);
      const data = (await res.json()) as {
        orderId?: string;
        paymentSessionId?: string;
        mode?: 'sandbox' | 'production';
        error?: string;
      };
      if (!res.ok || !data.paymentSessionId || !data.orderId) {
        throw new Error(data.error ?? 'Could not start Cashfree checkout.');
      }
      if (typeof window.Cashfree !== 'function') {
        throw new Error('Cashfree SDK failed to initialize.');
      }
      const cashfree = window.Cashfree({ mode: data.mode ?? config?.mode ?? 'sandbox' });
      const result = await cashfree.checkout({
        paymentSessionId: data.paymentSessionId,
        redirectTarget: '_modal',
      });
      if (result.error) {
        setError(result.error.message ?? 'Payment was cancelled or could not be completed.');
        return;
      }
      if (!result.redirect) {
        await verifyOrder(data.orderId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  if (verifying) {
    return (
      <PageShell>
        <p className="info-eyebrow">CASHFREE CHECKOUT</p>
        <h1 className="info-title">
          Confirming your <em>payment…</em>
        </h1>
        <p className="info-lead">Please wait a moment while we verify your order with Cashfree.</p>
      </PageShell>
    );
  }

  if (confirmedOrder) {
    return (
      <PageShell>
        <p className="info-eyebrow">ORDER CONFIRMED</p>
        <h1 className="info-title">
          Thank you, <em>{confirmedOrder.customerName.split(' ')[0]}.</em>
        </h1>
        <p className="info-lead">
          Your handcrafted ritual bars are being prepared. Your order reference is{' '}
          <strong>#{confirmedOrder.id}</strong>.
        </p>

        <div className="checkout-confirmed-card">
          <div className="checkout-confirmed-head">
            <CheckCircle2 size={22} strokeWidth={1.6} />
            <div>
              <strong>Payment Received via Cashfree</strong>
              <span>Order #{confirmedOrder.id} · {formatPrice(confirmedOrder.total)}</span>
            </div>
          </div>
          <div className="checkout-confirmed-grid">
            <div>
              <h3>Delivering to</h3>
              <p>{confirmedOrder.customerName}</p>
              <p>{confirmedOrder.shippingAddress}</p>
              {confirmedOrder.customerPhone ? <p>+91 {confirmedOrder.customerPhone}</p> : null}
              <p>{confirmedOrder.customerEmail}</p>
            </div>
            <div>
              <h3>Items</h3>
              <ul>
                {confirmedOrder.items.map((item, idx) => (
                  <li key={idx}>
                    <span>{item.name} × {item.qty}</span>
                    <span>{formatPrice(item.price * item.qty)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="info-actions">
          <a className="pill-btn dark" href="#/shop">
            CONTINUE SHOPPING <ArrowRight size={14} />
          </a>
          <a className="pill-btn outline-dark" href="#/">
            BACK TO HOME
          </a>
        </div>
      </PageShell>
    );
  }

  if (items.length === 0) {
    return (
      <PageShell>
        <p className="info-eyebrow">CHECKOUT</p>
        <h1 className="info-title">
          Your ritual bag is <em>empty.</em>
        </h1>
        <p className="info-lead">Add one of our botanical soap bars before heading to checkout.</p>
        <div className="info-actions">
          <a className="pill-btn dark" href="#/shop">
            EXPLORE THE COLLECTION <ArrowRight size={14} />
          </a>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <p className="info-eyebrow">SECURE CHECKOUT</p>
      <h1 className="info-title">
        Delivery &amp; <em>payment</em>
      </h1>
      <p className="info-lead">
        Enter your Indian delivery address for Shiprocket dispatch and pay securely via UPI, cards, or
        netbanking with Cashfree.
      </p>

      {config && !config.enabled ? (
        <p className="checkout-alert">
          Online payments are not configured yet on this server (missing Cashfree API keys).
        </p>
      ) : null}
      {error ? <p className="checkout-alert checkout-alert--error">{error}</p> : null}

      <div className="checkout-layout">
        <form className="info-form checkout-form" onSubmit={handleSubmit}>
          <h2>Shipping details</h2>
          <label>
            Full name
            <input
              type="text"
              required
              minLength={3}
              autoComplete="name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder=""
            />
          </label>
          <div className="checkout-row">
            <label>
              Email address
              <input
                type="email"
                required
                autoComplete="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder=""
              />
            </label>
            <label>
              10-digit mobile number
              <input
                type="tel"
                required
                inputMode="numeric"
                pattern="[6-9]\d{9}"
                maxLength={10}
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder=""
              />
            </label>
          </div>
          <label>
            Street address, flat &amp; landmark
            <input
              type="text"
              required
              minLength={10}
              autoComplete="street-address"
              value={shippingAddress}
              onChange={(e) => setShippingAddress(e.target.value)}
              placeholder=""
            />
          </label>
          <div className="checkout-row checkout-row--three">
            <label>
              City
              <input
                type="text"
                required
                minLength={2}
                autoComplete="address-level2"
                value={shippingCity}
                onChange={(e) => setShippingCity(e.target.value)}
                placeholder=""
              />
            </label>
            <label>
              State
              <select
                required
                value={shippingState}
                onChange={(e) => setShippingState(e.target.value)}
              >
                <option value="" disabled>
                  Select state
                </option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </label>
            <label>
              PIN code
              <input
                type="text"
                required
                inputMode="numeric"
                pattern="[1-9]\d{5}"
                maxLength={6}
                autoComplete="postal-code"
                value={postcode}
                onChange={(e) => setPostcode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder=""
              />
            </label>
          </div>

          <button
            type="submit"
            className="pill-btn dark checkout-pay-btn"
            disabled={submitting || (config !== null && !config.enabled)}
          >
            <Lock size={14} strokeWidth={1.6} />
            {submitting ? 'OPENING CASHFREE…' : `PAY ${formatPrice(payableTotal)} WITH CASHFREE`}
          </button>
          <p className="checkout-trust">
            <ShieldCheck size={14} strokeWidth={1.6} />
            256-bit encrypted checkout · UPI, RuPay, Visa, Mastercard &amp; Netbanking
          </p>
          {/* Legal links open in a new tab so a shopper's half-filled form isn't lost. */}
          <p className="checkout-consent">
            By placing this order you agree to our{' '}
            <a href="#/terms" target="_blank" rel="noopener noreferrer">
              Terms of Service
            </a>{' '}
            and{' '}
            <a href="#/privacy" target="_blank" rel="noopener noreferrer">
              Privacy Policy
            </a>
            .
          </p>
        </form>

        <aside className="checkout-summary">
          <h2>Order summary</h2>
          <ul className="checkout-items">
            {items.map((item) => (
              <li key={item.variantId}>
                <div className="checkout-item-info">
                  {item.image ? <img src={item.image} alt="" width={52} height={64} /> : null}
                  <div>
                    <p className="checkout-item-title">{item.title}</p>
                    <p className="checkout-item-qty">Qty: {item.qty}</p>
                  </div>
                </div>
                <span className="checkout-item-price">{formatPrice(item.price * item.qty)}</span>
              </li>
            ))}
          </ul>

          <div className="checkout-promo">
            <input
              type="text"
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
              placeholder="Discount code"
              aria-label="Discount code"
            />
            <button type="button" className="pill-btn outline-dark" onClick={handleApplyPromo}>
              APPLY
            </button>
          </div>
          {promoMessage ? <p className="info-note">{promoMessage}</p> : null}
          {promoError ? <p className="checkout-promo-err">{promoError}</p> : null}

          <div className="checkout-totals">
            <div>
              <span>Subtotal</span>
              <span>{formatPrice(cartSubtotal)}</span>
            </div>
            <div>
              <span>Handling and other</span>
              <span>{formatPrice(activeHandlingFee)}</span>
            </div>
            {discountAmount > 0 ? (
              <div className="checkout-discount-row">
                <span>Discount ({appliedCode})</span>
                <span>−{formatPrice(discountAmount)}</span>
              </div>
            ) : null}
            <div>
              <span>Shipping</span>
              <span>{payableTotal >= 699 ? 'Free' : 'Free'}</span>
            </div>
            <div className="checkout-grand-total">
              <span>Total</span>
              <span>{formatPrice(payableTotal)}</span>
            </div>
          </div>
        </aside>
      </div>
    </PageShell>
  );
}
