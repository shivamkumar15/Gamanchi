import { type FormEvent, type ReactNode, useEffect, useMemo, useState } from 'react';
import { Check, ExternalLink, Printer, Plus, Trash2, Truck, Upload, X } from 'lucide-react';
import type {
  AdminCampaign,
  AdminCustomer,
  AdminDiscount,
  AdminOrder,
  AdminProduct,
  CampaignChannel,
  CampaignStatus,
  DiscountType,
  OrderStatus,
  ProductCategory,
  ProductStatus,
} from '../lib/admin-types';
import { adminApi, formatINR } from './admin-api';
import cardOatHaldiImg from '../assets/images/editorial/card-oat-haldi.webp';
import cardTulsiNeemImg from '../assets/images/editorial/card-tulsi-neem.webp';
import haldiBarImg from '../assets/images/soap_haldi_bar_3d_1795627426027.jpg';
import botanicalBarImg from '../assets/images/soap_bar_3d_1795626971609.jpg';
import giftBoxImg from '../assets/images/editorial/gift-box.webp';
import storyCraftImg from '../assets/images/editorial/story-craft.webp';

const PRESET_IMAGES = [
  { label: 'Kesar Haldi', url: cardOatHaldiImg },
  { label: 'Tulsi Neem', url: cardTulsiNeemImg },
  { label: 'Haldi Bar', url: haldiBarImg },
  { label: 'Botanical Bar', url: botanicalBarImg },
  { label: 'Gift Duo', url: giftBoxImg },
  { label: 'Atelier Craft', url: storyCraftImg },
];

function ModalShell({
  title,
  subtitle,
  onClose,
  maxWidth = 'max-w-xl',
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1c2317]/45 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl bg-[#fcfaf6] border border-[#e3ddd2] shadow-2xl text-[#221b14]`}
        style={{ fontFamily: 'var(--sans)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#ebe5da] bg-[#fcfaf6]/95 px-6 py-4 backdrop-blur-sm">
          <div>
            <h2 className="text-xl font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
              {title}
            </h2>
            {subtitle ? <p className="text-xs text-[#6f685d] mt-0.5">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-full p-1.5 text-[#6f685d] hover:bg-[#efeae0] hover:text-[#232a1d] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

const inputCls =
  'w-full rounded-xl border border-[#ddd6c8] bg-white px-3.5 py-2 text-sm text-[#221b14] placeholder:text-[#9c9487] focus:border-[#4b5f3d] focus:outline-none';
const labelCls = 'block text-xs font-medium text-[#5e574c] mb-1.5';

/* ----------------------------- Product Modal ---------------------------- */

export function ProductModal({
  product,
  onClose,
  onSave,
}: {
  product: AdminProduct | null;
  onClose: () => void;
  onSave: (payload: Partial<AdminProduct>, existingId?: string) => Promise<void>;
}) {
  const [name, setName] = useState(product?.name ?? '');
  const [subtitle, setSubtitle] = useState(product?.subtitle ?? '');
  const [sku, setSku] = useState(product?.sku ?? `GAM-${Math.floor(100 + Math.random() * 900)}`);
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? 'Signature Bars');
  const [price, setPrice] = useState(product?.price !== undefined ? String(product.price) : '');
  const [compareAtPrice, setCompareAtPrice] = useState(product?.compareAtPrice ? String(product.compareAtPrice) : '');
  const [stock, setStock] = useState(product?.stock !== undefined ? String(product.stock) : '0');
  const [lowStockThreshold, setLowStockThreshold] = useState(String(product?.lowStockThreshold ?? 15));
  const [pack, setPack] = useState(product?.pack ?? 'Pack of 1 · 100g');
  const [scentNotes, setScentNotes] = useState(product?.scentNotes ?? '');
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? 'Active');
  const [image, setImage] = useState(product?.image ?? PRESET_IMAGES[0].url);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleUpload = async (file: File) => {
    setUploading(true);
    setError('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Could not read file'));
        reader.readAsDataURL(file);
      });
      const res = await adminApi.uploadProductMedia(name || 'soap', dataUrl);
      setImage(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(
        {
          name,
          subtitle,
          sku,
          category,
          price: Number(price),
          compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
          stock: Number(stock),
          lowStockThreshold: Number(lowStockThreshold),
          pack,
          scentNotes,
          status,
          image,
        },
        product?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={product ? `Edit ${product.name}` : 'Add New Botanical Soap'}
      subtitle="Changes save immediately to your Soap Atelier inventory."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-4 rounded-xl border border-[#e7e0d4] bg-[#f7f4ee] p-3">
          <img src={image} alt="" className="h-16 w-16 rounded-xl object-cover border border-[#dfd8ca] shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-[#4a4339] mb-2">Select atelier photo or upload</p>
            <div className="flex flex-wrap gap-1.5">
              {PRESET_IMAGES.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setImage(preset.url)}
                  className={`rounded-lg px-2 py-1 text-[11px] border cursor-pointer transition ${
                    image === preset.url
                      ? 'border-[#3d5230] bg-[#3d5230] text-white'
                      : 'border-[#ddd6c8] bg-white text-[#4f493f] hover:border-[#94a083]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              <label className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[#8fa07c] bg-white px-2.5 py-1 text-[11px] font-medium text-[#3d5230] cursor-pointer hover:bg-[#f0f4eb]">
                <Upload size={12} />
                {uploading ? 'Uploading…' : 'Upload'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUpload(f);
                  }}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={labelCls}>Product Name *</label>
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls}>Subtitle / Benefit</label>
            <input
              className={inputCls}
              placeholder="e.g. Brightening · Warm Saffron"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>SKU</label>
            <input className={inputCls} value={sku} onChange={(e) => setSku(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Category</label>
            <select
              className={inputCls}
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategory)}
            >
              <option value="Signature Bars">Signature Bars</option>
              <option value="Botanical Scrubs">Botanical Scrubs</option>
              <option value="Gift Sets">Gift Sets</option>
              <option value="Limited Batch">Limited Batch</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Price (₹) *</label>
            <input
              type="number"
              min={1}
              className={inputCls}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Compare-at Price (₹)</label>
            <input
              type="number"
              min={0}
              className={inputCls}
              placeholder="Optional"
              value={compareAtPrice}
              onChange={(e) => setCompareAtPrice(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Stock Quantity *</label>
            <input
              type="number"
              min={0}
              className={inputCls}
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Low-Stock Alert Threshold</label>
            <input
              type="number"
              min={1}
              className={inputCls}
              value={lowStockThreshold}
              onChange={(e) => setLowStockThreshold(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Pack / Weight</label>
            <input className={inputCls} value={pack} onChange={(e) => setPack(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Visibility Status</label>
            <select
              className={inputCls}
              value={status}
              onChange={(e) => setStatus(e.target.value as ProductStatus)}
            >
              <option value="Active">Active (Listed)</option>
              <option value="Draft">Draft (Hidden)</option>
            </select>
          </div>
        </div>

        <div>
          <label className={labelCls}>Botanical Scent Notes</label>
          <textarea
            rows={2}
            className={inputCls}
            value={scentNotes}
            onChange={(e) => setScentNotes(e.target.value)}
            placeholder="Kashmiri saffron, wild turmeric & soothing oils"
          />
        </div>

        {error ? <p className="text-xs text-[#b53726]">{error}</p> : null}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#ddd6c8] bg-white px-4 py-2 text-xs font-medium text-[#4f493f] hover:bg-[#f3efe6] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#2f3b26] px-5 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : product ? 'Save Product' : 'Create Product'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ----------------------------- Order Modals ----------------------------- */

export function OrderDetailModal({
  order,
  onClose,
  onUpdate,
  onShip,
}: {
  order: AdminOrder;
  onClose: () => void;
  onUpdate: (orderId: string, payload: { status: OrderStatus; notes: string }) => Promise<void>;
  onShip?: (
    orderId: string,
    payload: {
      postcode: string;
      state: string;
      phone: string;
      weight?: number;
    },
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [notes, setNotes] = useState(order.notes);
  const [saving, setSaving] = useState(false);

  const inferredPin = order.shippingPostcode ?? (/\b(\d{6})\b/.exec(order.shippingAddress)?.[1] || '');
  const [postcode, setPostcode] = useState(inferredPin);
  const [shipState, setShipState] = useState(order.shippingState ?? '');
  const [phone, setPhone] = useState(order.customerPhone ?? '');
  const [weight, setWeight] = useState('0.5');
  const [shippingBusy, setShippingBusy] = useState(false);
  const [shipError, setShipError] = useState('');

  useEffect(() => {
    setStatus(order.status);
    setNotes(order.notes);
  }, [order.status, order.notes]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onUpdate(order.id, { status, notes });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleCreateShipment = async () => {
    if (!onShip) return;
    setShipError('');
    setShippingBusy(true);
    try {
      await onShip(order.id, {
        postcode: postcode.trim(),
        state: shipState.trim(),
        phone: phone.replace(/\D/g, '').slice(-10),
        weight: Number(weight) > 0 ? Number(weight) : 0.5,
      });
    } catch (err) {
      setShipError(err instanceof Error ? err.message : 'Could not create Shiprocket shipment.');
    } finally {
      setShippingBusy(false);
    }
  };

  return (
    <ModalShell
      title={`Order #${order.id}`}
      subtitle={`Placed ${new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`}
      onClose={onClose}
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#e7e0d4] bg-[#f7f4ee] p-4 text-xs">
          <div>
            <p className="uppercase tracking-wider text-[10px] text-[#7a7266] mb-1">Customer</p>
            <p className="text-sm font-semibold text-[#232a1d]">{order.customerName}</p>
            <p className="text-[#5e574c]">{order.customerEmail}</p>
          </div>
          <div>
            <p className="uppercase tracking-wider text-[10px] text-[#7a7266] mb-1">Shipping & Payment</p>
            <p className="text-[#232a1d]">{order.shippingAddress}</p>
            <p className="text-[#5e574c] mt-0.5">Paid via {order.paymentMethod}</p>
          </div>
        </div>

        <div>
          <p className={labelCls}>Order Items</p>
          <div className="divide-y divide-[#eee8dc] rounded-xl border border-[#e7e0d4] bg-white">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex items-center gap-3 p-3">
                <img src={item.image} alt="" className="h-11 w-11 rounded-lg object-cover border border-[#e6dfd2]" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#232a1d] truncate">{item.name}</p>
                  <p className="text-xs text-[#7a7266]">
                    {formatINR(item.price)} × {item.qty}
                  </p>
                </div>
                <p className="text-sm font-semibold text-[#232a1d]">{formatINR(item.price * item.qty)}</p>
              </div>
            ))}
          </div>
          <div className="mt-3 space-y-1 text-xs text-[#5e574c] px-1">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{formatINR(order.subtotal)}</span>
            </div>
            {order.handlingFee ? (
              <div className="flex justify-between">
                <span>Handling and other</span>
                <span>{formatINR(order.handlingFee)}</span>
              </div>
            ) : null}
            {order.discountAmount > 0 ? (
              <div className="flex justify-between text-[#3c6831]">
                <span>Discount ({order.discountCode})</span>
                <span>−{formatINR(order.discountAmount)}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-sm font-semibold text-[#232a1d] pt-1 border-t border-[#ebe5da]">
              <span>Total</span>
              <span>{formatINR(order.total)}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelCls}>Fulfillment Status</label>
            <select
              className={inputCls}
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
            >
              <option value="Processing">Processing</option>
              <option value="Shipped">Shipped</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Fulfillment Notes</label>
            <input
              className={inputCls}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Tracking number or gift note"
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#e7e0d4] bg-[#f7f4ee] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#232a1d]">
              <Truck size={15} className="text-[#4b5f3d]" />
              <span>Shiprocket Dispatch</span>
            </div>
            {order.shipment ? (
              <span className="rounded-full bg-[#e4eedb] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#2f5126]">
                Shipment #{order.shipment.shipmentId}
              </span>
            ) : null}
          </div>

          {order.shipment ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#4f493f]">
              <div className="space-y-0.5">
                <p>
                  Courier: <strong className="text-[#232a1d]">{order.shipment.courier || 'Assigned on Shiprocket'}</strong>
                </p>
                {order.shipment.awb ? (
                  <p>
                    AWB: <strong className="text-[#232a1d]">{order.shipment.awb}</strong>
                  </p>
                ) : null}
              </div>
              {order.shipment.trackingUrl ? (
                <a
                  href={order.shipment.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-[#cfd8c5] bg-white px-3 py-1.5 text-xs font-medium text-[#2f3b26] hover:bg-[#eff4ea]"
                >
                  Track Shipment <ExternalLink size={12} />
                </a>
              ) : null}
            </div>
          ) : order.status === 'Cancelled' ? (
            <p className="text-xs text-[#7a7266]">Cancelled orders cannot be dispatched via Shiprocket.</p>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className={labelCls}>PIN Code</label>
                  <input
                    className={inputCls}
                    value={postcode}
                    onChange={(e) => setPostcode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="400001"
                    maxLength={6}
                  />
                </div>
                <div>
                  <label className={labelCls}>State</label>
                  <input
                    className={inputCls}
                    value={shipState}
                    onChange={(e) => setShipState(e.target.value)}
                    placeholder="Maharashtra"
                  />
                </div>
                <div>
                  <label className={labelCls}>10-digit Phone</label>
                  <input
                    className={inputCls}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="9876543210"
                    maxLength={10}
                  />
                </div>
                <div>
                  <label className={labelCls}>Weight (kg)</label>
                  <input
                    className={inputCls}
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                  />
                </div>
              </div>
              {shipError ? <p className="text-xs text-[#9c3221]">{shipError}</p> : null}
              <button
                type="button"
                disabled={shippingBusy || !onShip}
                onClick={handleCreateShipment}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#4b5f3d] px-4 py-2 text-xs font-medium text-white hover:bg-[#3b4c30] disabled:opacity-50 cursor-pointer"
              >
                <Truck size={14} /> {shippingBusy ? 'Creating Shipment…' : 'Create Shiprocket Shipment'}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd6c8] bg-white px-3.5 py-2 text-xs font-medium text-[#4f493f] hover:bg-[#f3efe6] cursor-pointer"
          >
            <Printer size={14} /> Print Invoice
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#ddd6c8] bg-white px-4 py-2 text-xs font-medium text-[#4f493f] hover:bg-[#f3efe6] cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f3b26] px-5 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
            >
              <Check size={14} /> {saving ? 'Updating…' : 'Update Order'}
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

export function CreateOrderModal({
  products,
  customers,
  discounts,
  preselectedCustomerId,
  onClose,
  onCreate,
}: {
  products: AdminProduct[];
  customers: AdminCustomer[];
  discounts: AdminDiscount[];
  preselectedCustomerId?: string;
  onClose: () => void;
  onCreate: (payload: {
    customerId?: string;
    customerName?: string;
    customerEmail?: string;
    shippingCity?: string;
    shippingAddress?: string;
    items: Array<{ productId: string; qty: number }>;
    discountCode?: string | null;
    paymentMethod: AdminOrder['paymentMethod'];
    notes?: string;
  }) => Promise<void>;
}) {
  const [customerId, setCustomerId] = useState(preselectedCustomerId ?? customers[0]?.id ?? 'new');
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestCity, setGuestCity] = useState('');
  const [lines, setLines] = useState<Array<{ productId: string; qty: number }>>([
    { productId: products[0]?.id ?? '', qty: 1 },
  ]);
  const [discountCode, setDiscountCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<AdminOrder['paymentMethod']>('UPI');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const { subtotal, discountAmt, total } = useMemo(() => {
    const sub = lines.reduce((sum, l) => {
      const prod = products.find((p) => p.id === l.productId);
      return sum + (prod ? prod.price * l.qty : 0);
    }, 0);
    const code = discountCode.trim().toUpperCase();
    const disc = discounts.find((d) => d.code === code && d.active);
    let off = 0;
    if (disc && sub >= disc.minOrder) {
      if (disc.type === 'percentage') off = Math.round((sub * disc.value) / 100);
      else if (disc.type === 'fixed') off = Math.min(sub, disc.value);
    }
    return { subtotal: sub, discountAmt: off, total: Math.max(0, sub - off) };
  }, [lines, products, discountCode, discounts]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const isNew = customerId === 'new';
      await onCreate({
        ...(isNew
          ? { customerName: guestName, customerEmail: guestEmail, shippingCity: guestCity }
          : { customerId }),
        items: lines.filter((l) => l.productId && l.qty > 0),
        discountCode: discountCode.trim() || null,
        paymentMethod,
        notes,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create order');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="Create Manual Order"
      subtitle="Automatically deducts inventory stock and updates customer & revenue metrics."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Customer</label>
          <select className={inputCls} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.city})
              </option>
            ))}
            <option value="new">+ New Walk-in / Phone Customer</option>
          </select>
        </div>

        {customerId === 'new' ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-[#e7e0d4] bg-[#f7f4ee] p-3">
            <div>
              <label className={labelCls}>Full Name *</label>
              <input className={inputCls} value={guestName} onChange={(e) => setGuestName(e.target.value)} required />
            </div>
            <div>
              <label className={labelCls}>Email *</label>
              <input
                type="email"
                className={inputCls}
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className={labelCls}>City</label>
              <input className={inputCls} value={guestCity} onChange={(e) => setGuestCity(e.target.value)} />
            </div>
          </div>
        ) : null}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-[#5e574c]">Line Items</label>
            <button
              type="button"
              onClick={() => setLines((cur) => [...cur, { productId: products[0]?.id ?? '', qty: 1 }])}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#3d5230] hover:underline cursor-pointer"
            >
              <Plus size={13} /> Add Bar
            </button>
          </div>
          <div className="space-y-2">
            {products.length === 0 ? (
              <p className="text-xs text-[#7a7266] rounded-xl border border-[#e7e0d4] bg-[#f7f4ee] px-3 py-2.5">
                No products available yet. Add a product first before creating an order.
              </p>
            ) : (
              lines.map((line, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <select
                  className={inputCls}
                  value={line.productId}
                  onChange={(e) =>
                    setLines((cur) => cur.map((x, i) => (i === idx ? { ...x, productId: e.target.value } : x)))
                  }
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatINR(p.price)} ({p.stock} left)
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={line.qty}
                  onChange={(e) =>
                    setLines((cur) =>
                      cur.map((x, i) => (i === idx ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x)),
                    )
                  }
                  className="w-20 rounded-xl border border-[#ddd6c8] bg-white px-3 py-2 text-sm"
                />
                {lines.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setLines((cur) => cur.filter((_, i) => i !== idx))}
                    className="p-2 text-[#8a6a60] hover:text-[#b53726] cursor-pointer"
                    aria-label="Remove item"
                  >
                    <Trash2 size={15} />
                  </button>
                ) : null}
              </div>
              ))
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Promo Code (Optional)</label>
            <input
              className={inputCls}
              placeholder="e.g. RITUAL15"
              value={discountCode}
              onChange={(e) => setDiscountCode(e.target.value.toUpperCase())}
            />
          </div>
          <div>
            <label className={labelCls}>Payment Method</label>
            <select
              className={inputCls}
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as AdminOrder['paymentMethod'])}
            >
              <option value="UPI">UPI</option>
              <option value="Cashfree">Cashfree</option>
              <option value="Card">Card</option>
              <option value="COD">Cash on Delivery</option>
            </select>
          </div>
        </div>

        <div>
          <label className={labelCls}>Order Notes</label>
          <input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Gift wrap, courier instructions…" />
        </div>

        <div className="rounded-xl border border-[#e7e0d4] bg-[#f7f4ee] px-4 py-3 text-xs space-y-1">
          <div className="flex justify-between text-[#5e574c]">
            <span>Subtotal</span>
            <span>{formatINR(subtotal)}</span>
          </div>
          {discountAmt > 0 ? (
            <div className="flex justify-between text-[#3c6831]">
              <span>Discount Applied</span>
              <span>−{formatINR(discountAmt)}</span>
            </div>
          ) : null}
          <div className="flex justify-between text-sm font-semibold text-[#232a1d] pt-1 border-t border-[#e2dacb]">
            <span>Order Total</span>
            <span>{formatINR(total)}</span>
          </div>
        </div>

        {error ? <p className="text-xs text-[#b53726]">{error}</p> : null}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#ddd6c8] bg-white px-4 py-2 text-xs font-medium text-[#4f493f] hover:bg-[#f3efe6] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || products.length === 0}
            className="rounded-xl bg-[#2f3b26] px-5 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Placing Order…' : 'Create Order'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ---------------------------- Customer Modals --------------------------- */

export function CustomerModal({
  customer,
  onClose,
  onSave,
}: {
  customer: AdminCustomer | null;
  onClose: () => void;
  onSave: (payload: Partial<AdminCustomer>, existingId?: string) => Promise<void>;
}) {
  const [name, setName] = useState(customer?.name ?? '');
  const [email, setEmail] = useState(customer?.email ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [city, setCity] = useState(customer?.city ?? '');
  const [address, setAddress] = useState(customer?.address ?? '');
  const [segment, setSegment] = useState<AdminCustomer['segment']>(customer?.segment ?? 'New');
  const [favoriteScent, setFavoriteScent] = useState(customer?.favoriteScent ?? '');
  const [notes, setNotes] = useState(customer?.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave({ name, email, phone, city, address, segment, favoriteScent, notes }, customer?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save customer');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={customer ? `Edit ${customer.name}` : 'Add Customer'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={labelCls}>Full Name *</label>
            <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls}>Email *</label>
            <input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <label className={labelCls}>Phone</label>
            <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>City</label>
            <input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Segment</label>
            <select
              className={inputCls}
              value={segment}
              onChange={(e) => setSegment(e.target.value as AdminCustomer['segment'])}
            >
              <option value="New">New</option>
              <option value="Repeat">Repeat</option>
              <option value="VIP">VIP</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Favorite Scent Note</label>
            <input className={inputCls} value={favoriteScent} onChange={(e) => setFavoriteScent(e.target.value)} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Shipping Address</label>
          <input className={inputCls} value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Atelier Notes</label>
          <textarea rows={2} className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        {error ? <p className="text-xs text-[#b53726]">{error}</p> : null}
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#ddd6c8] bg-white px-4 py-2 text-xs font-medium text-[#4f493f] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#2f3b26] px-5 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
          >
            {saving ? 'Saving…' : customer ? 'Save Customer' : 'Add Customer'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function CustomerDetailModal({
  customer,
  orders,
  onClose,
  onNewOrder,
}: {
  customer: AdminCustomer;
  orders: AdminOrder[];
  onClose: () => void;
  onNewOrder: (customerId: string) => void;
}) {
  const customerOrders = orders.filter((o) => o.customerId === customer.id || o.customerEmail === customer.email);

  return (
    <ModalShell
      title={customer.name}
      subtitle={`${customer.segment} Customer · Joined ${customer.joinedAt}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl border border-[#e7e0d4] bg-[#f7f4ee] p-3">
            <p className="text-[11px] text-[#6f685d]">Orders</p>
            <p className="text-lg font-semibold text-[#232a1d]">{customer.ordersCount}</p>
          </div>
          <div className="rounded-xl border border-[#e7e0d4] bg-[#f7f4ee] p-3">
            <p className="text-[11px] text-[#6f685d]">Total Spent</p>
            <p className="text-lg font-semibold text-[#232a1d]">{formatINR(customer.totalSpent)}</p>
          </div>
          <div className="rounded-xl border border-[#e7e0d4] bg-[#f7f4ee] p-3">
            <p className="text-[11px] text-[#6f685d]">Favorite Scent</p>
            <p className="text-xs font-semibold text-[#232a1d] mt-1 truncate">{customer.favoriteScent || '—'}</p>
          </div>
        </div>

        <div className="rounded-xl border border-[#e7e0d4] bg-white p-4 text-xs space-y-1.5">
          <p><span className="text-[#7a7266]">Email:</span> {customer.email || '—'}</p>
          <p><span className="text-[#7a7266]">Phone:</span> {customer.phone || '—'}</p>
          <p><span className="text-[#7a7266]">Address:</span> {customer.address || customer.city || '—'}</p>
          {customer.notes ? <p><span className="text-[#7a7266]">Notes:</span> {customer.notes}</p> : null}
        </div>

        <div>
          <p className={labelCls}>Recent Orders ({customerOrders.length})</p>
          {customerOrders.length === 0 ? (
            <p className="text-xs text-[#7a7266] italic">No orders recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#eee8dc] rounded-xl border border-[#e7e0d4] bg-white">
              {customerOrders.map((o) => (
                <div key={o.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                  <div>
                    <span className="font-semibold text-[#232a1d]">#{o.id}</span>
                    <span className="text-[#7a7266] ml-2">{new Date(o.createdAt).toLocaleDateString('en-IN')}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-[#eef3ea] px-2.5 py-0.5 text-[11px] text-[#3c5a2f]">{o.status}</span>
                    <span className="font-semibold">{formatINR(o.total)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#ddd6c8] bg-white px-4 py-2 text-xs font-medium text-[#4f493f] cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNewOrder(customer.id);
            }}
            className="rounded-xl bg-[#2f3b26] px-4 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
          >
            + Create Order for Customer
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ---------------------------- Discount Modal ---------------------------- */

export function DiscountModal({
  discount,
  onClose,
  onSave,
}: {
  discount: AdminDiscount | null;
  onClose: () => void;
  onSave: (payload: Partial<AdminDiscount>, existingId?: string) => Promise<void>;
}) {
  const [code, setCode] = useState(discount?.code ?? '');
  const [description, setDescription] = useState(discount?.description ?? '');
  const [type, setType] = useState<DiscountType>(discount?.type ?? 'percentage');
  const [value, setValue] = useState(discount?.value !== undefined ? String(discount.value) : '');
  const [minOrder, setMinOrder] = useState(discount?.minOrder !== undefined ? String(discount.minOrder) : '0');
  const [usageLimit, setUsageLimit] = useState(discount?.usageLimit ? String(discount.usageLimit) : '');
  const [expiresAt, setExpiresAt] = useState(discount?.expiresAt ?? '');
  const [active, setActive] = useState(discount?.active ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(
        {
          code: code.toUpperCase(),
          description,
          type,
          value: type === 'free_shipping' ? 0 : Number(value),
          minOrder: Number(minOrder),
          usageLimit: usageLimit ? Number(usageLimit) : null,
          expiresAt,
          active,
        },
        discount?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save discount');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={discount ? `Edit ${discount.code}` : 'Create Discount Code'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={labelCls}>Promo Code *</label>
            <input
              className={inputCls}
              placeholder="e.g. WINTER20"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              required
            />
          </div>
          <div>
            <label className={labelCls}>Discount Type</label>
            <select className={inputCls} value={type} onChange={(e) => setType(e.target.value as DiscountType)}>
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (₹)</option>
              <option value="free_shipping">Free Shipping</option>
            </select>
          </div>
          {type !== 'free_shipping' ? (
            <div>
              <label className={labelCls}>{type === 'percentage' ? 'Percentage Off (%)' : 'Amount Off (₹)'}</label>
              <input
                type="number"
                min={1}
                max={type === 'percentage' ? 90 : 50000}
                className={inputCls}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                required
              />
            </div>
          ) : null}
          <div>
            <label className={labelCls}>Minimum Order (₹)</label>
            <input type="number" min={0} className={inputCls} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Usage Limit (blank = unlimited)</label>
            <input
              type="number"
              min={1}
              className={inputCls}
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
            />
          </div>
          <div>
            <label className={labelCls}>Expiry Date</label>
            <input type="date" className={inputCls} value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Description</label>
          <input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-[#3f3930] cursor-pointer">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="accent-[#3d5230]" />
          Code is active and redeemable
        </label>
        {error ? <p className="text-xs text-[#b53726]">{error}</p> : null}
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#ddd6c8] bg-white px-4 py-2 text-xs font-medium text-[#4f493f] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#2f3b26] px-5 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
          >
            {saving ? 'Saving…' : discount ? 'Save Offer' : 'Create Offer'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

/* ---------------------------- Campaign Modal ---------------------------- */

export function CampaignModal({
  campaign,
  discounts,
  onClose,
  onSave,
}: {
  campaign: AdminCampaign | null;
  discounts: AdminDiscount[];
  onClose: () => void;
  onSave: (payload: Partial<AdminCampaign>, existingId?: string) => Promise<void>;
}) {
  const [title, setTitle] = useState(campaign?.title ?? '');
  const [channel, setChannel] = useState<CampaignChannel>(campaign?.channel ?? 'Email');
  const [audience, setAudience] = useState(campaign?.audience ?? 'All Customers');
  const [discountCode, setDiscountCode] = useState(campaign?.discountCode ?? '');
  const [status, setStatus] = useState<CampaignStatus>(campaign?.status ?? 'Active');
  const [scheduledDate, setScheduledDate] = useState(campaign?.scheduledDate ?? new Date().toISOString().slice(0, 10));
  const [message, setMessage] = useState(campaign?.message ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(
        {
          title,
          channel,
          audience,
          discountCode: discountCode || null,
          status,
          scheduledDate,
          message,
        },
        campaign?.id,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save campaign');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={campaign ? `Edit "${campaign.title}"` : 'Create Marketing Campaign'}
      subtitle="Promote special offers, seasonal soap launches, and gift sets."
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className={labelCls}>Campaign Title *</label>
          <input
            className={inputCls}
            placeholder="e.g. Festive Kesar & Neem Gift Launch"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className={labelCls}>Channel</label>
            <select className={inputCls} value={channel} onChange={(e) => setChannel(e.target.value as CampaignChannel)}>
              <option value="Email">Email</option>
              <option value="Instagram">Instagram</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Store Banner">Store Banner</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Target Audience</label>
            <select className={inputCls} value={audience} onChange={(e) => setAudience(e.target.value)}>
              <option value="All Customers">All Customers</option>
              <option value="VIP Buyers">VIP Buyers</option>
              <option value="Repeat Buyers">Repeat Buyers</option>
              <option value="First-time Visitors">First-time Visitors</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Linked Discount Code</label>
            <select className={inputCls} value={discountCode} onChange={(e) => setDiscountCode(e.target.value)}>
              <option value="">None</option>
              {discounts.map((d) => (
                <option key={d.id} value={d.code}>
                  {d.code} ({d.type === 'percentage' ? `${d.value}% off` : d.type === 'fixed' ? `₹${d.value} off` : 'Free ship'})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Status</label>
            <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as CampaignStatus)}>
              <option value="Active">Active (Launch Now)</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Draft">Save as Draft</option>
              <option value="Completed">Completed</option>
            </select>
          </div>
        </div>
        <div>
          <label className={labelCls}>Launch / Schedule Date</label>
          <input type="date" className={inputCls} value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Campaign Copy</label>
          <textarea
            rows={3}
            className={inputCls}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Share the botanical story & offer details…"
          />
        </div>
        {error ? <p className="text-xs text-[#b53726]">{error}</p> : null}
        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#ddd6c8] bg-white px-4 py-2 text-xs font-medium text-[#4f493f] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#2f3b26] px-5 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
          >
            {saving ? 'Saving…' : campaign ? 'Update Campaign' : 'Launch Campaign'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}
