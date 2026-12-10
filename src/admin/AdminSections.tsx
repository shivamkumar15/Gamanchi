import { type FormEvent, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Mail,
  MessageSquare,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sliders,
  Sparkles,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AdminCampaign,
  AdminCustomer,
  AdminDiscount,
  AdminOrder,
  AdminProduct,
  AdminStoreState,
  OrderStatus,
  StoreSettings,
  SupportTicket,
  TimeframeKey,
} from '../lib/admin-types';
import type { LabelId, SoapId } from '../lib/emberleaf-data';
import {
  DEFAULT_CONTENT,
  type EditableContent,
  IMAGE_KEYS,
  type ImageKey,
} from '../lib/editable-content';
import { SalesOverviewChart } from './AdminCharts';
import { buildSalesSeriesFromOrders, downloadCsv, formatINR } from './admin-api';

const cardCls =
  'rounded-2xl bg-[#fcfaf6] border border-[#e7e1d5] shadow-[0_2px_10px_rgba(34,27,20,0.03)]';

const STATUS_BADGE: Record<OrderStatus, { bg: string; dot: string; text: string }> = {
  Delivered: { bg: 'bg-[#e6f3e4]', dot: 'bg-[#4f8743]', text: 'text-[#315b29]' },
  Processing: { bg: 'bg-[#faefd7]', dot: 'bg-[#d99b38]', text: 'text-[#8c5d14]' },
  Shipped: { bg: 'bg-[#e5eef9]', dot: 'bg-[#4f81c7]', text: 'text-[#2b528c]' },
  Cancelled: { bg: 'bg-[#fae6e4]', dot: 'bg-[#c95346]', text: 'text-[#8f2d23]' },
};

export function OrderStatusPill({ status }: { status: OrderStatus }) {
  const s = STATUS_BADGE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${s.bg} ${s.text}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {status}
    </span>
  );
}

/* ============================= 1. PRODUCTS ============================= */

export function ProductsView({
  products,
  initialFilter = 'all',
  onAdd,
  onEdit,
  onDelete,
  onQuickStock,
}: {
  products: AdminProduct[];
  initialFilter?: 'all' | 'low-stock';
  onAdd: () => void;
  onEdit: (p: AdminProduct) => void;
  onDelete: (id: string) => Promise<void>;
  onQuickStock: (p: AdminProduct, delta: number) => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [stockFilter, setStockFilter] = useState<'all' | 'low-stock' | 'draft'>(initialFilter);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const filtered = products.filter((p) => {
    const matchesQuery =
      !query.trim() ||
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.sku.toLowerCase().includes(query.toLowerCase()) ||
      p.scentNotes.toLowerCase().includes(query.toLowerCase());
    const matchesCat = category === 'All' || p.category === category;
    const matchesStock =
      stockFilter === 'all' ||
      (stockFilter === 'low-stock' && p.stock <= p.lowStockThreshold) ||
      (stockFilter === 'draft' && p.status === 'Draft');
    return matchesQuery && matchesCat && matchesStock;
  });

  const lowCount = products.filter((p) => p.stock <= p.lowStockThreshold).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
            Products &amp; Inventory
          </h1>
          <p className="text-xs text-[#6f685d] mt-0.5">
            {products.length} botanical SKUs · {lowCount} low-stock alerts
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'soap-atelier-products.csv',
                ['SKU', 'Name', 'Category', 'Price', 'Stock', 'Sold', 'Status'],
                products.map((p) => [p.sku, p.name, p.category, p.price, p.stock, p.sold, p.status]),
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd6c8] bg-white px-3.5 py-2 text-xs font-medium text-[#4a4339] hover:bg-[#f3efe6] cursor-pointer"
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f3b26] px-4 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
          >
            <Plus size={14} /> Add Product
          </button>
        </div>
      </div>

      <div className={`${cardCls} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#857d70]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search bars, SKU, scents…"
              className="rounded-xl border border-[#e0d9cc] bg-white pl-8 pr-3 py-1.5 text-xs text-[#221b14] focus:border-[#4b5f3d] focus:outline-none w-56"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-[#e0d9cc] bg-white px-3 py-1.5 text-xs text-[#3b352c] focus:outline-none"
          >
            <option value="All">All Categories</option>
            <option value="Signature Bars">Signature Bars</option>
            <option value="Botanical Scrubs">Botanical Scrubs</option>
            <option value="Gift Sets">Gift Sets</option>
            <option value="Limited Batch">Limited Batch</option>
          </select>
          <div className="flex rounded-xl border border-[#e0d9cc] bg-[#f5f1e9] p-0.5 text-xs">
            {(
              [
                ['all', 'All'],
                ['low-stock', `Low Stock (${lowCount})`],
                ['draft', 'Drafts'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStockFilter(k)}
                className={`rounded-lg px-2.5 py-1 text-xs cursor-pointer transition ${
                  stockFilter === k ? 'bg-white text-[#232a1d] font-medium shadow-xs' : 'text-[#6f685d]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
        <div className="flex rounded-xl border border-[#e0d9cc] bg-[#f5f1e9] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`rounded-lg px-2.5 py-1 cursor-pointer ${viewMode === 'grid' ? 'bg-white font-medium text-[#232a1d]' : 'text-[#6f685d]'}`}
          >
            Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`rounded-lg px-2.5 py-1 cursor-pointer ${viewMode === 'table' ? 'bg-white font-medium text-[#232a1d]' : 'text-[#6f685d]'}`}
          >
            Table
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className={`${cardCls} p-12 text-center text-sm text-[#6f685d]`}>
          No products match your filter. Try clearing the search or add a new soap bar.
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const isLow = p.stock <= p.lowStockThreshold;
            return (
              <div key={p.id} className={`${cardCls} p-4 flex flex-col justify-between gap-3`}>
                <div className="flex gap-3.5">
                  <img
                    src={p.image}
                    alt={p.name}
                    className="h-20 w-20 rounded-xl object-cover border border-[#e3ddd2] shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[10.5px] font-medium uppercase tracking-wider text-[#788069]">{p.category}</p>
                        <h3 className="text-base font-semibold text-[#232a1d] truncate" style={{ fontFamily: 'var(--serif)' }}>
                          {p.name}
                        </h3>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium ${
                          p.status === 'Active' ? 'bg-[#e6f3e4] text-[#315b29]' : 'bg-[#eeeae2] text-[#6b6459]'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#6f685d] truncate mt-0.5">{p.subtitle}</p>
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-sm font-bold text-[#232a1d]">{formatINR(p.price)}</span>
                      {p.compareAtPrice ? (
                        <s className="text-xs text-[#9c9487]">{formatINR(p.compareAtPrice)}</s>
                      ) : null}
                      <span className="text-[11px] text-[#7a7266] ml-auto">{p.sold.toLocaleString('en-IN')} sold</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#efe9de] pt-3 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`font-medium ${isLow ? 'text-[#b53726]' : 'text-[#4e6440]'}`}>
                      {isLow ? `Low: ${p.stock} left` : `${p.stock} in stock`}
                    </span>
                    <div className="inline-flex items-center rounded-lg border border-[#e0d9cc] bg-white">
                      <button
                        type="button"
                        onClick={() => void onQuickStock(p, -1)}
                        className="p-1 text-[#5e574c] hover:bg-[#f3efe6] cursor-pointer"
                        aria-label={`Decrease stock for ${p.name}`}
                      >
                        <Minus size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => void onQuickStock(p, 5)}
                        className="px-1.5 py-0.5 text-[10.5px] font-medium text-[#3d5230] hover:bg-[#eef3ea] cursor-pointer"
                        title="Add 5 units"
                      >
                        +5
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEdit(p)}
                      className="rounded-lg p-1.5 text-[#5e574c] hover:bg-[#efeae0] hover:text-[#232a1d] cursor-pointer"
                      aria-label={`Edit ${p.name}`}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDelete(p.id)}
                      className="rounded-lg p-1.5 text-[#8d6b64] hover:bg-[#fae6e4] hover:text-[#b53726] cursor-pointer"
                      aria-label={`Delete ${p.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`${cardCls} overflow-x-auto`}>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#ebe5da] bg-[#f7f3eb] text-[11px] uppercase tracking-wider text-[#6f685d]">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Sold</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#efe9de]">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-[#f9f6f0]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <img src={p.image} alt="" className="h-9 w-9 rounded-lg object-cover border border-[#e3ddd2]" />
                      <div>
                        <p className="font-semibold text-[#232a1d]">{p.name}</p>
                        <p className="text-[11px] text-[#7a7266]">{p.pack}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#5e574c]">{p.sku}</td>
                  <td className="px-4 py-3 text-[#5e574c]">{p.category}</td>
                  <td className="px-4 py-3 font-semibold text-[#232a1d]">{formatINR(p.price)}</td>
                  <td className="px-4 py-3">
                    <span className={p.stock <= p.lowStockThreshold ? 'font-semibold text-[#b53726]' : 'text-[#315b29]'}>
                      {p.stock}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#5e574c]">{p.sold.toLocaleString('en-IN')}</td>
                  <td className="px-4 py-3">{p.status}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => onEdit(p)}
                      className="rounded-lg px-2.5 py-1 text-xs font-medium text-[#3d5230] hover:bg-[#eef3ea] cursor-pointer"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ============================== 2. ORDERS ============================== */

export function OrdersView({
  orders,
  onCreateOrder,
  onSelectOrder,
  onUpdateStatus,
}: {
  orders: AdminOrder[];
  onCreateOrder: () => void;
  onSelectOrder: (o: AdminOrder) => void;
  onUpdateStatus: (orderId: string, status: OrderStatus) => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [query, setQuery] = useState('');

  const filtered = orders.filter((o) => {
    const matchesStatus = statusFilter === 'All' || o.status === statusFilter;
    const q = query.trim().toLowerCase();
    const matchesQ =
      !q ||
      o.id.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.shippingCity.toLowerCase().includes(q);
    return matchesStatus && matchesQ;
  });

  const counts = {
    All: orders.length,
    Processing: orders.filter((o) => o.status === 'Processing').length,
    Shipped: orders.filter((o) => o.status === 'Shipped').length,
    Delivered: orders.filter((o) => o.status === 'Delivered').length,
    Cancelled: orders.filter((o) => o.status === 'Cancelled').length,
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
            Orders &amp; Fulfillment
          </h1>
          <p className="text-xs text-[#6f685d] mt-0.5">
            {counts.Processing} awaiting dispatch · {counts.Shipped} in transit · {counts.Delivered} delivered
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'soap-atelier-orders.csv',
                ['Order ID', 'Customer', 'City', 'Items', 'Payment', 'Total', 'Status', 'Date'],
                orders.map((o) => [
                  o.id,
                  o.customerName,
                  o.shippingCity,
                  o.items.map((i) => `${i.name} x${i.qty}`).join('; '),
                  o.paymentMethod,
                  o.total,
                  o.status,
                  o.createdAt,
                ]),
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd6c8] bg-white px-3.5 py-2 text-xs font-medium text-[#4a4339] hover:bg-[#f3efe6] cursor-pointer"
          >
            <Download size={14} /> Export CSV
          </button>
          <button
            type="button"
            onClick={onCreateOrder}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f3b26] px-4 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
          >
            <Plus size={14} /> Create Order
          </button>
        </div>
      </div>

      <div className={`${cardCls} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex flex-wrap gap-1.5">
          {(['All', 'Processing', 'Shipped', 'Delivered', 'Cancelled'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                statusFilter === tab
                  ? 'bg-[#2f3b26] text-white'
                  : 'bg-[#f4f0e8] text-[#5e574c] hover:bg-[#eae3d7]'
              }`}
            >
              {tab} ({counts[tab]})
            </button>
          ))}
        </div>
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#857d70]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search #SOA ID, customer, city…"
            className="rounded-xl border border-[#e0d9cc] bg-white pl-8 pr-3 py-1.5 text-xs text-[#221b14] focus:border-[#4b5f3d] focus:outline-none w-60"
          />
        </div>
      </div>

      <div className={`${cardCls} overflow-x-auto`}>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#ebe5da] bg-[#f7f3eb] text-[11px] uppercase tracking-wider text-[#6f685d]">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Items</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3 text-right">Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#efe9de]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-xs text-[#6f685d]">
                  No orders yet.
                </td>
              </tr>
            ) : null}
            {filtered.map((o) => (
              <tr key={o.id} className="hover:bg-[#f9f6f0]">
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onSelectOrder(o)}
                    className="font-semibold text-[#2f3b26] hover:underline cursor-pointer"
                  >
                    #{o.id}
                  </button>
                  <p className="text-[10.5px] text-[#857d70]">
                    {new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-[#232a1d]">{o.customerName}</p>
                  <p className="text-[10.5px] text-[#7a7266]">{o.shippingCity}</p>
                </td>
                <td className="px-4 py-3 text-[#4f493f]">
                  {o.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}
                </td>
                <td className="px-4 py-3 text-[#5e574c]">
                  <span>{o.paymentMethod}</span>
                  {o.shipment?.awb ? (
                    <p className="text-[10.5px] text-[#3c6831]">AWB: {o.shipment.awb}</p>
                  ) : o.shipment ? (
                    <p className="text-[10.5px] text-[#3c6831]">Shiprocket #{o.shipment.shipmentId}</p>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <OrderStatusPill status={o.status} />
                </td>
                <td className="px-4 py-3 text-right font-semibold text-[#232a1d]">{formatINR(o.total)}</td>
                <td className="px-4 py-3 text-right">
                  <select
                    aria-label={`Update status for ${o.id}`}
                    value={o.status}
                    onChange={(e) => void onUpdateStatus(o.id, e.target.value as OrderStatus)}
                    className="rounded-lg border border-[#ddd6c8] bg-white px-2 py-1 text-[11px] text-[#232a1d] cursor-pointer"
                  >
                    <option value="Processing">Processing</option>
                    <option value="Shipped">Shipped</option>
                    <option value="Delivered">Delivered</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ============================ 3. CUSTOMERS ============================= */

export function CustomersView({
  customers,
  onAdd,
  onEdit,
  onView,
  onDelete,
}: {
  customers: AdminCustomer[];
  onAdd: () => void;
  onEdit: (c: AdminCustomer) => void;
  onView: (c: AdminCustomer) => void;
  onDelete: (id: string) => Promise<void>;
}) {
  const [segment, setSegment] = useState<'All' | 'VIP' | 'Repeat' | 'New'>('All');
  const [query, setQuery] = useState('');

  const filtered = customers.filter((c) => {
    const matchSeg = segment === 'All' || c.segment === segment;
    const q = query.trim().toLowerCase();
    const matchQ =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q);
    return matchSeg && matchQ;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
            Customer Directory
          </h1>
          <p className="text-xs text-[#6f685d] mt-0.5">
            {customers.length} profiles · {customers.filter((c) => c.segment === 'VIP').length} VIP patrons
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f3b26] px-4 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
        >
          <Plus size={14} /> Add Customer
        </button>
      </div>

      <div className={`${cardCls} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex gap-1.5">
          {(['All', 'VIP', 'Repeat', 'New'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSegment(s)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer ${
                segment === s ? 'bg-[#2f3b26] text-white' : 'bg-[#f4f0e8] text-[#5e574c] hover:bg-[#eae3d7]'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#857d70]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email, city…"
            className="rounded-xl border border-[#e0d9cc] bg-white pl-8 pr-3 py-1.5 text-xs focus:outline-none w-56"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className={`${cardCls} p-12 text-center text-sm text-[#6f685d]`}>
          No customers match your filter yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <div key={c.id} className={`${cardCls} p-4 flex flex-col justify-between gap-3`}>
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onView(c)}
                  className="flex items-center gap-3 text-left cursor-pointer group"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e6ede0] text-sm font-semibold text-[#3c542d] shrink-0">
                    {c.name
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#232a1d] group-hover:underline">{c.name}</h3>
                    <p className="text-[11px] text-[#7a7266]">
                      {[c.city, c.email].filter(Boolean).join(' · ') || '—'}
                    </p>
                  </div>
                </button>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${
                    c.segment === 'VIP'
                      ? 'bg-[#f4ead6] text-[#835a1d]'
                      : c.segment === 'Repeat'
                        ? 'bg-[#e6f3e4] text-[#315b29]'
                        : 'bg-[#ebe6dd] text-[#5e574c]'
                  }`}
                >
                  {c.segment}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#f6f2ea] px-3 py-2 text-xs">
                <div>
                  <p className="text-[10px] text-[#7a7266]">Orders</p>
                  <p className="font-semibold text-[#232a1d]">{c.ordersCount}</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#7a7266]">Lifetime</p>
                  <p className="font-semibold text-[#232a1d]">{formatINR(c.totalSpent)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-[#7a7266]">Scent</p>
                  <p className="font-medium text-[#3b4731] truncate">{c.favoriteScent || '—'}</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <button
                  type="button"
                  onClick={() => onView(c)}
                  className="font-medium text-[#3d5230] hover:underline cursor-pointer"
                >
                  View Orders →
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEdit(c)}
                    className="rounded-lg p-1.5 text-[#5e574c] hover:bg-[#efeae0] cursor-pointer"
                    aria-label={`Edit ${c.name}`}
                  >
                    <Edit3 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDelete(c.id)}
                    className="rounded-lg p-1.5 text-[#8d6b64] hover:bg-[#fae6e4] hover:text-[#b53726] cursor-pointer"
                    aria-label={`Delete ${c.name}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================ 4. DISCOUNTS ============================= */

export function DiscountsView({
  discounts,
  onAdd,
  onEdit,
  onToggle,
  onDelete,
}: {
  discounts: AdminDiscount[];
  onAdd: () => void;
  onEdit: (d: AdminDiscount) => void;
  onToggle: (d: AdminDiscount) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyCode = (d: AdminDiscount) => {
    void navigator.clipboard?.writeText(d.code);
    setCopiedId(d.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
            Discounts &amp; Offers
          </h1>
          <p className="text-xs text-[#6f685d] mt-0.5">
            {discounts.filter((d) => d.active).length} active promo codes across your storefront
          </p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f3b26] px-4 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
        >
          <Plus size={14} /> Create Discount
        </button>
      </div>

      {discounts.length === 0 ? (
        <div className={`${cardCls} p-12 text-center text-sm text-[#6f685d]`}>
          No discount codes yet. Create one to offer promotions on your storefront.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {discounts.map((d) => {
            const pct = d.usageLimit
              ? Math.min(100, Math.round((d.usageCount / d.usageLimit) * 100))
              : d.usageCount > 0
                ? 100
                : 0;
            return (
              <div key={d.id} className={`${cardCls} p-5 space-y-3`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#eef3ea] border border-[#d6e2cd] px-2.5 py-1 text-xs font-bold tracking-wider text-[#2f4524]">
                        <Tag size={12} /> {d.code}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyCode(d)}
                        className="text-[11px] text-[#6f685d] hover:text-[#232a1d] inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedId === d.id ? <Check size={12} className="text-[#3c6831]" /> : <Copy size={12} />}
                        {copiedId === d.id ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <p className="text-sm font-medium text-[#232a1d] mt-2">{d.description}</p>
                    <p className="text-xs text-[#7a7266] mt-0.5">
                      {d.type === 'percentage'
                        ? `${d.value}% off`
                        : d.type === 'fixed'
                          ? `Flat ${formatINR(d.value)} off`
                          : 'Free express shipping'}{' '}
                      · Min order {formatINR(d.minOrder)}
                      {d.expiresAt ? ` · Expires ${d.expiresAt}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onToggle(d)}
                    className={`rounded-full px-3 py-1 text-[11px] font-medium cursor-pointer transition ${
                      d.active ? 'bg-[#e6f3e4] text-[#315b29]' : 'bg-[#eeeae2] text-[#6b6459]'
                    }`}
                  >
                    {d.active ? 'Active' : 'Paused'}
                  </button>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-[#6f685d] mb-1">
                    <span>Redemptions</span>
                    <span>
                      {d.usageCount} {d.usageLimit ? `/ ${d.usageLimit}` : 'uses'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#ebe5da] overflow-hidden">
                    <div className="h-full rounded-full bg-[#6e8f59]" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-1 border-t border-[#efe9de]">
                  <button
                    type="button"
                    onClick={() => onEdit(d)}
                    className="text-xs font-medium text-[#3d5230] hover:underline px-2 py-1 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDelete(d.id)}
                    className="text-xs font-medium text-[#a33b2c] hover:underline px-2 py-1 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================ 5. MARKETING ============================= */

export function MarketingView({
  campaigns,
  onCreate,
  onEdit,
  onToggleStatus,
  onDelete,
}: {
  campaigns: AdminCampaign[];
  onCreate: () => void;
  onEdit: (c: AdminCampaign) => void;
  onToggleStatus: (c: AdminCampaign) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const totalAttributed = campaigns.reduce((s, c) => s + c.revenueAttributed, 0);
  const totalReach = campaigns.reduce((s, c) => s + c.reach, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
            Marketing &amp; Campaigns
          </h1>
          <p className="text-xs text-[#6f685d] mt-0.5">
            Total Reach: {totalReach.toLocaleString('en-IN')} · Attributed Revenue: {formatINR(totalAttributed)}
          </p>
        </div>
        <button
          type="button"
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f3b26] px-4 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
        >
          <Sparkles size={14} /> Create Campaign
        </button>
      </div>

      {campaigns.length === 0 ? (
        <div className={`${cardCls} p-12 text-center text-sm text-[#6f685d]`}>
          No marketing campaigns yet. Create one to launch a seasonal or festive offer.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {campaigns.map((c) => (
            <div key={c.id} className={`${cardCls} p-5 flex flex-col justify-between gap-4`}>
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-medium text-[#6f685d]">
                      <span className="rounded-md bg-[#f2ede3] px-2 py-0.5 text-[#3f4936]">{c.channel}</span>
                      <span>· {c.audience}</span>
                      {c.discountCode ? (
                        <span className="rounded-md bg-[#eef3ea] px-2 py-0.5 text-[#355529]">Code: {c.discountCode}</span>
                      ) : null}
                    </div>
                    <h3 className="text-lg font-semibold text-[#232a1d] mt-2" style={{ fontFamily: 'var(--serif)' }}>
                      {c.title}
                    </h3>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      c.status === 'Active'
                        ? 'bg-[#e6f3e4] text-[#315b29]'
                        : c.status === 'Scheduled'
                          ? 'bg-[#faefd7] text-[#8c5d14]'
                          : 'bg-[#eeeae2] text-[#6b6459]'
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                <p className="text-xs text-[#5e574c] mt-2 leading-relaxed">{c.message}</p>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#f6f2ea] px-3.5 py-2.5 text-xs">
                  <div>
                    <p className="text-[10px] text-[#7a7266]">Reach</p>
                    <p className="font-semibold text-[#232a1d]">{c.reach.toLocaleString('en-IN')}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#7a7266]">Clicks</p>
                    <p className="font-semibold text-[#232a1d]">{c.clicks.toLocaleString('en-IN')}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#7a7266]">Revenue</p>
                    <p className="font-semibold text-[#315b29]">{formatINR(c.revenueAttributed)}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-[#efe9de]">
                  <span className="text-[#7a7266]">Date: {c.scheduledDate}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void onToggleStatus(c)}
                      className="rounded-lg border border-[#ddd6c8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#2f3b26] hover:bg-[#f2ede3] cursor-pointer"
                    >
                      {c.status === 'Active' ? 'Pause' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(c)}
                      className="rounded-lg px-2 py-1 text-[11px] font-medium text-[#3d5230] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDelete(c.id)}
                      className="rounded-lg p-1 text-[#8d6b64] hover:text-[#b53726] cursor-pointer"
                      aria-label={`Delete ${c.title}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ============================ 6. ANALYTICS ============================= */

export function AnalyticsView({
  state,
  timeframe,
  onTimeframeChange,
}: {
  state: AdminStoreState;
  timeframe: TimeframeKey;
  onTimeframeChange: (tf: TimeframeKey) => void;
}) {
  const series =
    state.salesSeries[timeframe].length > 0
      ? state.salesSeries[timeframe]
      : buildSalesSeriesFromOrders(state.orders, timeframe);
  const peakPoint =
    series.length > 0
      ? series.reduce((best, p) => (p.revenue > best.revenue ? p : best), series[0])
      : undefined;
  const avgBucketRev = series.length > 0 ? Math.round(series.reduce((s, p) => s + p.revenue, 0) / series.length) : 0;
  const totalStoreOrders = state.orders.length;
  const totalStoreRevenue = state.orders.reduce((s, o) => s + o.total, 0);
  const deliveredOrders = state.orders.filter((o) => o.status === 'Delivered').length;
  const avgOrderVal = totalStoreOrders > 0 ? Math.round(totalStoreRevenue / totalStoreOrders) : 0;

  const categoryTotals = state.products.reduce<Record<string, number>>((acc, p) => {
    acc[p.category] = (acc[p.category] ?? 0) + p.sold * p.price;
    return acc;
  }, {});
  const maxCatRev = Math.max(1, ...Object.values(categoryTotals));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
            Store Analytics
          </h1>
          <p className="text-xs text-[#6f685d] mt-0.5">
            Performance insights across {timeframe} window · Average Order Value {formatINR(avgOrderVal)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-[#e0d9cc] bg-white p-0.5 text-xs">
            {(['7D', '30D', '90D', '1Y'] as const).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => onTimeframeChange(tf)}
                className={`rounded-lg px-3 py-1 font-medium cursor-pointer ${
                  timeframe === tf ? 'bg-[#eef3ea] text-[#2f4524]' : 'text-[#6f685d]'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `analytics-${timeframe}.csv`,
                ['Period', 'Revenue (INR)', 'Orders'],
                series.map((s) => [s.label, s.revenue, s.orders]),
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd6c8] bg-white px-3.5 py-2 text-xs font-medium text-[#4a4339] hover:bg-[#f3efe6] cursor-pointer"
          >
            <Download size={14} /> Export Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`${cardCls} p-4`}>
          <p className="text-xs text-[#6f685d]">
            Peak {timeframe} Revenue{peakPoint ? ` (${peakPoint.label})` : ''}
          </p>
          <p className="text-2xl font-bold text-[#232a1d] mt-1">{formatINR(peakPoint?.revenue ?? 0)}</p>
          <p className="text-[11px] text-[#3c6831] mt-1">Avg interval: {formatINR(avgBucketRev)}</p>
        </div>
        <div className={`${cardCls} p-4`}>
          <p className="text-xs text-[#6f685d]">Total Store Orders</p>
          <p className="text-2xl font-bold text-[#232a1d] mt-1">{totalStoreOrders.toLocaleString('en-IN')}</p>
          <p className="text-[11px] text-[#3c6831] mt-1">{deliveredOrders} delivered</p>
        </div>
        <div className={`${cardCls} p-4`}>
          <p className="text-xs text-[#6f685d]">Average Order Value</p>
          <p className="text-2xl font-bold text-[#232a1d] mt-1">{formatINR(avgOrderVal)}</p>
          <p className="text-[11px] text-[#3c6831] mt-1">Across {totalStoreOrders} orders</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className={`${cardCls} p-5 lg:col-span-8`}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
              Revenue Trajectory ({timeframe})
            </h2>
            <span className="text-xs text-[#6f685d]">Hover or click points to inspect</span>
          </div>
          <SalesOverviewChart series={series} height={240} />
        </div>

        <div className={`${cardCls} p-5 lg:col-span-4 space-y-4`}>
          <h2 className="text-base font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
            Revenue by Collection
          </h2>
          <div className="space-y-3">
            {Object.keys(categoryTotals).length === 0 ? (
              <p className="text-xs text-[#6f685d]">No products in catalog yet.</p>
            ) : (
              Object.entries(categoryTotals).map(([cat, rev]) => (
                <div key={cat}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-[#232a1d]">{cat}</span>
                    <span className="text-[#5e574c]">{formatINR(rev)}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#ebe5da] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#5e804b]"
                      style={{ width: `${Math.round((rev / maxCatRev) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================= 7. SETTINGS ============================= */

const IMAGE_LABELS: Record<ImageKey, string> = {
  logo: 'Site logo',
  soap_l: 'Left soap bar',
  soap_r: 'Right soap bar',
  i_haldi: 'Haldi',
  i_tulsi: 'Tulsi',
  i_kesar: 'Kesar',
  i_sandal: 'Red sandalwood',
  i_neem: 'Neem',
};

export function SettingsView({
  content,
  settings,
  onSaveContent,
  onUploadSiteMedia,
  onSaveSettings,
  onResetDemo,
}: {
  content: EditableContent;
  settings: StoreSettings;
  onSaveContent: (next: EditableContent) => Promise<void>;
  onUploadSiteMedia: (key: ImageKey, file: File) => Promise<string>;
  onSaveSettings: (next: Partial<StoreSettings>) => Promise<void>;
  onResetDemo: () => Promise<void>;
}) {
  const [tab, setTab] = useState<'content' | 'media' | 'preferences'>('content');
  const [draft, setDraft] = useState<EditableContent>(content);
  const [prefDraft, setPrefDraft] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);

  const setBrand = (key: keyof EditableContent['brand'], val: string) =>
    setDraft((d) => ({ ...d, brand: { ...d.brand, [key]: val } }));
  const setSoap = (id: SoapId, key: keyof EditableContent['soaps'][SoapId], val: string) =>
    setDraft((d) => ({
      ...d,
      soaps: {
        ...d.soaps,
        [id]: { ...d.soaps[id], [key]: key === 'price' || key === 'regularPrice' ? Number(val) : val },
      },
    }));
  const setLabel = (key: LabelId, val: string) =>
    setDraft((d) => ({ ...d, ingredientLabels: { ...d.ingredientLabels, [key]: val } }));

  const handleSaveContent = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveContent(draft);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrefs = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings(prefDraft);
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-[#ddd6c8] bg-white px-3.5 py-2 text-sm text-[#221b14] focus:border-[#4b5f3d] focus:outline-none';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
            Settings &amp; Storefront CMS
          </h1>
          <p className="text-xs text-[#6f685d] mt-0.5">
            Edit live storefront copy, botanical images, and atelier preferences.
          </p>
        </div>
        <a
          href="#/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#ddd6c8] bg-white px-3.5 py-2 text-xs font-medium text-[#2f3b26] hover:bg-[#f3efe6]"
        >
          View Live Storefront <ExternalLink size={13} />
        </a>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            ['content', 'Storefront Content', Layers],
            ['media', 'Media & Botanicals', ImageIcon],
            ['preferences', 'Atelier Preferences', Sliders],
          ] as const
        ).map(([id, lbl, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium cursor-pointer transition ${
              tab === id ? 'bg-[#2f3b26] text-white' : 'bg-[#fcfaf6] border border-[#e3ddd2] text-[#4f493f]'
            }`}
          >
            <Icon size={14} /> {lbl}
          </button>
        ))}
      </div>

      {tab === 'content' ? (
        <form onSubmit={handleSaveContent} className="space-y-5">
          <div className={`${cardCls} p-5 space-y-4`}>
            <h2 className="text-base font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
              Brand &amp; Contact Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#5e574c] mb-1">Tagline</label>
                <input className={inputCls} value={draft.brand.tagline} onChange={(e) => setBrand('tagline', e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5e574c] mb-1">Primary Email</label>
                <input className={inputCls} value={draft.brand.email} onChange={(e) => setBrand('email', e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5e574c] mb-1">Support Email</label>
                <input className={inputCls} value={draft.brand.supportEmail} onChange={(e) => setBrand('supportEmail', e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5e574c] mb-1">Instagram URL</label>
                <input className={inputCls} value={draft.brand.instagramUrl} onChange={(e) => setBrand('instagramUrl', e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5e574c] mb-1">YouTube URL</label>
                <input className={inputCls} value={draft.brand.youtubeUrl} onChange={(e) => setBrand('youtubeUrl', e.target.value)} />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5e574c] mb-1">Brand Story</label>
              <textarea rows={3} className={inputCls} value={draft.brand.story} onChange={(e) => setBrand('story', e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['soap_l', 'soap_r'] as const).map((id) => (
              <div key={id} className={`${cardCls} p-5 space-y-3`}>
                <h3 className="text-base font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
                  {id === 'soap_l' ? 'Signature Left Bar' : 'Signature Right Bar'}
                </h3>
                <div>
                  <label className="block text-xs font-medium text-[#5e574c] mb-1">Title</label>
                  <input className={inputCls} value={draft.soaps[id].title} onChange={(e) => setSoap(id, 'title', e.target.value)} />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-[#5e574c] mb-1">Pack</label>
                    <input className={inputCls} value={draft.soaps[id].pack} onChange={(e) => setSoap(id, 'pack', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5e574c] mb-1">Price (₹)</label>
                    <input type="number" className={inputCls} value={draft.soaps[id].price} onChange={(e) => setSoap(id, 'price', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5e574c] mb-1">Regular (₹)</label>
                    <input type="number" className={inputCls} value={draft.soaps[id].regularPrice} onChange={(e) => setSoap(id, 'regularPrice', e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#5e574c] mb-1">Image Alt Text</label>
                  <input className={inputCls} value={draft.soaps[id].alt} onChange={(e) => setSoap(id, 'alt', e.target.value)} />
                </div>
              </div>
            ))}
          </div>

          <div className={`${cardCls} p-5 space-y-3`}>
            <h3 className="text-base font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
              Botanical Ingredient Labels
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {(Object.keys(draft.ingredientLabels) as LabelId[]).map((key) => (
                <div key={key}>
                  <label className="block text-[11px] font-medium text-[#5e574c] mb-1">
                    {key.replace('t_', '').toUpperCase()}
                  </label>
                  <input
                    className={inputCls}
                    value={draft.ingredientLabels[key]}
                    onChange={(e) => setLabel(key, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#2f3b26] px-6 py-2.5 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
            >
              {saving ? 'Publishing…' : 'Publish Storefront Changes'}
            </button>
          </div>
        </form>
      ) : tab === 'media' ? (
        <div className={`${cardCls} p-5 space-y-4`}>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
              Storefront Images &amp; Cutouts
            </h2>
            <button
              type="button"
              onClick={() => void onSaveContent(draft)}
              className="rounded-xl bg-[#2f3b26] px-4 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
            >
              Save Image Changes
            </button>
          </div>
          <div className="divide-y divide-[#efe9de]">
            {IMAGE_KEYS.map((key) => (
              <div key={key} className="flex flex-wrap items-center gap-4 py-3">
                <img
                  src={draft.images[key]}
                  alt={IMAGE_LABELS[key]}
                  className="h-12 w-12 rounded-xl object-contain bg-[#f4efe6] border border-[#e3ddd2] p-1"
                />
                <div className="flex-1 min-w-[140px]">
                  <p className="text-sm font-medium text-[#232a1d]">{IMAGE_LABELS[key]}</p>
                  <p className="text-[11px] text-[#7a7266] truncate max-w-xs">{draft.images[key]}</p>
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                  className="text-xs text-[#5e574c]"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const url = await onUploadSiteMedia(key, file);
                    setDraft((d) => ({ ...d, images: { ...d.images, [key]: url } }));
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      images: { ...d.images, [key]: DEFAULT_CONTENT.images[key] },
                    }))
                  }
                  className="rounded-xl border border-[#ddd6c8] bg-white px-3 py-1.5 text-xs text-[#4f493f] hover:bg-[#f3efe6] cursor-pointer"
                >
                  Reset
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSavePrefs} className={`${cardCls} p-5 space-y-5`}>
          <h2 className="text-base font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
            Atelier Operations &amp; Alerts
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#5e574c] mb-1">Store Brand Title</label>
              <input
                className={inputCls}
                value={prefDraft.atelierName}
                onChange={(e) => setPrefDraft((p) => ({ ...p, atelierName: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5e574c] mb-1">Atelier Subtitle</label>
              <input
                className={inputCls}
                value={prefDraft.atelierSubtitle}
                onChange={(e) => setPrefDraft((p) => ({ ...p, atelierSubtitle: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5e574c] mb-1">Default Low-Stock Alert Threshold</label>
              <input
                type="number"
                className={inputCls}
                value={prefDraft.lowStockDefault}
                onChange={(e) => setPrefDraft((p) => ({ ...p, lowStockDefault: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5e574c] mb-1">Free Shipping Threshold (₹)</label>
              <input
                type="number"
                className={inputCls}
                value={prefDraft.freeShippingAbove}
                onChange={(e) => setPrefDraft((p) => ({ ...p, freeShippingAbove: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5e574c] mb-1">GST Tax Rate (%)</label>
              <input
                type="number"
                className={inputCls}
                value={prefDraft.gstPercent}
                onChange={(e) => setPrefDraft((p) => ({ ...p, gstPercent: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-[#3f3930] cursor-pointer">
              <input
                type="checkbox"
                checked={prefDraft.orderAlerts}
                onChange={(e) => setPrefDraft((p) => ({ ...p, orderAlerts: e.target.checked }))}
                className="accent-[#3d5230]"
              />
              Enable New Order Bell Alerts
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-[#3f3930] cursor-pointer">
              <input
                type="checkbox"
                checked={prefDraft.lowStockAlerts}
                onChange={(e) => setPrefDraft((p) => ({ ...p, lowStockAlerts: e.target.checked }))}
                className="accent-[#3d5230]"
              />
              Enable Low-Stock Warnings
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#efe9de]">
            <button
              type="button"
              onClick={() => void onResetDemo()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e3c8c2] bg-white px-3.5 py-2 text-xs font-medium text-[#9e3528] hover:bg-[#fae6e4] cursor-pointer"
            >
              <RefreshCw size={13} /> Clear All Store Records
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#2f3b26] px-5 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
            >
              {saving ? 'Saving…' : 'Save Preferences'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

/* =========================== 8. HELP & SUPPORT =========================== */

export function SupportView({
  tickets,
  supportEmail,
  onReplyTicket,
  onCreateTicket,
}: {
  tickets: SupportTicket[];
  supportEmail?: string;
  onReplyTicket: (id: string, payload: Partial<SupportTicket>) => Promise<void>;
  onCreateTicket: (payload: Partial<SupportTicket>) => Promise<void>;
}) {
  const [filter, setFilter] = useState<'All' | 'Open' | 'Resolved'>('All');
  const [replies, setReplies] = useState<Record<string, string>>({});
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newMsg, setNewMsg] = useState('');

  const filtered = tickets.filter((t) => filter === 'All' || t.status === filter);

  const submitNew = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateTicket({
      customerName: newName,
      customerEmail: newEmail,
      subject: newSubject,
      message: newMsg,
      priority: 'Normal',
    });
    setNewName('');
    setNewEmail('');
    setNewSubject('');
    setNewMsg('');
    setShowNew(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
            Help &amp; Customer Support
          </h1>
          <p className="text-xs text-[#6f685d] mt-0.5">
            {tickets.filter((t) => t.status === 'Open').length} open customer inquiries
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#2f3b26] px-4 py-2 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
        >
          <Plus size={14} /> Log Customer Ticket
        </button>
      </div>

      {showNew ? (
        <form onSubmit={submitNew} className={`${cardCls} p-5 space-y-3`}>
          <h3 className="text-sm font-semibold text-[#232a1d]">New Support Ticket</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              placeholder="Customer name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="rounded-xl border border-[#ddd6c8] bg-white px-3 py-2 text-xs"
            />
            <input
              required
              type="email"
              placeholder="Customer email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="rounded-xl border border-[#ddd6c8] bg-white px-3 py-2 text-xs"
            />
            <input
              required
              placeholder="Subject"
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              className="rounded-xl border border-[#ddd6c8] bg-white px-3 py-2 text-xs"
            />
          </div>
          <textarea
            required
            rows={2}
            placeholder="Message details…"
            value={newMsg}
            onChange={(e) => setNewMsg(e.target.value)}
            className="w-full rounded-xl border border-[#ddd6c8] bg-white px-3 py-2 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="rounded-xl border border-[#ddd6c8] bg-white px-3 py-1.5 text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button type="submit" className="rounded-xl bg-[#2f3b26] px-4 py-1.5 text-xs text-white cursor-pointer">
              Create Ticket
            </button>
          </div>
        </form>
      ) : null}

      <div className="flex gap-1.5">
        {(['All', 'Open', 'Resolved'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer ${
              filter === f ? 'bg-[#2f3b26] text-white' : 'bg-[#fcfaf6] border border-[#e3ddd2] text-[#5e574c]'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-3">
          {filtered.length === 0 ? (
            <div className={`${cardCls} p-12 text-center text-sm text-[#6f685d]`}>
              No support tickets yet.
            </div>
          ) : null}
          {filtered.map((t) => (
            <div key={t.id} className={`${cardCls} p-5 space-y-3`}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[11px]">
                    <span className="font-semibold text-[#5e574c]">{t.id}</span>
                    {t.priority === 'High' ? (
                      <span className="rounded-full bg-[#fae6e4] px-2 py-0.5 text-[#8f2d23] font-medium">High Priority</span>
                    ) : null}
                    <span
                      className={`rounded-full px-2 py-0.5 font-medium ${
                        t.status === 'Open' ? 'bg-[#faefd7] text-[#8c5d14]' : 'bg-[#e6f3e4] text-[#315b29]'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#232a1d] mt-1">{t.subject}</h3>
                  <p className="text-[11px] text-[#7a7266]">
                    From {t.customerName} ({t.customerEmail})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void onReplyTicket(t.id, { status: t.status === 'Open' ? 'Resolved' : 'Open' })
                  }
                  className="inline-flex items-center gap-1 rounded-xl border border-[#ddd6c8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#2f3b26] hover:bg-[#f3efe6] cursor-pointer"
                >
                  <CheckCircle2 size={12} /> {t.status === 'Open' ? 'Mark Resolved' : 'Reopen'}
                </button>
              </div>
              <p className="text-xs text-[#4a4339] bg-[#f7f4ee] rounded-xl p-3">{t.message}</p>

              {t.reply ? (
                <div className="rounded-xl border border-[#d6e2cd] bg-[#eef3ea] px-3 py-2 text-xs text-[#2f4524]">
                  <span className="font-semibold">Atelier Reply:</span> {t.reply}
                </div>
              ) : null}

              <div className="flex gap-2">
                <input
                  value={replies[t.id] ?? ''}
                  onChange={(e) => setReplies((r) => ({ ...r, [t.id]: e.target.value }))}
                  placeholder="Write a reply & resolve…"
                  className="flex-1 rounded-xl border border-[#ddd6c8] bg-white px-3 py-1.5 text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const txt = (replies[t.id] ?? '').trim();
                    if (!txt) return;
                    await onReplyTicket(t.id, { reply: txt, status: 'Resolved' });
                    setReplies((r) => ({ ...r, [t.id]: '' }));
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#2f3b26] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#3f4e33] cursor-pointer"
                >
                  <Send size={12} /> Send
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className={`${cardCls} p-5 h-fit space-y-4`}>
          <h2 className="text-base font-semibold text-[#232a1d]" style={{ fontFamily: 'var(--serif)' }}>
            Atelier Quick Guide
          </h2>
          <div className="space-y-3 text-xs text-[#4f493f]">
            <div className="flex gap-2.5">
              <Package size={15} className="text-[#4a6439] shrink-0 mt-0.5" />
              <p>
                <strong>Inventory Alerts:</strong> Bars with stock at or below threshold appear on the Dashboard for one-click restocking.
              </p>
            </div>
            <div className="flex gap-2.5">
              <Users size={15} className="text-[#4a6439] shrink-0 mt-0.5" />
              <p>
                <strong>Manual Orders:</strong> Creating an order automatically deducts stock and upgrades repeat buyers to VIP.
              </p>
            </div>
            <div className="flex gap-2.5">
              <BarChart3 size={15} className="text-[#4a6439] shrink-0 mt-0.5" />
              <p>
                <strong>Live CMS:</strong> Updating Brand, Soaps, or Media in Settings updates the public Gamanchi&rsquo;s storefront immediately.
              </p>
            </div>
            {supportEmail ? (
              <div className="flex gap-2.5">
                <Mail size={15} className="text-[#4a6439] shrink-0 mt-0.5" />
                <p>
                  <strong>Direct Support:</strong> Need technical help? Reach{' '}
                  <a href={`mailto:${supportEmail}`} className="underline text-[#2f3b26]">
                    {supportEmail}
                  </a>
                </p>
              </div>
            ) : null}
          </div>
          <div className="rounded-xl bg-[#f4efe5] p-3 text-[11px] text-[#5e574c] flex items-start gap-2">
            <AlertTriangle size={14} className="text-[#b6792a] shrink-0 mt-0.5" />
            <span>Press <kbd className="rounded bg-white px-1.5 py-0.5 border border-[#ddd6c8]">Esc</kbd> anytime to close open drawers or modals.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
