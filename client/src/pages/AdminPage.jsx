import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Receipt,
  Tags,
  Settings as SettingsIcon,
  Plus,
  Pencil,
  Trash2,
  Search,
  AlertTriangle,
  TrendingUp,
  ShoppingBag,
  Store,
  Monitor,
  LogOut,
  Upload,
  Printer,
  CheckCircle2,
  X,
  PackagePlus,
  RefreshCw,
  Images,
  Star,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { apiRequest, formatDateTime, formatKhr, formatKhrDirect, formatUsd } from '../lib/api';
import { useApp } from '../context/AppContext';
import StaffLoginView from '../components/StaffLoginView';
import ReceiptModal from '../components/ReceiptModal';

const EMPTY_PRODUCT = {
  sku: '',
  barcode: '',
  name_en: '',
  name_km: '',
  category_id: '',
  description_en: '',
  description_km: '',
  price_usd: '',
  cost_usd: '',
  stock_qty: 10,
  low_stock_threshold: 5,
  variantsText: '',
  image_url: '',
  images: [],
  featured: false,
  is_active: true,
};

export default function AdminPage() {
  const { user, logout, settings, refreshSettings, exchangeRate } = useApp();

  const [tab, setTab] = useState('dashboard');
  const [analytics, setAnalytics] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  // Inventory filters & modals
  const [prodSearch, setProdSearch] = useState('');
  const [prodCategory, setProdCategory] = useState('all');
  const [editingProd, setEditingProd] = useState(null);
  const [prodForm, setProdForm] = useState(EMPTY_PRODUCT);
  const [savingProd, setSavingProd] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [newImageUrlInput, setNewImageUrlInput] = useState('');

  // Restock modal
  const [restockTarget, setRestockTarget] = useState(null);
  const [restockQty, setRestockQty] = useState(10);
  const [restockReason, setRestockReason] = useState('SUPPLIER_RESTOCK');

  // Sales filters & receipt
  const [salesChannel, setSalesChannel] = useState('ALL');
  const [salesStatus, setSalesStatus] = useState('ALL');
  const [salesSearch, setSalesSearch] = useState('');
  const [activeReceipt, setActiveReceipt] = useState(null);

  // Category form
  const [catForm, setCatForm] = useState({ name_en: '', name_km: '' });

  // Settings form
  const [settingsForm, setSettingsForm] = useState(settings);
  const [savingSettings, setSavingSettings] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2800);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [anaRes, prodRes, catRes, saleRes] = await Promise.all([
        apiRequest('/api/analytics/summary'),
        apiRequest('/api/products?includeInactive=1'),
        apiRequest('/api/categories'),
        apiRequest('/api/sales?limit=200'),
      ]);
      setAnalytics(anaRes);
      setProducts(prodRes.products || []);
      setCategories(catRes.categories || []);
      setSales(saleRes.sales || []);
    } catch (err) {
      showToast(err.message || 'Failed to load backend data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadAll();
      setSettingsForm(settings);
    }
  }, [user]);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (prodCategory !== 'all' && p.category_slug !== prodCategory) return false;
      if (prodSearch.trim()) {
        const q = prodSearch.trim().toLowerCase();
        const hay = `${p.name_en} ${p.name_km} ${p.sku} ${p.barcode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, prodCategory, prodSearch]);

  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      if (salesChannel !== 'ALL' && s.channel !== salesChannel) return false;
      if (salesStatus !== 'ALL' && s.status !== salesStatus) return false;
      if (salesSearch.trim()) {
        const q = salesSearch.trim().toLowerCase();
        const hay = `${s.receipt_no} ${s.customer_name} ${s.customer_phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sales, salesChannel, salesStatus, salesSearch]);

  if (!user) {
    return (
      <StaffLoginView
        title="Backend Admin Sign In"
        subtitle="Manage 3168 House inventory, prices, orders, and analytics"
      />
    );
  }

  const isAdmin = user.role === 'ADMIN';

  const openCreateProduct = () => {
    setEditingProd({ isNew: true });
    setNewImageUrlInput('');
    setProdForm({
      ...EMPTY_PRODUCT,
      category_id: categories[0]?.id || '',
    });
  };

  const openEditProduct = (prod) => {
    setEditingProd(prod);
    setNewImageUrlInput('');
    const existingImages =
      Array.isArray(prod.images) && prod.images.length > 0
        ? prod.images
        : prod.image_url
        ? [prod.image_url]
        : [];
    setProdForm({
      sku: prod.sku,
      barcode: prod.barcode || '',
      name_en: prod.name_en,
      name_km: prod.name_km || '',
      category_id: prod.category_id || '',
      description_en: prod.description_en || '',
      description_km: prod.description_km || '',
      price_usd: prod.price_usd,
      cost_usd: prod.cost_usd,
      stock_qty: prod.stock_qty,
      low_stock_threshold: prod.low_stock_threshold,
      variantsText: (prod.variants || []).join(', '),
      image_url: existingImages[0] || '',
      images: existingImages,
      featured: Boolean(prod.featured),
      is_active: Boolean(prod.is_active),
    });
  };

  const handleImageFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingImg(true);
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const res = await apiRequest('/api/upload', {
          method: 'POST',
          body: { dataUrl, filename: file.name },
        });
        if (res.url) uploadedUrls.push(res.url);
      }
      setProdForm((f) => {
        const nextImages = [...(f.images || []), ...uploadedUrls];
        return { ...f, images: nextImages, image_url: nextImages[0] || '' };
      });
      showToast(`Uploaded ${uploadedUrls.length} photo${uploadedUrls.length > 1 ? 's' : ''}`);
    } catch (err) {
      showToast(err.message || 'Upload failed', 'error');
    } finally {
      setUploadingImg(false);
      e.target.value = '';
    }
  };

  const addImageByUrl = () => {
    const url = newImageUrlInput.trim();
    if (!url) return;
    setProdForm((f) => {
      const nextImages = [...(f.images || []), url];
      return { ...f, images: nextImages, image_url: nextImages[0] || '' };
    });
    setNewImageUrlInput('');
  };

  const removeImageAt = (idx) => {
    setProdForm((f) => {
      const nextImages = (f.images || []).filter((_, i) => i !== idx);
      return { ...f, images: nextImages, image_url: nextImages[0] || '' };
    });
  };

  const setAsMainImage = (idx) => {
    setProdForm((f) => {
      const list = [...(f.images || [])];
      const [picked] = list.splice(idx, 1);
      if (!picked) return f;
      const nextImages = [picked, ...list];
      return { ...f, images: nextImages, image_url: nextImages[0] || '' };
    });
  };

  const moveImage = (idx, dir) => {
    setProdForm((f) => {
      const list = [...(f.images || [])];
      const target = idx + dir;
      if (target < 0 || target >= list.length) return f;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...f, images: list, image_url: list[0] || '' };
    });
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSavingProd(true);
    try {
      const cleanImages = (prodForm.images || []).filter(Boolean);
      const payload = {
        ...prodForm,
        images: cleanImages,
        image_url: cleanImages[0] || prodForm.image_url || '',
        price_usd: Number(prodForm.price_usd) || 0,
        cost_usd: Number(prodForm.cost_usd) || 0,
        stock_qty: Math.max(0, Number(prodForm.stock_qty) || 0),
        low_stock_threshold: Math.max(0, Number(prodForm.low_stock_threshold) || 5),
        category_id: prodForm.category_id ? Number(prodForm.category_id) : null,
        variants: prodForm.variantsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editingProd.isNew) {
        await apiRequest('/api/products', { method: 'POST', body: payload });
        showToast('Product created');
      } else {
        await apiRequest(`/api/products/${editingProd.id}`, { method: 'PUT', body: payload });
        showToast('Product updated');
      }
      setEditingProd(null);
      loadAll();
    } catch (err) {
      showToast(err.message || 'Save failed', 'error');
    } finally {
      setSavingProd(false);
    }
  };

  const handleDeleteProduct = async (prod) => {
    if (!window.confirm(`Delete "${prod.name_en}" (${prod.sku})?`)) return;
    try {
      await apiRequest(`/api/products/${prod.id}`, { method: 'DELETE' });
      showToast('Product deleted');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error');
    }
  };

  const handleRestock = async (e) => {
    e.preventDefault();
    if (!restockTarget) return;
    try {
      await apiRequest(`/api/products/${restockTarget.id}/restock`, {
        method: 'POST',
        body: { qty: Number(restockQty), reason: restockReason },
      });
      showToast(`Restocked ${restockTarget.sku} (+${restockQty})`);
      setRestockTarget(null);
      loadAll();
    } catch (err) {
      showToast(err.message || 'Restock failed', 'error');
    }
  };

  const quickRestock = async (prod, qty = 10) => {
    try {
      await apiRequest(`/api/products/${prod.id}/restock`, {
        method: 'POST',
        body: { qty, reason: 'QUICK_RESTOCK' },
      });
      showToast(`Added +${qty} to ${prod.sku}`);
      loadAll();
    } catch (err) {
      showToast(err.message || 'Restock failed', 'error');
    }
  };

  const handleStatusChange = async (saleId, status) => {
    try {
      await apiRequest(`/api/sales/${saleId}/status`, {
        method: 'PATCH',
        body: { status },
      });
      showToast(`Order updated to ${status}`);
      loadAll();
    } catch (err) {
      showToast(err.message || 'Status update failed', 'error');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!catForm.name_en.trim()) return;
    try {
      await apiRequest('/api/categories', { method: 'POST', body: catForm });
      setCatForm({ name_en: '', name_km: '' });
      showToast('Category added');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Failed to create category', 'error');
    }
  };

  const handleDeleteCategory = async (cat) => {
    if (!window.confirm(`Delete category "${cat.name_en}"?`)) return;
    try {
      await apiRequest(`/api/categories/${cat.id}`, { method: 'DELETE' });
      showToast('Category deleted');
      loadAll();
    } catch (err) {
      showToast(err.message || 'Delete failed', 'error');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiRequest('/api/settings', { method: 'PUT', body: settingsForm });
      await refreshSettings();
      showToast('Store settings saved');
    } catch (err) {
      showToast(err.message || 'Failed to save settings', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
    { id: 'inventory', label: `Inventory (${products.length})`, icon: Package },
    { id: 'orders', label: `Orders & POS (${sales.length})`, icon: Receipt },
    { id: 'categories', label: 'Categories', icon: Tags },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  const maxDailyRev = Math.max(
    1,
    ...(analytics?.dailySales || []).map((d) => Number(d.revenue_usd) || 0)
  );

  return (
    <div className="min-h-screen flex bg-[#FAF7F2] text-stone-900">
      {/* Sidebar */}
      <aside className="w-60 bg-[#1C1917] text-stone-300 flex flex-col shrink-0 hidden md:flex">
        <div className="p-5 border-b border-stone-800">
          <div className="font-display text-lg font-bold text-white">{settings.store_name}</div>
          <div className="text-[11px] text-[#E5C199] mt-0.5">Backend Management System</div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#C89B6E] text-[#1C1917]'
                    : 'text-stone-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-stone-800 space-y-1.5">
          <Link
            to="/pos"
            className="w-full px-3.5 py-2 rounded-xl bg-emerald-700/25 border border-emerald-500/30 text-emerald-200 hover:bg-emerald-700/40 text-xs font-semibold flex items-center gap-2 transition"
          >
            <Monitor className="w-4 h-4" /> Open POS Terminal
          </Link>
          <Link
            to="/"
            className="w-full px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-stone-300 text-xs font-semibold flex items-center gap-2 transition"
          >
            <Store className="w-4 h-4" /> View Storefront
          </Link>
          <button
            onClick={logout}
            className="w-full px-3.5 py-2 rounded-xl text-rose-300 hover:bg-rose-500/20 text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out ({user.username})
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 bg-white border-b border-stone-200 px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <h1 className="font-bold text-base capitalize">{tab}</h1>
            {!isAdmin && (
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold">
                Cashier View (Read-Only Settings/Catalog)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadAll}
              className="px-3 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <Link
              to="/pos"
              className="md:hidden px-3 py-1.5 rounded-lg bg-[#1C1917] text-white text-xs font-semibold"
            >
              POS
            </Link>
            <Link
              to="/"
              className="md:hidden px-3 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold"
            >
              Store
            </Link>
            <button
              onClick={logout}
              className="md:hidden p-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Mobile Tab Strip */}
        <div className="md:hidden flex gap-1.5 p-2 bg-white border-b border-stone-200 overflow-x-auto no-scrollbar sticky top-14 z-10">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
                tab === item.id ? 'bg-[#1C1917] text-white' : 'bg-stone-100 text-stone-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Toast */}
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2 ${
              toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-700 text-white'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {toast.msg}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* TAB 1: DASHBOARD */}
          {tab === 'dashboard' && analytics && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                    <span>Today’s Revenue</span>
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-2xl font-bold mt-2">{formatUsd(analytics.today.revenue_usd)}</div>
                  <div className="text-xs text-stone-500 mt-0.5">
                    {formatKhr(analytics.today.revenue_usd, exchangeRate)} • {analytics.today.orders} orders
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                    <span>Total Revenue</span>
                    <Receipt className="w-4 h-4 text-[#A67B4E]" />
                  </div>
                  <div className="text-2xl font-bold mt-2">{formatUsd(analytics.overall.revenue_usd)}</div>
                  <div className="text-xs text-stone-500 mt-0.5">{analytics.overall.orders} completed/active sales</div>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                    <span>Pending Online Orders</span>
                    <ShoppingBag className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-bold mt-2">{analytics.pendingOnline}</div>
                  <button
                    onClick={() => {
                      setSalesChannel('ONLINE');
                      setTab('orders');
                    }}
                    className="text-xs text-[#A67B4E] hover:underline mt-0.5 font-semibold cursor-pointer"
                  >
                    Manage online orders →
                  </button>
                </div>

                <div className="bg-white rounded-2xl p-5 border border-stone-200/80 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                    <span>Inventory Retail Value</span>
                    <Package className="w-4 h-4 text-stone-600" />
                  </div>
                  <div className="text-2xl font-bold mt-2">{formatUsd(analytics.inventory.inventory_retail_usd)}</div>
                  <div className="text-xs text-stone-500 mt-0.5">
                    {analytics.inventory.total_products} SKUs • {analytics.inventory.total_units} units in stock
                  </div>
                </div>
              </div>

              <div className="grid lg:grid-cols-12 gap-5">
                {/* 7-Day Revenue Chart */}
                <div className="lg:col-span-7 bg-white rounded-2xl p-5 border border-stone-200/80">
                  <h2 className="font-bold text-sm mb-4">Recent Daily Revenue (USD)</h2>
                  {analytics.dailySales.length === 0 ? (
                    <div className="py-12 text-center text-xs text-stone-400">No sales recorded yet</div>
                  ) : (
                    <div className="h-52 flex items-end gap-3 pt-4">
                      {analytics.dailySales.map((d) => {
                        const pct = Math.max(8, Math.round((Number(d.revenue_usd) / maxDailyRev) * 100));
                        return (
                          <div key={d.day} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                            <div className="text-[11px] font-bold text-stone-700">{formatUsd(d.revenue_usd)}</div>
                            <div
                              style={{ height: `${pct}%` }}
                              className="w-full max-w-[48px] rounded-t-xl bg-gradient-to-t from-[#1C1917] to-[#C89B6E] transition-all"
                              title={`${d.day}: ${formatUsd(d.revenue_usd)} (${d.orders} orders)`}
                            />
                            <div className="text-[10px] text-stone-500 font-medium">{d.day.slice(5)}</div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Channel & Payment Breakdown */}
                <div className="lg:col-span-5 bg-white rounded-2xl p-5 border border-stone-200/80 space-y-5">
                  <div>
                    <h2 className="font-bold text-sm mb-3">Sales by Channel</h2>
                    <div className="space-y-2.5">
                      {analytics.channelBreakdown.map((c) => (
                        <div key={c.channel} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-stone-50">
                          <span className="font-bold">{c.channel === 'POS' ? 'In-Store POS' : 'Online Website'}</span>
                          <span>
                            <strong>{formatUsd(c.revenue_usd)}</strong> ({c.orders} orders)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h2 className="font-bold text-sm mb-3">Payment Methods</h2>
                    <div className="grid grid-cols-2 gap-2">
                      {analytics.paymentBreakdown.map((p) => (
                        <div key={p.payment_method} className="p-2.5 rounded-xl border border-stone-200 text-xs">
                          <div className="text-stone-500 font-semibold">{p.payment_method}</div>
                          <div className="font-bold text-sm mt-0.5">{formatUsd(p.revenue_usd)}</div>
                          <div className="text-[10px] text-stone-400">{p.orders} txns</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid lg:grid-cols-12 gap-5">
                {/* Low Stock Alerts */}
                <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-stone-200/80">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-bold text-sm flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      Low Stock Alerts ({analytics.lowStockProducts.length})
                    </h2>
                  </div>
                  {analytics.lowStockProducts.length === 0 ? (
                    <div className="py-8 text-center text-xs text-emerald-700 bg-emerald-50 rounded-xl">
                      All products are healthy and above low-stock thresholds.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {analytics.lowStockProducts.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/70"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img src={p.image_url} alt={p.name_en} className="w-9 h-9 rounded-lg object-cover shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">{p.name_en}</div>
                              <div className="text-[11px] text-stone-500">
                                {p.sku} • Stock: <strong className="text-rose-600">{p.stock_qty}</strong> (min {p.low_stock_threshold})
                              </div>
                            </div>
                          </div>
                          {isAdmin && (
                            <button
                              onClick={() => quickRestock(p, 10)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#1C1917] text-white text-[11px] font-semibold shrink-0 hover:bg-stone-800 cursor-pointer"
                            >
                              +10 Stock
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Top Selling Products */}
                <div className="lg:col-span-6 bg-white rounded-2xl p-5 border border-stone-200/80">
                  <h2 className="font-bold text-sm mb-3">Top Selling Products</h2>
                  <div className="divide-y divide-stone-100">
                    {analytics.topProducts.map((tp, idx) => (
                      <div key={tp.sku} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-stone-100 text-stone-600 font-bold flex items-center justify-center text-[10px]">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{tp.product_name}</div>
                            <div className="text-[10px] text-stone-500">{tp.sku} • {tp.units_sold} sold</div>
                          </div>
                        </div>
                        <span className="font-bold text-stone-900">{formatUsd(tp.revenue_usd)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: INVENTORY */}
          {tab === 'inventory' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-sm">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={prodSearch}
                      onChange={(e) => setProdSearch(e.target.value)}
                      placeholder="Search SKU, barcode, or product name..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-stone-200 text-xs outline-none focus:border-[#C89B6E]"
                    />
                  </div>
                  <select
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs font-semibold outline-none"
                  >
                    <option value="all">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name_en}
                      </option>
                    ))}
                  </select>
                </div>

                {isAdmin && (
                  <button
                    onClick={openCreateProduct}
                    className="px-4 py-2 rounded-xl bg-[#1C1917] hover:bg-stone-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Add Product
                  </button>
                )}
              </div>

              {/* Mobile Card View for Inventory */}
              <div className="md:hidden space-y-2.5">
                {filteredProducts.map((p) => {
                  const margin =
                    p.price_usd > 0 ? Math.round(((p.price_usd - p.cost_usd) / p.price_usd) * 100) : 0;
                  const low = p.stock_qty <= p.low_stock_threshold;
                  return (
                    <div
                      key={p.id}
                      className="bg-white rounded-2xl border border-stone-200/80 p-3.5 shadow-2xs space-y-3"
                    >
                      <div className="flex gap-3">
                        <div className="relative shrink-0">
                          <img
                            src={p.image_url || '/images/products/hero-store.jpg'}
                            alt={p.name_en}
                            className="w-16 h-16 rounded-xl object-cover bg-stone-100"
                          />
                          {p.images?.length > 1 && (
                            <span className="absolute -bottom-1 -right-1 px-1.5 rounded bg-[#1C1917] text-[#E5C199] text-[10px] font-bold">
                              +{p.images.length - 1}
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-mono text-[11px] font-semibold text-[#A67B4E]">{p.sku}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                p.stock_qty <= 0
                                  ? 'bg-rose-100 text-rose-700'
                                  : low
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              Stock: {p.stock_qty}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-stone-900 leading-snug line-clamp-2 mt-0.5">
                            {p.name_en}
                          </div>
                          {p.name_km && (
                            <div className="text-[11px] text-stone-500 font-khmer truncate">{p.name_km}</div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2.5 border-t border-stone-100">
                        <div>
                          <div className="text-sm font-bold text-stone-900">
                            {formatUsd(p.price_usd)}{' '}
                            <span className="text-[11px] font-normal text-stone-500">
                              ({formatKhr(p.price_usd, exchangeRate)})
                            </span>
                          </div>
                          <div className="text-[11px] text-emerald-700 font-medium">
                            Cost {formatUsd(p.cost_usd)} • {margin}% margin
                          </div>
                        </div>

                        {isAdmin && (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                setRestockTarget(p);
                                setRestockQty(10);
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <PackagePlus className="w-3.5 h-3.5" /> +Stock
                            </button>
                            <button
                              onClick={() => openEditProduct(p)}
                              className="p-2 rounded-xl bg-stone-100 text-stone-700 cursor-pointer"
                              aria-label="Edit"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteProduct(p)}
                              className="p-2 rounded-xl bg-rose-50 text-rose-600 cursor-pointer"
                              aria-label="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View for Inventory */}
              <div className="hidden md:block bg-white rounded-2xl border border-stone-200/80 overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-4">Product</th>
                        <th className="py-3 px-3">SKU / Category</th>
                        <th className="py-3 px-3 text-right">Retail Price</th>
                        <th className="py-3 px-3 text-right">Cost / Margin</th>
                        <th className="py-3 px-3 text-center">Stock</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {filteredProducts.map((p) => {
                        const margin =
                          p.price_usd > 0 ? Math.round(((p.price_usd - p.cost_usd) / p.price_usd) * 100) : 0;
                        const low = p.stock_qty <= p.low_stock_threshold;
                        return (
                          <tr key={p.id} className="hover:bg-stone-50/70">
                            <td className="py-2.5 px-4">
                              <div className="flex items-center gap-3">
                                <div className="relative shrink-0">
                                  <img
                                    src={p.image_url || '/images/products/hero-store.jpg'}
                                    alt={p.name_en}
                                    className="w-10 h-10 rounded-lg object-cover bg-stone-100"
                                  />
                                  {p.images?.length > 1 && (
                                    <span className="absolute -bottom-1 -right-1 px-1 rounded bg-[#1C1917] text-[#E5C199] text-[9px] font-bold">
                                      +{p.images.length - 1}
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0 max-w-xs">
                                  <div className="font-semibold text-stone-900 truncate">{p.name_en}</div>
                                  <div className="text-[11px] text-stone-500 font-khmer truncate">{p.name_km}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div className="font-mono font-semibold text-stone-700">{p.sku}</div>
                              <div className="text-[11px] text-stone-500">{p.category_name_en || 'Uncategorized'}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="font-bold text-stone-900">{formatUsd(p.price_usd)}</div>
                              <div className="text-[10px] text-stone-500">{formatKhr(p.price_usd, exchangeRate)}</div>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="text-stone-700">{formatUsd(p.cost_usd)}</div>
                              <div className="text-[10px] text-emerald-700 font-semibold">{margin}% margin</div>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                  p.stock_qty <= 0
                                    ? 'bg-rose-100 text-rose-700'
                                    : low
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {p.stock_qty}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              {isAdmin ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    onClick={() => {
                                      setRestockTarget(p);
                                      setRestockQty(10);
                                    }}
                                    className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                    title="Restock"
                                  >
                                    <PackagePlus className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => openEditProduct(p)}
                                    className="p-1.5 rounded-lg text-stone-600 hover:bg-stone-100 cursor-pointer"
                                    title="Edit"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteProduct(p)}
                                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    title="Delete"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[10px] text-stone-400">View only</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: ORDERS & POS SALES */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={salesSearch}
                    onChange={(e) => setSalesSearch(e.target.value)}
                    placeholder="Search receipt #, customer, or phone..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-stone-200 text-xs outline-none focus:border-[#C89B6E]"
                  />
                </div>
                <select
                  value={salesChannel}
                  onChange={(e) => setSalesChannel(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs font-semibold"
                >
                  <option value="ALL">All Channels</option>
                  <option value="POS">POS In-Store</option>
                  <option value="ONLINE">Online Website</option>
                </select>
                <select
                  value={salesStatus}
                  onChange={(e) => setSalesStatus(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs font-semibold"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PENDING">Pending</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="SHIPPED">Shipped</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              {/* Mobile Card View for Orders */}
              <div className="md:hidden space-y-2.5">
                {filteredSales.map((s) => (
                  <div key={s.id} className="bg-white rounded-2xl border border-stone-200/80 p-3.5 shadow-2xs space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono font-bold text-xs text-stone-900">{s.receipt_no}</div>
                        <div className="text-[11px] text-stone-500">{formatDateTime(s.created_at)}</div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          s.channel === 'POS' ? 'bg-stone-900 text-[#E5C199]' : 'bg-sky-100 text-sky-800'
                        }`}
                      >
                        {s.channel} • {s.payment_method}
                      </span>
                    </div>

                    <div className="text-xs">
                      <div className="font-semibold text-stone-900">{s.customer_name}</div>
                      {s.customer_phone && <div className="text-stone-500">{s.customer_phone}</div>}
                      {s.customer_address && <div className="text-[11px] text-stone-400">{s.customer_address}</div>}
                      <div className="text-[11px] text-stone-500 mt-1">
                        {s.items?.map((i) => `${i.qty}× ${i.product_name}`).join(', ')}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-stone-100">
                      <div>
                        <div className="text-sm font-bold text-stone-900">{formatUsd(s.total_usd)}</div>
                        <div className="text-[10px] text-stone-500">{formatKhrDirect(s.total_khr)}</div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={s.status}
                          onChange={(e) => handleStatusChange(s.id, e.target.value)}
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border outline-none ${
                            s.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : s.status === 'CANCELLED'
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="CONFIRMED">CONFIRMED</option>
                          <option value="SHIPPED">SHIPPED</option>
                          <option value="COMPLETED">COMPLETED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                        <button
                          onClick={() => setActiveReceipt(s)}
                          className="p-2 rounded-lg border border-stone-200 bg-stone-50 text-stone-700 cursor-pointer"
                          aria-label="Print receipt"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View for Orders */}
              <div className="hidden md:block bg-white rounded-2xl border border-stone-200/80 overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase text-[10px]">
                      <tr>
                        <th className="py-3 px-4">Receipt &amp; Date</th>
                        <th className="py-3 px-3">Channel</th>
                        <th className="py-3 px-3">Customer</th>
                        <th className="py-3 px-3">Items</th>
                        <th className="py-3 px-3 text-right">Total</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-4 text-right">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {filteredSales.map((s) => (
                        <tr key={s.id} className="hover:bg-stone-50/70">
                          <td className="py-3 px-4">
                            <div className="font-mono font-bold text-stone-900">{s.receipt_no}</div>
                            <div className="text-[11px] text-stone-500">{formatDateTime(s.created_at)}</div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                s.channel === 'POS'
                                  ? 'bg-stone-900 text-[#E5C199]'
                                  : 'bg-sky-100 text-sky-800'
                              }`}
                            >
                              {s.channel}
                            </span>
                            <div className="text-[10px] text-stone-500 mt-0.5">{s.payment_method}</div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold">{s.customer_name}</div>
                            {s.customer_phone && <div className="text-[11px] text-stone-500">{s.customer_phone}</div>}
                            {s.customer_address && (
                              <div className="text-[10px] text-stone-400 truncate max-w-[180px]">{s.customer_address}</div>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold">{s.items?.reduce((acc, i) => acc + i.qty, 0) || 0} pcs</div>
                            <div className="text-[10px] text-stone-500 truncate max-w-[180px]">
                              {s.items?.map((i) => `${i.qty}× ${i.product_name}`).join(', ')}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="font-bold text-stone-900">{formatUsd(s.total_usd)}</div>
                            <div className="text-[10px] text-stone-500">{formatKhrDirect(s.total_khr)}</div>
                          </td>
                          <td className="py-3 px-3">
                            <select
                              value={s.status}
                              onChange={(e) => handleStatusChange(s.id, e.target.value)}
                              className={`px-2 py-1 rounded-lg text-[11px] font-bold border outline-none cursor-pointer ${
                                s.status === 'COMPLETED'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : s.status === 'CANCELLED'
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}
                            >
                              <option value="PENDING">PENDING</option>
                              <option value="CONFIRMED">CONFIRMED</option>
                              <option value="SHIPPED">SHIPPED</option>
                              <option value="COMPLETED">COMPLETED</option>
                              <option value="CANCELLED">CANCELLED (Restock)</option>
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              onClick={() => setActiveReceipt(s)}
                              className="px-2.5 py-1.5 rounded-lg border border-stone-200 hover:bg-stone-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" /> Print
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CATEGORIES */}
          {tab === 'categories' && (
            <div className="grid md:grid-cols-12 gap-5">
              <div className="md:col-span-7 bg-white rounded-2xl border border-stone-200/80 p-5">
                <h2 className="font-bold text-sm mb-3">Product Categories ({categories.length})</h2>
                <div className="divide-y divide-stone-100">
                  {categories.map((c) => (
                    <div key={c.id} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold">{c.name_en}</div>
                        <div className="text-xs text-stone-500 font-khmer">
                          {c.name_km} • <span className="font-mono text-[11px]">{c.slug}</span> ({c.product_count} items)
                        </div>
                      </div>
                      {isAdmin && (
                        <button
                          onClick={() => handleDeleteCategory(c)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {isAdmin && (
                <div className="md:col-span-5 bg-white rounded-2xl border border-stone-200/80 p-5 h-fit">
                  <h2 className="font-bold text-sm mb-3">Add New Category</h2>
                  <form onSubmit={handleCreateCategory} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">Category Name (English) *</label>
                      <input
                        required
                        value={catForm.name_en}
                        onChange={(e) => setCatForm({ ...catForm, name_en: e.target.value })}
                        placeholder="e.g. Skincare & Serums"
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs outline-none focus:border-[#C89B6E]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-stone-600 mb-1">Category Name (Khmer)</label>
                      <input
                        value={catForm.name_km}
                        onChange={(e) => setCatForm({ ...catForm, name_km: e.target.value })}
                        placeholder="e.g. គ្រឿងថែរក្សាស្បែក"
                        className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-khmer outline-none focus:border-[#C89B6E]"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-[#1C1917] hover:bg-stone-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      Create Category
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: SETTINGS */}
          {tab === 'settings' && (
            <div className="max-w-2xl bg-white rounded-2xl border border-stone-200/80 p-6">
              <h2 className="font-bold text-base mb-4">Store &amp; POS Settings</h2>
              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">Store Name</label>
                    <input
                      disabled={!isAdmin}
                      value={settingsForm.store_name || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, store_name: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:border-[#C89B6E] disabled:bg-stone-50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">Telegram / Phone</label>
                    <input
                      disabled={!isAdmin}
                      value={settingsForm.telegram || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, telegram: e.target.value, phone: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:border-[#C89B6E] disabled:bg-stone-50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Khmer Tagline</label>
                  <input
                    disabled={!isAdmin}
                    value={settingsForm.store_subtitle_km || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, store_subtitle_km: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm font-khmer outline-none focus:border-[#C89B6E] disabled:bg-stone-50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Store Address</label>
                  <input
                    disabled={!isAdmin}
                    value={settingsForm.address || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:border-[#C89B6E] disabled:bg-stone-50"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">USD → KHR Exchange Rate</label>
                    <input
                      type="number"
                      disabled={!isAdmin}
                      value={settingsForm.exchange_rate || '4100'}
                      onChange={(e) => setSettingsForm({ ...settingsForm, exchange_rate: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:border-[#C89B6E] disabled:bg-stone-50"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-600 mb-1">Tax Rate (%)</label>
                    <input
                      type="number"
                      step="0.1"
                      disabled={!isAdmin}
                      value={settingsForm.tax_rate || '0'}
                      onChange={(e) => setSettingsForm({ ...settingsForm, tax_rate: e.target.value })}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:border-[#C89B6E] disabled:bg-stone-50"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">Thermal Receipt Footer</label>
                  <input
                    disabled={!isAdmin}
                    value={settingsForm.receipt_footer || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, receipt_footer: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:border-[#C89B6E] disabled:bg-stone-50"
                  />
                </div>

                {isAdmin && (
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-6 py-2.5 rounded-xl bg-[#1C1917] hover:bg-stone-800 text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {savingSettings ? 'Saving...' : 'Save Settings'}
                  </button>
                )}
              </form>
            </div>
          )}
        </main>
      </div>

      {/* Add / Edit Product Modal */}
      {editingProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-stone-200">
            <div className="px-6 py-4 bg-[#1C1917] text-white flex items-center justify-between">
              <h3 className="font-bold text-base">
                {editingProd.isNew ? 'Add New Cosmetic Product' : `Edit Product — ${editingProd.sku}`}
              </h3>
              <button onClick={() => setEditingProd(null)} className="p-1.5 rounded-lg hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 overflow-y-auto space-y-4 text-xs">
              {/* Multi-Photo Gallery Manager */}
              <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-stone-800 flex items-center gap-1.5">
                      <Images className="w-4 h-4 text-[#A67B4E]" />
                      Product Photos ({(prodForm.images || []).length})
                    </div>
                    <div className="text-[11px] text-stone-500 font-khmer">
                      អាចជ្រើសរើសរូបថតច្រើនសន្លឹកក្នុងពេលតែមួយ (រូបទី ១ ជារូបគម្រប)
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1C1917] hover:bg-stone-800 text-white font-semibold cursor-pointer transition">
                    <Upload className="w-3.5 h-3.5 text-[#E5C199]" />
                    <span>{uploadingImg ? 'Uploading...' : 'Upload Multiple Photos'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageFiles}
                      className="hidden"
                    />
                  </label>
                </div>

                {(prodForm.images || []).length > 0 ? (
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                    {prodForm.images.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className={`relative group rounded-xl overflow-hidden border-2 bg-white ${
                          idx === 0 ? 'border-[#C89B6E]' : 'border-stone-200'
                        }`}
                      >
                        <div className="aspect-square bg-stone-100">
                          <img src={imgUrl} alt={`Photo ${idx + 1}`} className="w-full h-full object-cover" />
                        </div>
                        {idx === 0 && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#1C1917]/90 text-[#E5C199] text-[9px] font-bold">
                            Main
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeImageAt(idx)}
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white opacity-90 hover:opacity-100 cursor-pointer"
                          title="Remove photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <div className="flex items-center justify-between px-1 py-1 bg-stone-50 border-t border-stone-200">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveImage(idx, -1)}
                            className="p-0.5 rounded hover:bg-stone-200 disabled:opacity-30 cursor-pointer"
                            title="Move left"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          {idx !== 0 ? (
                            <button
                              type="button"
                              onClick={() => setAsMainImage(idx)}
                              className="text-[9px] font-bold text-[#A67B4E] hover:underline flex items-center gap-0.5 cursor-pointer"
                              title="Set as main cover"
                            >
                              <Star className="w-2.5 h-2.5" /> Cover
                            </button>
                          ) : (
                            <span className="text-[9px] font-semibold text-stone-400">#1</span>
                          )}
                          <button
                            type="button"
                            disabled={idx === prodForm.images.length - 1}
                            onClick={() => moveImage(idx, 1)}
                            className="p-0.5 rounded hover:bg-stone-200 disabled:opacity-30 cursor-pointer"
                            title="Move right"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-5 text-center text-stone-400 border border-dashed border-stone-300 rounded-xl bg-white">
                    No photos yet. Click <strong>Upload Multiple Photos</strong> above to add 1 or more angles.
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    value={newImageUrlInput}
                    onChange={(e) => setNewImageUrlInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addImageByUrl();
                      }
                    }}
                    placeholder="Or paste an image URL/path and click Add..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-stone-200 bg-white outline-none focus:border-[#C89B6E]"
                  />
                  <button
                    type="button"
                    onClick={addImageByUrl}
                    className="px-3 py-1.5 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold cursor-pointer"
                  >
                    + Add URL
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">SKU *</label>
                  <input
                    required
                    value={prodForm.sku}
                    onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                    placeholder="3168-NEW01"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-[#C89B6E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Barcode</label>
                  <input
                    value={prodForm.barcode}
                    onChange={(e) => setProdForm({ ...prodForm, barcode: e.target.value })}
                    placeholder="8853168..."
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-[#C89B6E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Category</label>
                  <select
                    value={prodForm.category_id}
                    onChange={(e) => setProdForm({ ...prodForm, category_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-[#C89B6E]"
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name_en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Product Name (English) *</label>
                  <input
                    required
                    value={prodForm.name_en}
                    onChange={(e) => setProdForm({ ...prodForm, name_en: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-[#C89B6E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Product Name (Khmer)</label>
                  <input
                    value={prodForm.name_km}
                    onChange={(e) => setProdForm({ ...prodForm, name_km: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-khmer outline-none focus:border-[#C89B6E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Retail Price ($) *</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={prodForm.price_usd}
                    onChange={(e) => setProdForm({ ...prodForm, price_usd: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-[#C89B6E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Cost Price ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={prodForm.cost_usd}
                    onChange={(e) => setProdForm({ ...prodForm, cost_usd: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-[#C89B6E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Stock Qty</label>
                  <input
                    type="number"
                    min="0"
                    value={prodForm.stock_qty}
                    onChange={(e) => setProdForm({ ...prodForm, stock_qty: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-[#C89B6E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Low Stock Alert</label>
                  <input
                    type="number"
                    min="0"
                    value={prodForm.low_stock_threshold}
                    onChange={(e) => setProdForm({ ...prodForm, low_stock_threshold: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-[#C89B6E]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-600 mb-1">
                  Variants / Colors / Sizes (comma-separated)
                </label>
                <input
                  value={prodForm.variantsText}
                  onChange={(e) => setProdForm({ ...prodForm, variantsText: e.target.value })}
                  placeholder="e.g. Black, Blush Pink, Lavender"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-[#C89B6E]"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Description (English)</label>
                  <textarea
                    rows={2}
                    value={prodForm.description_en}
                    onChange={(e) => setProdForm({ ...prodForm, description_en: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 outline-none focus:border-[#C89B6E]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Description (Khmer)</label>
                  <textarea
                    rows={2}
                    value={prodForm.description_km}
                    onChange={(e) => setProdForm({ ...prodForm, description_km: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-khmer outline-none focus:border-[#C89B6E]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.featured}
                    onChange={(e) => setProdForm({ ...prodForm, featured: e.target.checked })}
                  />
                  Featured Bestseller
                </label>
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prodForm.is_active}
                    onChange={(e) => setProdForm({ ...prodForm, is_active: e.target.checked })}
                  />
                  Active on Storefront &amp; POS
                </label>
              </div>

              <div className="pt-3 border-t border-stone-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProd(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProd}
                  className="px-5 py-2 rounded-xl bg-[#1C1917] hover:bg-stone-800 text-white font-semibold cursor-pointer disabled:opacity-60"
                >
                  {savingProd ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Restock Modal */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-stone-200">
            <h3 className="font-bold text-sm">Restock — {restockTarget.sku}</h3>
            <p className="text-xs text-stone-500 mt-0.5">
              {restockTarget.name_en} (Current stock: <strong>{restockTarget.stock_qty}</strong>)
            </p>
            <form onSubmit={handleRestock} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Quantity to Add</label>
                <input
                  type="number"
                  required
                  value={restockQty}
                  onChange={(e) => setRestockQty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:border-[#C89B6E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Reason / Note</label>
                <input
                  value={restockReason}
                  onChange={(e) => setRestockReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs outline-none focus:border-[#C89B6E]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="px-3.5 py-2 rounded-xl bg-stone-100 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Restock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {activeReceipt && (
        <ReceiptModal sale={activeReceipt} items={activeReceipt.items} onClose={() => setActiveReceipt(null)} />
      )}
    </div>
  );
}
