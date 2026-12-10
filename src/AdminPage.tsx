import { Suspense, type FormEvent, lazy, useEffect, useMemo, useRef, useState } from 'react';
import './admin/admin.css';
import {
  ArrowRight,
  BarChart2,
  Bell,
  Box,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  Home,
  IndianRupee,
  LogOut,
  Megaphone,
  Menu,
  PackagePlus,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Tag,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type {
  AdminCampaign,
  AdminCustomer,
  AdminDiscount,
  AdminOrder,
  AdminProduct,
  AdminSection,
  AdminStoreState,
  OrderStatus,
  StoreSettings,
  SupportTicket,
  TimeframeKey,
} from './lib/admin-types';
import type { EditableContent, ImageKey } from './lib/editable-content';
import { DEFAULT_CONTENT } from './lib/editable-content';
import { adminApi, buildSalesSeriesFromOrders, formatINR } from './admin/admin-api';
import heroNeemImg from './assets/images/editorial/hero-neem.webp';
import giftBoxImg from './assets/images/editorial/gift-box.webp';

// Dashboard-only views/modals load after sign-in so the login screen stays small.
const BotanicalWelcomeSprig = lazy(() =>
  import('./admin/AdminCharts').then((m) => ({ default: m.BotanicalWelcomeSprig })),
);
const SalesOverviewChart = lazy(() =>
  import('./admin/AdminCharts').then((m) => ({ default: m.SalesOverviewChart })),
);
const StorePerformanceBars = lazy(() =>
  import('./admin/AdminCharts').then((m) => ({ default: m.StorePerformanceBars })),
);
const CampaignModal = lazy(() =>
  import('./admin/AdminModals').then((m) => ({ default: m.CampaignModal })),
);
const CreateOrderModal = lazy(() =>
  import('./admin/AdminModals').then((m) => ({ default: m.CreateOrderModal })),
);
const CustomerDetailModal = lazy(() =>
  import('./admin/AdminModals').then((m) => ({ default: m.CustomerDetailModal })),
);
const CustomerModal = lazy(() =>
  import('./admin/AdminModals').then((m) => ({ default: m.CustomerModal })),
);
const DiscountModal = lazy(() =>
  import('./admin/AdminModals').then((m) => ({ default: m.DiscountModal })),
);
const OrderDetailModal = lazy(() =>
  import('./admin/AdminModals').then((m) => ({ default: m.OrderDetailModal })),
);
const ProductModal = lazy(() =>
  import('./admin/AdminModals').then((m) => ({ default: m.ProductModal })),
);
const AnalyticsView = lazy(() =>
  import('./admin/AdminSections').then((m) => ({ default: m.AnalyticsView })),
);
const CustomersView = lazy(() =>
  import('./admin/AdminSections').then((m) => ({ default: m.CustomersView })),
);
const DiscountsView = lazy(() =>
  import('./admin/AdminSections').then((m) => ({ default: m.DiscountsView })),
);
const MarketingView = lazy(() =>
  import('./admin/AdminSections').then((m) => ({ default: m.MarketingView })),
);
const OrdersView = lazy(() =>
  import('./admin/AdminSections').then((m) => ({ default: m.OrdersView })),
);
const OrderStatusPill = lazy(() =>
  import('./admin/AdminSections').then((m) => ({ default: m.OrderStatusPill })),
);
const ProductsView = lazy(() =>
  import('./admin/AdminSections').then((m) => ({ default: m.ProductsView })),
);
const SettingsView = lazy(() =>
  import('./admin/AdminSections').then((m) => ({ default: m.SettingsView })),
);
const SupportView = lazy(() =>
  import('./admin/AdminSections').then((m) => ({ default: m.SupportView })),
);

type Screen = 'loading' | 'login' | 'ready';

// Start the dashboard chunks while the login/workspace requests are in flight.
const loadDashboardViews = () => Promise.all([import('./admin/AdminSections'), import('./admin/AdminCharts')]);

function goHome() {
  if (window.location.pathname.endsWith('/admin')) {
    window.history.pushState({}, '', `${import.meta.env?.BASE_URL ?? '/'}#/`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  } else {
    window.location.hash = '#/';
  }
}

export function AdminPage() {
  const [screen, setScreen] = useState<Screen>(() =>
    adminApi.hasToken() ? 'loading' : 'login',
  );
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [store, setStore] = useState<AdminStoreState | null>(null);
  const [content, setContent] = useState<EditableContent | null>(null);
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [productInitialFilter, setProductInitialFilter] = useState<'all' | 'low-stock'>('all');
  const [timeframe, setTimeframe] = useState<TimeframeKey>('30D');

  // Navigation & utility UI state
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [productsExpanded, setProductsExpanded] = useState(false);
  const [marketingExpanded, setMarketingExpanded] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [toast, setToast] = useState<string>('');

  // Modal state
  const [productModal, setProductModal] = useState<{ open: boolean; item: AdminProduct | null }>({
    open: false,
    item: null,
  });
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [createOrderModal, setCreateOrderModal] = useState<{ open: boolean; customerId?: string }>({
    open: false,
  });
  const [customerModal, setCustomerModal] = useState<{ open: boolean; item: AdminCustomer | null }>({
    open: false,
    item: null,
  });
  const [detailCustomer, setDetailCustomer] = useState<AdminCustomer | null>(null);
  const [discountModal, setDiscountModal] = useState<{ open: boolean; item: AdminDiscount | null }>({
    open: false,
    item: null,
  });
  const [campaignModal, setCampaignModal] = useState<{ open: boolean; item: AdminCampaign | null }>({
    open: false,
    item: null,
  });

  const searchInputRef = useRef<HTMLInputElement>(null);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? '' : cur));
    }, 3200);
  };

  const loadWorkspace = async () => {
    const [adminState, siteContent] = await Promise.all([adminApi.getState(), adminApi.getContent()]);
    setStore(adminState);
    setContent(siteContent);
    setScreen('ready');
  };

  useEffect(() => {
    // The workspace request authenticates too, so skip the extra session round trip.
    if (!adminApi.hasToken()) return;
    void loadDashboardViews();
    loadWorkspace().catch(() => setScreen('login'));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoginError('');
    try {
      void loadDashboardViews();
      await adminApi.login(username, password);
      setPassword('');
      await loadWorkspace();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Sign-in failed. Check your credentials.');
    }
  };

  const handleLogout = async () => {
    try {
      await adminApi.logout();
    } finally {
      setStore(null);
      setProfileOpen(false);
      setScreen('login');
    }
  };

  const navigateTo = (target: AdminSection, opts?: { productFilter?: 'all' | 'low-stock' }) => {
    setSection(target);
    setProductInitialFilter(opts?.productFilter ?? 'all');
    setMobileNavOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
    setSearchFocused(false);
  };

  // Global search matches across all store entities
  const searchResults = useMemo(() => {
    if (!store || !globalSearch.trim()) return null;
    const q = globalSearch.trim().toLowerCase();
    return {
      products: store.products.filter(
        (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q),
      ).slice(0, 3),
      orders: store.orders.filter(
        (o) => o.id.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q),
      ).slice(0, 3),
      customers: store.customers.filter(
        (c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.city.toLowerCase().includes(q),
      ).slice(0, 3),
      discounts: store.discounts.filter(
        (d) => d.code.toLowerCase().includes(q) || d.description.toLowerCase().includes(q),
      ).slice(0, 2),
    };
  }, [store, globalSearch]);

  // Derived KPI metrics (live deltas reflected from store items)
  const kpis = useMemo(() => {
    if (!store) {
      return { totalOrders: 0, totalRevenue: 0, totalCustomers: 0, pendingOrders: 0 };
    }
    const orderRevenueSum = store.orders.reduce((s, o) => s + o.total, 0);
    const processingCount = store.orders.filter((o) => o.status === 'Processing').length;
    return {
      totalOrders: store.orders.length,
      totalRevenue: orderRevenueSum,
      totalCustomers: store.customers.length,
      pendingOrders: processingCount,
    };
  }, [store]);

  const unreadNotifs = useMemo(
    () => (store ? store.notifications.filter((n) => !n.read).length : 0),
    [store],
  );

  // Store mutation handlers
  const handleSaveProduct = async (payload: Partial<AdminProduct>, existingId?: string) => {
    const res = existingId
      ? await adminApi.updateProduct(existingId, payload)
      : await adminApi.createProduct(payload);
    setStore(res.state);
    notify(existingId ? `Updated ${res.product.name}` : `Added ${res.product.name}`);
  };

  const handleQuickStock = async (p: AdminProduct, delta: number) => {
    const nextStock = Math.max(0, p.stock + delta);
    const res = await adminApi.updateProduct(p.id, { ...p, stock: nextStock });
    setStore(res.state);
    notify(`${p.name} stock updated to ${nextStock}`);
  };

  const handleDeleteProduct = async (id: string) => {
    const res = await adminApi.deleteProduct(id);
    setStore(res.state);
    notify('Product removed from catalog');
  };

  const handleCreateOrder = async (payload: Parameters<typeof adminApi.createOrder>[0]) => {
    const res = await adminApi.createOrder(payload);
    setStore(res.state);
    notify(`Order #${res.order.id} created (${formatINR(res.order.total)})`);
  };

  const handleUpdateOrder = async (orderId: string, payload: { status?: OrderStatus; notes?: string }) => {
    const res = await adminApi.updateOrder(orderId, payload);
    setStore(res.state);
    notify(`Order #${orderId} marked ${res.order.status}`);
  };

  const handleShipOrder = async (
    orderId: string,
    payload: { postcode: string; state: string; phone: string; weight?: number },
  ) => {
    const res = await adminApi.shipOrder(orderId, payload);
    setStore(res.state);
    setSelectedOrder(res.order);
    notify(
      res.shipment.awb
        ? `Shiprocket shipment created (AWB ${res.shipment.awb})`
        : `Shiprocket shipment #${res.shipment.shipmentId} created`,
    );
  };

  const handleSaveCustomer = async (payload: Partial<AdminCustomer>, existingId?: string) => {
    const res = existingId
      ? await adminApi.updateCustomer(existingId, payload)
      : await adminApi.createCustomer(payload);
    setStore(res.state);
    notify(existingId ? `Updated ${res.customer.name}` : `Added ${res.customer.name}`);
  };

  const handleDeleteCustomer = async (id: string) => {
    const res = await adminApi.deleteCustomer(id);
    setStore(res.state);
    notify('Customer removed');
  };

  const handleSaveDiscount = async (payload: Partial<AdminDiscount>, existingId?: string) => {
    const res = existingId
      ? await adminApi.updateDiscount(existingId, payload)
      : await adminApi.createDiscount(payload);
    setStore(res.state);
    notify(`Discount ${res.discount.code} saved`);
  };

  const handleToggleDiscount = async (d: AdminDiscount) => {
    const res = await adminApi.updateDiscount(d.id, { ...d, active: !d.active });
    setStore(res.state);
    notify(`${d.code} ${res.discount.active ? 'activated' : 'paused'}`);
  };

  const handleDeleteDiscount = async (id: string) => {
    const res = await adminApi.deleteDiscount(id);
    setStore(res.state);
    notify('Discount deleted');
  };

  const handleSaveCampaign = async (payload: Partial<AdminCampaign>, existingId?: string) => {
    const res = existingId
      ? await adminApi.updateCampaign(existingId, payload)
      : await adminApi.createCampaign(payload);
    setStore(res.state);
    notify(`Campaign "${res.campaign.title}" saved`);
  };

  const handleToggleCampaign = async (c: AdminCampaign) => {
    const nextStatus = c.status === 'Active' ? 'Draft' : 'Active';
    const res = await adminApi.updateCampaign(c.id, { ...c, status: nextStatus });
    setStore(res.state);
    notify(`Campaign "${c.title}" set to ${nextStatus}`);
  };

  const handleDeleteCampaign = async (id: string) => {
    const res = await adminApi.deleteCampaign(id);
    setStore(res.state);
    notify('Campaign removed');
  };

  const handleSaveContent = async (next: EditableContent) => {
    const saved = await adminApi.saveContent(next);
    setContent(saved);
    notify('Storefront content published');
  };

  const handleUploadSiteMedia = async (key: ImageKey, file: File): Promise<string> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.readAsDataURL(file);
    });
    const { url } = await adminApi.uploadSiteMedia(key, dataUrl);
    notify('Image uploaded. Click Save Image Changes to publish.');
    return url;
  };

  const handleSaveSettings = async (next: Partial<StoreSettings>) => {
    const res = await adminApi.updateSettings(next);
    setStore(res.state);
    notify('Atelier preferences saved');
  };

  const handleResetDemo = async () => {
    const res = await adminApi.resetDemoData();
    setStore(res.state);
    notify('Store records cleared');
  };

  const handleReplyTicket = async (id: string, payload: Partial<SupportTicket>) => {
    const res = await adminApi.updateTicket(id, payload);
    setStore(res.state);
    notify(`Ticket ${id} updated`);
  };

  const handleCreateTicket = async (payload: Partial<SupportTicket>) => {
    const res = await adminApi.createTicket(payload);
    setStore(res.state);
    notify(`Ticket ${res.ticket.id} created`);
  };

  if (screen === 'loading') {
    return (
      <div className="min-h-screen bg-[#f5f2eb] flex items-center justify-center text-[#394d38]" style={{ fontFamily: 'var(--sans)' }}>
        <div className="text-center space-y-3">
          <div className="mx-auto h-10 w-10 rounded-full border-2 border-[#394d38]/30 border-t-[#394d38] animate-spin" />
          <p className="text-xs uppercase tracking-[0.2em] text-[#5e6b54]">Loading The Soap Atelier…</p>
        </div>
      </div>
    );
  }

  if (screen === 'login' || !store || !content) {
    return (
      <main className="min-h-screen bg-[#f5f2eb] flex items-center justify-center p-4" style={{ fontFamily: 'var(--sans)' }}>
        <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 overflow-hidden rounded-3xl border border-[#e3ddd2] bg-[#fcfaf6] shadow-xl">
          <div className="relative bg-[#2a3324] p-8 text-[#f4efe6] flex flex-col justify-between overflow-hidden">
            <img
              src={heroNeemImg}
              alt=""
              width={1200}
              height={670}
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover opacity-25"
            />
            <div className="relative z-10">
              <img
                src={DEFAULT_CONTENT.images.logo}
                alt="Gamanchi's"
                width={240}
                height={135}
                className="h-14 w-auto"
                style={{ filter: 'brightness(0) invert(1)' }}
              />
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#b9c4ab] mt-2">
                Atelier Admin
              </p>
            </div>
            <div className="relative z-10 my-8">
              <h1 className="text-3xl leading-snug" style={{ fontFamily: 'var(--serif)' }}>
                Nature&rsquo;s Care,
                <br />
                <em>In Every Bar.</em>
              </h1>
              <p className="mt-3 text-xs text-[#d6ddcc] leading-relaxed">
                Manage small-batch inventory, customer orders, festive offers, and live storefront content from one calm workspace.
              </p>
            </div>
            <button
              type="button"
              onClick={goHome}
              className="relative z-10 inline-flex items-center gap-1.5 text-xs text-[#d7e0cb] hover:text-white cursor-pointer w-fit"
            >
              ← Return to storefront
            </button>
          </div>

          <form onSubmit={handleLogin} className="p-8 sm:p-10 flex flex-col justify-center space-y-5">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#5e714c]">Atelier Portal</p>
              <h2 className="text-2xl font-semibold text-[#232a1d] mt-1" style={{ fontFamily: 'var(--serif)' }}>
                Sign in to Admin
              </h2>
            </div>

            <div className="space-y-3.5">
              <div>
                <label htmlFor="admin-username" className="block text-xs font-medium text-[#5e574c] mb-1.5">Username</label>
                <input
                  id="admin-username"
                  name="username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#ddd6c8] bg-white px-3.5 py-2.5 text-sm text-[#221b14] focus:border-[#4b5f3d] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="admin-password" className="block text-xs font-medium text-[#5e574c] mb-1.5">Password</label>
                <input
                  id="admin-password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#ddd6c8] bg-white px-3.5 py-2.5 text-sm text-[#221b14] focus:border-[#4b5f3d] focus:outline-none"
                />
              </div>
            </div>

            {loginError ? <p className="text-xs text-[#b53726]">{loginError}</p> : null}

            <button
              type="submit"
              className="w-full rounded-xl bg-[#2c3724] py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#3c4a31] transition cursor-pointer"
            >
              Sign In to Dashboard
            </button>
          </form>
        </div>
      </main>
    );
  }

  // Dashboard computed lists
  const topProducts = [...store.products]
    .filter((p) => p.sold > 0)
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 3);
  const maxSold = Math.max(1, ...topProducts.map((p) => p.sold));
  const dashboardSeries =
    store.salesSeries[timeframe].length > 0
      ? store.salesSeries[timeframe]
      : buildSalesSeriesFromOrders(store.orders, timeframe);
  const recentOrders = store.orders.slice(0, 5);
  const lowStockItems = store.products
    .filter((p) => p.stock <= p.lowStockThreshold)
    .sort((a, b) => a.stock - b.stock);

  const sidebarContent = (
    <div className="relative flex h-full flex-col justify-between bg-[#2b3424] text-[#dce2d3] px-4 py-5 select-none overflow-y-auto">
      {/* Subtle botanical line-art watermark near bottom */}
      <svg
        viewBox="0 0 180 180"
        className="pointer-events-none absolute bottom-32 -left-6 w-48 h-48 text-[#46533b] opacity-40"
        fill="none"
        aria-hidden="true"
      >
        <path d="M12 168C58 122 98 86 154 34" stroke="currentColor" strokeWidth="1.2" />
        <path d="M46 134C24 114 26 84 48 70C66 86 64 116 46 134Z" stroke="currentColor" strokeWidth="1.1" />
        <path d="M84 98C64 80 68 54 88 42C104 58 102 82 84 98Z" stroke="currentColor" strokeWidth="1.1" />
        <path d="M68 112C94 122 120 112 134 92C112 80 86 90 68 112Z" stroke="currentColor" strokeWidth="1.1" />
      </svg>

      <div className="relative z-10 space-y-6">
        {/* Brand Lockup */}
        <div className="flex items-center justify-between px-1.5">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="flex flex-col items-start gap-1.5 text-left cursor-pointer"
          >
            <img
              src={content.images.logo}
              alt={store.settings.atelierName || "Gamanchi's"}
              className="h-10 w-auto"
              style={{ filter: 'brightness(0) invert(1)' }}
            />
            <p className="text-[10px] tracking-[0.14em] uppercase text-[#a3af95]">
              {store.settings.atelierSubtitle || 'The Soap Atelier'}
            </p>
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="md:hidden rounded-lg p-1 text-[#c6d0ba] hover:bg-[#3b4732]"
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1 text-[13.5px]" aria-label="Admin navigation">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 transition cursor-pointer ${
              section === 'dashboard'
                ? 'bg-[#546245] text-white font-medium shadow-xs'
                : 'text-[#d4dcc9] hover:bg-[#38432f]'
            }`}
          >
            <Home size={17} strokeWidth={1.8} />
            <span>Dashboard</span>
          </button>

          {/* Products with expandable sub-menu */}
          <div>
            <div
              className={`flex items-center rounded-xl transition ${
                section === 'products'
                  ? 'bg-[#546245] text-white font-medium'
                  : 'text-[#d4dcc9] hover:bg-[#38432f]'
              }`}
            >
              <button
                type="button"
                onClick={() => navigateTo('products', { productFilter: 'all' })}
                className="flex-1 flex items-center gap-3 px-3 py-2.5 text-left cursor-pointer"
              >
                <Box size={17} strokeWidth={1.8} />
                <span>Products</span>
              </button>
              <button
                type="button"
                onClick={() => setProductsExpanded((v) => !v)}
                className="p-2.5 text-inherit opacity-80 hover:opacity-100 cursor-pointer"
                aria-label="Toggle product sub-menu"
              >
                <ChevronRight
                  size={14}
                  className={`transition-transform ${productsExpanded ? 'rotate-90' : ''}`}
                />
              </button>
            </div>
            {productsExpanded ? (
              <div className="ml-8 mt-1 space-y-1 border-l border-[#45523a] pl-3 text-xs text-[#bcc6ae]">
                <button
                  type="button"
                  onClick={() => navigateTo('products', { productFilter: 'all' })}
                  className="block w-full text-left py-1 hover:text-white cursor-pointer"
                >
                  All Soap Bars
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('products', { productFilter: 'low-stock' })}
                  className="block w-full text-left py-1 hover:text-white cursor-pointer"
                >
                  Low Stock ({lowStockItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setProductModal({ open: true, item: null });
                  }}
                  className="block w-full text-left py-1 text-[#d7e6c4] hover:text-white cursor-pointer"
                >
                  + Add New Product
                </button>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => navigateTo('orders')}
            className={`w-full flex items-center justify-between rounded-xl px-3 py-2.5 transition cursor-pointer ${
              section === 'orders'
                ? 'bg-[#546245] text-white font-medium'
                : 'text-[#d4dcc9] hover:bg-[#38432f]'
            }`}
          >
            <span className="flex items-center gap-3">
              <ShoppingBag size={17} strokeWidth={1.8} />
              <span>Orders</span>
            </span>
            {kpis.pendingOrders > 0 ? (
              <span className="rounded-full bg-[#e3736a] px-2 py-0.5 text-[11px] font-semibold text-white leading-none">
                {kpis.pendingOrders}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => navigateTo('customers')}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 transition cursor-pointer ${
              section === 'customers'
                ? 'bg-[#546245] text-white font-medium'
                : 'text-[#d4dcc9] hover:bg-[#38432f]'
            }`}
          >
            <Users size={17} strokeWidth={1.8} />
            <span>Customers</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('discounts')}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 transition cursor-pointer ${
              section === 'discounts'
                ? 'bg-[#546245] text-white font-medium'
                : 'text-[#d4dcc9] hover:bg-[#38432f]'
            }`}
          >
            <Tag size={17} strokeWidth={1.8} />
            <span>Discounts</span>
          </button>

          {/* Marketing with expandable sub-menu */}
          <div>
            <div
              className={`flex items-center rounded-xl transition ${
                section === 'marketing'
                  ? 'bg-[#546245] text-white font-medium'
                  : 'text-[#d4dcc9] hover:bg-[#38432f]'
              }`}
            >
              <button
                type="button"
                onClick={() => navigateTo('marketing')}
                className="flex-1 flex items-center gap-3 px-3 py-2.5 text-left cursor-pointer"
              >
                <Megaphone size={17} strokeWidth={1.8} />
                <span>Marketing</span>
              </button>
              <button
                type="button"
                onClick={() => setMarketingExpanded((v) => !v)}
                className="p-2.5 text-inherit opacity-80 hover:opacity-100 cursor-pointer"
                aria-label="Toggle marketing sub-menu"
              >
                <ChevronRight
                  size={14}
                  className={`transition-transform ${marketingExpanded ? 'rotate-90' : ''}`}
                />
              </button>
            </div>
            {marketingExpanded ? (
              <div className="ml-8 mt-1 space-y-1 border-l border-[#45523a] pl-3 text-xs text-[#bcc6ae]">
                <button
                  type="button"
                  onClick={() => navigateTo('marketing')}
                  className="block w-full text-left py-1 hover:text-white cursor-pointer"
                >
                  All Campaigns
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setCampaignModal({ open: true, item: null });
                  }}
                  className="block w-full text-left py-1 text-[#d7e6c4] hover:text-white cursor-pointer"
                >
                  + Create Campaign
                </button>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => navigateTo('analytics')}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 transition cursor-pointer ${
              section === 'analytics'
                ? 'bg-[#546245] text-white font-medium'
                : 'text-[#d4dcc9] hover:bg-[#38432f]'
            }`}
          >
            <BarChart2 size={17} strokeWidth={1.8} />
            <span>Analytics</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('settings')}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 transition cursor-pointer ${
              section === 'settings'
                ? 'bg-[#546245] text-white font-medium'
                : 'text-[#d4dcc9] hover:bg-[#38432f]'
            }`}
          >
            <Settings size={17} strokeWidth={1.8} />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('support')}
            className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 transition cursor-pointer ${
              section === 'support'
                ? 'bg-[#546245] text-white font-medium'
                : 'text-[#d4dcc9] hover:bg-[#38432f]'
            }`}
          >
            <HelpCircle size={17} strokeWidth={1.8} />
            <span>Help &amp; Support</span>
          </button>
        </nav>
      </div>

      {/* Bottom Promo Card matching screenshot */}
      <div className="relative z-10 mt-6 overflow-hidden rounded-2xl border border-[#445039] bg-[#36412d] shadow-lg">
        <div className="relative h-28 overflow-hidden">
          <img
            src={giftBoxImg}
            alt="Special offers gift box"
            className="h-full w-full object-cover brightness-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#2a3322] via-[#2a3322]/40 to-transparent" />
        </div>
        <div className="px-3.5 pb-4 pt-1 text-center">
          <p className="text-[13px] font-medium leading-snug text-[#f4efe6]">
            Grow Your Brand
            <br />
            with Special Offers
          </p>
          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setCampaignModal({ open: true, item: null });
            }}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-[#faf6ef] px-3 py-1.5 text-[11.5px] font-semibold text-[#2b3424] shadow-xs hover:bg-white transition cursor-pointer"
          >
            <span>Create Campaign</span>
            <ArrowRight size={12} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f2eb] text-[#221b14] flex" style={{ fontFamily: 'var(--sans)' }}>
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:block w-[216px] lg:w-[238px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen ? (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/45"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside className="w-[260px] h-full" onClick={(e) => e.stopPropagation()}>
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      {/* Main Content Canvas */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-[#ebe5da] bg-[#f5f2eb]/92 backdrop-blur-md px-4 sm:px-6 lg:px-7 py-3.5">
          <div className="flex items-center gap-3 flex-1 max-w-md relative">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="md:hidden rounded-xl border border-[#e0d9cc] bg-white p-2 text-[#2f3b26]"
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>

            <div className="relative flex-1">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#857d70]" />
              <input
                ref={searchInputRef}
                value={globalSearch}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search anything..."
                className="w-full rounded-xl border border-[#e7e1d5] bg-[#fcfaf6] pl-10 pr-4 py-2 text-xs text-[#221b14] placeholder:text-[#9b9386] focus:border-[#556847] focus:outline-none shadow-[0_1px_4px_rgba(34,27,20,0.03)]"
              />

              {/* Live Global Search Results Dropdown */}
              {searchFocused && searchResults ? (
                <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl border border-[#e2dcd0] bg-[#fcfaf6] p-3 shadow-xl z-40 space-y-2.5 text-xs">
                  {searchResults.products.length === 0 &&
                  searchResults.orders.length === 0 &&
                  searchResults.customers.length === 0 &&
                  searchResults.discounts.length === 0 ? (
                    <p className="text-[#7a7266] px-2 py-1">No matches for &ldquo;{globalSearch}&rdquo;</p>
                  ) : (
                    <>
                      {searchResults.products.length > 0 ? (
                        <div>
                          <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[#7a7266] mb-1">
                            Products
                          </p>
                          {searchResults.products.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onMouseDown={() => {
                                setGlobalSearch('');
                                setProductModal({ open: true, item: p });
                              }}
                              className="w-full flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-[#efeae0] text-left cursor-pointer"
                            >
                              <span className="font-medium text-[#232a1d]">{p.name}</span>
                              <span className="text-[#6f685d]">{formatINR(p.price)}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                      {searchResults.orders.length > 0 ? (
                        <div>
                          <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[#7a7266] mb-1">
                            Orders
                          </p>
                          {searchResults.orders.map((o) => (
                            <button
                              key={o.id}
                              type="button"
                              onMouseDown={() => {
                                setGlobalSearch('');
                                setSelectedOrder(o);
                              }}
                              className="w-full flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-[#efeae0] text-left cursor-pointer"
                            >
                              <span className="font-medium text-[#232a1d]">
                                #{o.id} · {o.customerName}
                              </span>
                              <span className="text-[#6f685d]">{formatINR(o.total)}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                      {searchResults.customers.length > 0 ? (
                        <div>
                          <p className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[#7a7266] mb-1">
                            Customers
                          </p>
                          {searchResults.customers.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onMouseDown={() => {
                                setGlobalSearch('');
                                setDetailCustomer(c);
                              }}
                              className="w-full flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-[#efeae0] text-left cursor-pointer"
                            >
                              <span className="font-medium text-[#232a1d]">{c.name}</span>
                              <span className="text-[#6f685d]">{c.city}</span>
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </>
                  )}
                </div>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#e7e1d5] bg-[#fcfaf6] text-[#3f4638] hover:bg-white cursor-pointer"
              >
                <Bell size={16} />
                {unreadNotifs > 0 ? (
                  <span className="absolute top-1.5 right-2 h-2 w-2 rounded-full bg-[#df584f] ring-2 ring-[#fcfaf6]" />
                ) : null}
              </button>

              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-[#e2dcd0] bg-[#fcfaf6] p-4 shadow-xl z-40">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-semibold text-[#232a1d]">
                      Notifications ({unreadNotifs} unread)
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await adminApi.markNotificationsRead();
                        setStore(res.state);
                      }}
                      className="text-[11px] font-medium text-[#3d5230] hover:underline cursor-pointer"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {store.notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#6f685d]">No notifications yet.</p>
                    ) : null}
                    {store.notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={async () => {
                          if (!n.read) {
                            const res = await adminApi.markNotificationsRead(n.id);
                            setStore(res.state);
                          }
                          navigateTo(n.targetSection);
                        }}
                        className={`w-full text-left rounded-xl p-2.5 text-xs transition cursor-pointer ${
                          n.read ? 'bg-[#f6f2ea] text-[#6f685d]' : 'bg-[#eef3ea] text-[#232a1d] font-medium'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate">{n.title}</span>
                          <span className="text-[10px] text-[#7a7266] shrink-0">{n.time}</span>
                        </div>
                        <p className="text-[11px] text-[#5e574c] font-normal mt-0.5">{n.detail}</p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Admin Profile Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-full border border-[#e7e1d5] bg-[#fcfaf6] pl-1.5 pr-3 py-1 text-xs font-medium text-[#232a1d] hover:bg-white cursor-pointer"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#394d38] text-[11px] font-semibold text-white">
                  A
                </span>
                <span>Admin</span>
                <ChevronDown size={13} className="text-[#6f685d]" />
              </button>

              {profileOpen ? (
                <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-[#e2dcd0] bg-[#fcfaf6] p-1.5 shadow-xl z-40 text-xs">
                  <button
                    type="button"
                    onClick={goHome}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left text-[#232a1d] hover:bg-[#efeae0] cursor-pointer"
                  >
                    <Store size={14} /> View Storefront
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateTo('settings')}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left text-[#232a1d] hover:bg-[#efeae0] cursor-pointer"
                  >
                    <Settings size={14} /> Storefront CMS
                  </button>
                  <div className="my-1 border-t border-[#ebe5da]" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 rounded-xl px-3 py-2 text-left text-[#a33b2c] hover:bg-[#fae6e4] cursor-pointer"
                  >
                    <LogOut size={14} /> Sign Out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        {/* Main View Area */}
        <main className="flex-1 px-4 sm:px-6 lg:px-7 py-5 max-w-[1440px] w-full mx-auto">
          <Suspense fallback={null}>
          {section === 'dashboard' ? (
            <div className="space-y-4">
              {/* Row 1: Welcome Hero + Nature's Care Banner */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-5 flex items-center gap-3 py-1">
                  <img
                    src={content.images.logo}
                    alt="Gamanchi's"
                    className="h-14 w-auto shrink-0"
                  />
                  <div>
                    <h1
                      className="text-[24px] lg:text-[30px] font-normal leading-tight text-[#252c1f]"
                      style={{ fontFamily: 'var(--serif)' }}
                    >
                      Welcome back, Admin!
                    </h1>
                    <p className="text-[12.5px] text-[#5c584e] mt-1">
                      Here&rsquo;s what&rsquo;s happening with your store today.
                    </p>
                  </div>
                </div>

                <div className="md:col-span-7 relative overflow-hidden rounded-2xl border border-[#dfd8ca] min-h-[138px] flex items-center shadow-[0_3px_14px_rgba(34,27,20,0.05)]">
                  <img
                    src={heroNeemImg}
                    alt="Nature's Care handmade soaps"
                    className="absolute inset-0 h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#d4d9c9]/95 via-[#dfe3d5]/82 to-transparent sm:w-3/4" />
                  <div className="relative z-10 px-5 lg:px-7 py-4 max-w-md">
                    <h2
                      className="text-xl lg:text-2xl font-medium leading-snug text-[#252c1f]"
                      style={{ fontFamily: 'var(--serif)' }}
                    >
                      Nature&rsquo;s Care,
                      <br />
                      In Every Bar
                    </h2>
                    <p className="text-[11.5px] text-[#454b3e] mt-1 leading-relaxed">
                      Premium handmade soaps for a healthier, happier you.
                    </p>
                    <button
                      type="button"
                      onClick={goHome}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#2c3524] px-4 py-1.5 text-[11.5px] font-medium text-[#f5f1e8] hover:bg-[#3c4832] transition cursor-pointer"
                    >
                      <span>View Store</span>
                      <ArrowRight size={12} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Row 2: 4 KPI Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {/* Card 1: Total Orders */}
                <div className="rounded-2xl bg-[#fcfaf6] border border-[#e7e1d5] p-3.5 xl:p-4 flex items-center justify-between gap-2 shadow-[0_2px_10px_rgba(34,27,20,0.03)]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-10 w-10 xl:h-11 xl:w-11 items-center justify-center rounded-full bg-[#ddebd7] text-[#3b5c2c] shrink-0">
                      <ShoppingBag size={18} strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[19px] xl:text-[22px] font-bold leading-tight text-[#232a1d]">
                        {kpis.totalOrders.toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] text-[#6a6357] mt-0.5 whitespace-nowrap">Total Orders</p>
                    </div>
                  </div>
                </div>

                {/* Card 2: Total Revenue */}
                <div className="rounded-2xl bg-[#fcfaf6] border border-[#e7e1d5] p-3.5 xl:p-4 flex items-center justify-between gap-2 shadow-[0_2px_10px_rgba(34,27,20,0.03)]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-10 w-10 xl:h-11 xl:w-11 items-center justify-center rounded-full bg-[#f5e3cd] text-[#a57035] shrink-0">
                      <IndianRupee size={18} strokeWidth={1.9} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[19px] xl:text-[22px] font-bold leading-tight text-[#232a1d]">
                        {formatINR(kpis.totalRevenue)}
                      </p>
                      <p className="text-[11px] text-[#6a6357] mt-0.5 whitespace-nowrap">Total Revenue</p>
                    </div>
                  </div>
                </div>

                {/* Card 3: Total Customers */}
                <div className="rounded-2xl bg-[#fcfaf6] border border-[#e7e1d5] p-3.5 xl:p-4 flex items-center justify-between gap-2 shadow-[0_2px_10px_rgba(34,27,20,0.03)]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-10 w-10 xl:h-11 xl:w-11 items-center justify-center rounded-full bg-[#dbead6] text-[#3a5c2c] shrink-0">
                      <Users size={18} strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[19px] xl:text-[22px] font-bold leading-tight text-[#232a1d]">
                        {kpis.totalCustomers.toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] text-[#6a6357] mt-0.5 whitespace-nowrap">Total Customers</p>
                    </div>
                  </div>
                </div>

                {/* Card 4: Average Rating */}
                <div className="rounded-2xl bg-[#fcfaf6] border border-[#e7e1d5] p-3.5 xl:p-4 flex items-center justify-between gap-2 shadow-[0_2px_10px_rgba(34,27,20,0.03)]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-10 w-10 xl:h-11 xl:w-11 items-center justify-center rounded-full bg-[#f5e4cd] text-[#b47a38] shrink-0">
                      <Star size={18} strokeWidth={1.8} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[19px] xl:text-[22px] font-bold leading-tight text-[#232a1d]">
                        {store.settings.averageRating.toFixed(1)}
                      </p>
                      <p className="text-[11px] text-[#6a6357] mt-0.5 whitespace-nowrap">Average Rating</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 3: Sales Overview + Top Selling Products + Recent Orders */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
                {/* Sales Overview */}
                <section className="md:col-span-2 lg:col-span-6 rounded-2xl bg-[#fcfaf6] border border-[#e7e1d5] p-4 xl:p-5 shadow-[0_2px_10px_rgba(34,27,20,0.03)]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h2 className="text-[15.5px] font-semibold text-[#232a1d]">Sales Overview</h2>
                    <div className="flex items-center gap-1 rounded-xl bg-[#f3efe7] p-1 text-[11px]">
                      {(['7D', '30D', '90D', '1Y'] as const).map((tf) => (
                        <button
                          key={tf}
                          type="button"
                          onClick={() => setTimeframe(tf)}
                          className={`rounded-lg px-2 py-0.5 font-medium transition cursor-pointer ${
                            timeframe === tf
                              ? 'bg-[#e6eedf] text-[#2f4524] shadow-2xs'
                              : 'text-[#6a6357] hover:text-[#232a1d]'
                          }`}
                        >
                          {tf}
                        </button>
                      ))}
                    </div>
                  </div>
                  <SalesOverviewChart series={dashboardSeries} />
                </section>

                {/* Top Selling Products */}
                <section className="md:col-span-1 lg:col-span-3 rounded-2xl bg-[#fcfaf6] border border-[#e7e1d5] p-4 xl:p-5 flex flex-col justify-between shadow-[0_2px_10px_rgba(34,27,20,0.03)]">
                  <div>
                    <div className="flex items-center justify-between mb-3.5 gap-1">
                      <h2 className="text-[15px] font-semibold text-[#232a1d] truncate">Top Selling Products</h2>
                      <button
                        type="button"
                        onClick={() => navigateTo('products')}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#545f48] hover:text-[#232a1d] shrink-0 cursor-pointer"
                      >
                        View All <ArrowRight size={11} />
                      </button>
                    </div>

                    <div className="space-y-3.5">
                      {topProducts.length === 0 ? (
                        <p className="py-4 text-[11.5px] text-[#6f685d]">No product sales yet.</p>
                      ) : null}
                      {topProducts.map((p) => {
                        const pct = Math.max(8, Math.round((p.sold / maxSold) * 100));
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setProductModal({ open: true, item: p })}
                            className="w-full flex items-center gap-2.5 text-left group cursor-pointer"
                          >
                            <img
                              src={p.image}
                              alt={p.name}
                              className="h-11 w-11 rounded-xl object-cover border border-[#e3ddd2] shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="text-[12.5px] font-semibold text-[#232a1d] truncate group-hover:text-[#3e582e]">
                                {p.name}
                              </p>
                              <div className="flex items-center justify-between text-[11px] text-[#6a6357] mt-0.5">
                                <span className="font-medium text-[#232a1d]">{formatINR(p.price)}</span>
                                <span>{p.sold.toLocaleString('en-IN')} sold</span>
                              </div>
                              <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#e8e3d9] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#6d8f56]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* Recent Orders */}
                <section className="md:col-span-1 lg:col-span-3 rounded-2xl bg-[#fcfaf6] border border-[#e7e1d5] p-4 xl:p-5 flex flex-col justify-between shadow-[0_2px_10px_rgba(34,27,20,0.03)]">
                  <div>
                    <div className="flex items-center justify-between mb-3.5 gap-1">
                      <h2 className="text-[15px] font-semibold text-[#232a1d] truncate">Recent Orders</h2>
                      <button
                        type="button"
                        onClick={() => navigateTo('orders')}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#545f48] hover:text-[#232a1d] shrink-0 cursor-pointer"
                      >
                        View All <ArrowRight size={11} />
                      </button>
                    </div>

                    <div className="divide-y divide-[#efe9de]">
                      {recentOrders.length === 0 ? (
                        <p className="py-4 text-[11.5px] text-[#6f685d]">No orders yet.</p>
                      ) : null}
                      {recentOrders.map((o) => (
                        <button
                          key={o.id}
                          type="button"
                          onClick={() => setSelectedOrder(o)}
                          className="w-full flex items-center justify-between gap-1.5 py-2.5 text-left hover:bg-[#f6f2ea]/80 rounded-lg px-1 -mx-1 transition cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#78856c] shrink-0" />
                            <span className="text-[11.5px] font-semibold text-[#232a1d] truncate">
                              #{o.id}
                            </span>
                          </div>
                          <OrderStatusPill status={o.status} />
                          <span className="text-[11.5px] font-semibold text-[#232a1d] shrink-0">
                            {formatINR(o.total)}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              </div>

              {/* Row 4: Quick Actions + Inventory Alert + Store Performance */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
                {/* Quick Actions */}
                <section className="md:col-span-2 lg:col-span-5 rounded-2xl bg-[#fcfaf6] border border-[#e7e1d5] p-4 xl:p-5 shadow-[0_2px_10px_rgba(34,27,20,0.03)]">
                  <h2 className="text-[15.5px] font-semibold text-[#232a1d] mb-3">Quick Actions</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setProductModal({ open: true, item: null })}
                      className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-[#eef1ee] hover:bg-[#e3e9e2] px-2 py-3.5 transition cursor-pointer"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/80 text-[#3c4b39] shadow-2xs">
                        <PackagePlus size={17} />
                      </span>
                      <span className="text-[11px] font-medium text-[#2c3329] text-center">Add Product</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateTo('orders')}
                      className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-[#f5efe3] hover:bg-[#ede4d4] px-2 py-3.5 transition cursor-pointer"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/80 text-[#7d6138] shadow-2xs">
                        <ShoppingBag size={17} />
                      </span>
                      <span className="text-[11px] font-medium text-[#3b3326] text-center">Manage Orders</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateTo('customers')}
                      className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-[#e9f0e4] hover:bg-[#dde8d6] px-2 py-3.5 transition cursor-pointer"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/80 text-[#3c592e] shadow-2xs">
                        <Users size={17} />
                      </span>
                      <span className="text-[11px] font-medium text-[#2b3924] text-center">View Customers</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigateTo('discounts')}
                      className="flex flex-col items-center justify-center gap-2 rounded-2xl bg-[#f7ecea] hover:bg-[#f0dfdc] px-2 py-3.5 transition cursor-pointer"
                    >
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/80 text-[#9b4c45] shadow-2xs">
                        <Sparkles size={17} />
                      </span>
                      <span className="text-[11px] font-medium text-[#472d2b] text-center">Run Offers</span>
                    </button>
                  </div>
                </section>

                {/* Inventory Alert */}
                <section className="md:col-span-1 lg:col-span-4 rounded-2xl bg-[#fcfaf6] border border-[#e7e1d5] p-4 xl:p-5 flex flex-col justify-between shadow-[0_2px_10px_rgba(34,27,20,0.03)]">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-[15.5px] font-semibold text-[#232a1d]">Inventory Alert</h2>
                    <button
                      type="button"
                      onClick={() => navigateTo('products', { productFilter: 'low-stock' })}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#545f48] hover:text-[#232a1d] cursor-pointer"
                    >
                      View All <ArrowRight size={11} />
                    </button>
                  </div>

                  {lowStockItems.length === 0 ? (
                    <div className="rounded-xl bg-[#eef3ea] px-4 py-4 text-xs text-[#315b29]">
                      All botanical soap bars are well stocked above threshold.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {lowStockItems.slice(0, 2).map((item) => {
                        const pct = Math.max(8, Math.min(100, Math.round((item.stock / Math.max(1, item.lowStockThreshold * 2)) * 100)));
                        return (
                          <div key={item.id} className="flex items-center gap-3">
                            <img
                              src={item.image}
                              alt={item.name}
                              className="h-12 w-12 rounded-xl object-cover border border-[#e3ddd2] shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-[12.5px] font-semibold text-[#232a1d] truncate">{item.name}</p>
                                <button
                                  type="button"
                                  onClick={() => void handleQuickStock(item, 25)}
                                  className="rounded-lg border border-[#d6e2cd] bg-[#eef3ea] px-2 py-0.5 text-[10.5px] font-semibold text-[#2f4a24] hover:bg-[#dfebd7] shrink-0 cursor-pointer"
                                >
                                  + Restock
                                </button>
                              </div>
                              <p className="flex items-center gap-1.5 text-[11px] text-[#9b3d33] mt-0.5">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#d35449]" />
                                Only {item.stock} left in stock
                              </p>
                              <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#f0e5e1] overflow-hidden">
                                <div className="h-full rounded-full bg-[#cf6459]" style={{ width: `${pct}%` }} />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Store Performance */}
                <section className="md:col-span-1 lg:col-span-3 relative overflow-hidden rounded-2xl bg-[#fcfaf6] border border-[#e7e1d5] p-4 xl:p-5 flex flex-col justify-between shadow-[0_2px_10px_rgba(34,27,20,0.03)]">
                  <div className="relative z-10">
                    <h2 className="text-[15.5px] font-semibold text-[#232a1d]">Store Performance</h2>
                    <div className="mt-3.5 flex items-end gap-2">
                      <StorePerformanceBars />
                      <div className="flex items-baseline gap-1 text-[#3f6d31]">
                        <TrendingUp size={15} />
                        <span className="text-[24px] xl:text-[28px] font-bold leading-none text-[#232a1d]">
                          {store.orders.filter((o) => o.status === 'Delivered').length}
                        </span>
                      </div>
                    </div>
                    <p className="text-[11.5px] text-[#5e574c] mt-2">Orders delivered</p>
                  </div>

                  {/* Subtle leaf illustration bottom-right */}
                  <div className="pointer-events-none absolute -bottom-3 -right-2 opacity-65">
                    <BotanicalWelcomeSprig />
                  </div>
                </section>
              </div>
            </div>
          ) : section === 'products' ? (
            <ProductsView
              products={store.products}
              initialFilter={productInitialFilter}
              onAdd={() => setProductModal({ open: true, item: null })}
              onEdit={(p) => setProductModal({ open: true, item: p })}
              onDelete={handleDeleteProduct}
              onQuickStock={handleQuickStock}
            />
          ) : section === 'orders' ? (
            <OrdersView
              orders={store.orders}
              onCreateOrder={() => setCreateOrderModal({ open: true })}
              onSelectOrder={(o) => setSelectedOrder(o)}
              onUpdateStatus={(id, status) => handleUpdateOrder(id, { status })}
            />
          ) : section === 'customers' ? (
            <CustomersView
              customers={store.customers}
              onAdd={() => setCustomerModal({ open: true, item: null })}
              onEdit={(c) => setCustomerModal({ open: true, item: c })}
              onView={(c) => setDetailCustomer(c)}
              onDelete={handleDeleteCustomer}
            />
          ) : section === 'discounts' ? (
            <DiscountsView
              discounts={store.discounts}
              onAdd={() => setDiscountModal({ open: true, item: null })}
              onEdit={(d) => setDiscountModal({ open: true, item: d })}
              onToggle={handleToggleDiscount}
              onDelete={handleDeleteDiscount}
            />
          ) : section === 'marketing' ? (
            <MarketingView
              campaigns={store.campaigns}
              onCreate={() => setCampaignModal({ open: true, item: null })}
              onEdit={(c) => setCampaignModal({ open: true, item: c })}
              onToggleStatus={handleToggleCampaign}
              onDelete={handleDeleteCampaign}
            />
          ) : section === 'analytics' ? (
            <AnalyticsView state={store} timeframe={timeframe} onTimeframeChange={setTimeframe} />
          ) : section === 'settings' ? (
            <SettingsView
              content={content}
              settings={store.settings}
              onSaveContent={handleSaveContent}
              onUploadSiteMedia={handleUploadSiteMedia}
              onSaveSettings={handleSaveSettings}
              onResetDemo={handleResetDemo}
            />
          ) : (
            <SupportView
              tickets={store.tickets}
              supportEmail={content.brand.supportEmail}
              onReplyTicket={handleReplyTicket}
              onCreateTicket={handleCreateTicket}
            />
          )}
          </Suspense>
        </main>
      </div>

      {/* Live Toast Feedback */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-2xl bg-[#2a3423] px-4 py-2.5 text-xs font-medium text-[#f5f1e8] shadow-xl border border-[#445339]"
        >
          {toast}
        </div>
      ) : null}

      {/* Modals */}
      <Suspense fallback={null}>
      {productModal.open ? (
        <ProductModal
          product={productModal.item}
          onClose={() => setProductModal({ open: false, item: null })}
          onSave={handleSaveProduct}
        />
      ) : null}

      {selectedOrder ? (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onUpdate={(id, payload) => handleUpdateOrder(id, payload)}
          onShip={(id, payload) => handleShipOrder(id, payload)}
        />
      ) : null}

      {createOrderModal.open ? (
        <CreateOrderModal
          products={store.products}
          customers={store.customers}
          discounts={store.discounts}
          preselectedCustomerId={createOrderModal.customerId}
          onClose={() => setCreateOrderModal({ open: false })}
          onCreate={handleCreateOrder}
        />
      ) : null}

      {customerModal.open ? (
        <CustomerModal
          customer={customerModal.item}
          onClose={() => setCustomerModal({ open: false, item: null })}
          onSave={handleSaveCustomer}
        />
      ) : null}

      {detailCustomer ? (
        <CustomerDetailModal
          customer={detailCustomer}
          orders={store.orders}
          onClose={() => setDetailCustomer(null)}
          onNewOrder={(custId) => setCreateOrderModal({ open: true, customerId: custId })}
        />
      ) : null}

      {discountModal.open ? (
        <DiscountModal
          discount={discountModal.item}
          onClose={() => setDiscountModal({ open: false, item: null })}
          onSave={handleSaveDiscount}
        />
      ) : null}

      {campaignModal.open ? (
        <CampaignModal
          campaign={campaignModal.item}
          discounts={store.discounts}
          onClose={() => setCampaignModal({ open: false, item: null })}
          onSave={handleSaveCampaign}
        />
      ) : null}
      </Suspense>
    </div>
  );
}
