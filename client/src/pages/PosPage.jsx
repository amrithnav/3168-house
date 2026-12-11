import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Barcode,
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  PauseCircle,
  PlayCircle,
  CreditCard,
  Banknote,
  QrCode,
  Smartphone,
  Store,
  LayoutDashboard,
  LogOut,
  Globe,
  CheckCircle2,
  X,
  RefreshCw,
} from 'lucide-react';
import { apiRequest, formatKhr, formatUsd } from '../lib/api';
import { useApp } from '../context/AppContext';
import StaffLoginView from '../components/StaffLoginView';
import ReceiptModal from '../components/ReceiptModal';

export default function PosPage() {
  const { user, logout, lang, toggleLang, t, settings, exchangeRate } = useApp();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const searchRef = useRef(null);

  const [cart, setCart] = useState([]);
  const [heldCarts, setHeldCarts] = useState([]);
  const [showHeldModal, setShowHeldModal] = useState(false);

  const [variantPicker, setVariantPicker] = useState(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountType, setDiscountType] = useState('usd'); // 'usd' | 'pct'
  const [discountValue, setDiscountValue] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [cashTendered, setCashTendered] = useState('');
  const [notes, setNotes] = useState('');

  const [processing, setProcessing] = useState(false);
  const [toast, setToast] = useState(null);
  const [receiptData, setReceiptData] = useState(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2600);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [catRes, prodRes] = await Promise.all([
        apiRequest('/api/categories'),
        apiRequest('/api/products'),
      ]);
      setCategories(catRes.categories || []);
      setProducts(prodRes.products || []);
    } catch (err) {
      showToast(err.message || 'Failed to load catalog', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) loadData();
  }, [user]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (activeCategory !== 'all' && p.category_slug !== activeCategory) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${p.name_en} ${p.name_km} ${p.sku} ${p.barcode || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, activeCategory, search]);

  if (!user) {
    return (
      <StaffLoginView
        title="POS Terminal Sign In"
        subtitle="Sign in as Admin or Cashier to start ringing up sales"
      />
    );
  }

  const addProductToCart = (prod, variant = '') => {
    if (prod.stock_qty <= 0) {
      showToast(`${prod.name_en} is out of stock`, 'error');
      return;
    }
    const chosenVariant = variant || prod.variants?.[0] || '';
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product_id === prod.id && i.variant === chosenVariant);
      if (idx >= 0) {
        const currentQty = prev[idx].qty;
        if (currentQty >= prod.stock_qty) {
          showToast(`Max stock reached (${prod.stock_qty})`, 'error');
          return prev;
        }
        const next = [...prev];
        next[idx] = { ...next[idx], qty: currentQty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          product_id: prod.id,
          sku: prod.sku,
          name_en: prod.name_en,
          name_km: prod.name_km,
          price_usd: prod.price_usd,
          stock_qty: prod.stock_qty,
          image_url: prod.image_url,
          variant: chosenVariant,
          qty: 1,
        },
      ];
    });
    setVariantPicker(null);
  };

  const handleTileClick = (prod) => {
    if (prod.stock_qty <= 0) {
      showToast('Item out of stock', 'error');
      return;
    }
    if (prod.variants && prod.variants.length > 1) {
      setVariantPicker(prod);
    } else {
      addProductToCart(prod, prod.variants?.[0] || '');
    }
  };

  const handleScanEnter = (e) => {
    if (e.key !== 'Enter') return;
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exact = products.find(
      (p) => p.sku.toLowerCase() === q || (p.barcode && p.barcode.toLowerCase() === q)
    );
    if (exact) {
      addProductToCart(exact, exact.variants?.[0] || '');
      showToast(`Added ${exact.sku} — ${exact.name_en}`);
      setSearch('');
    }
  };

  const updateQty = (idx, delta) => {
    setCart((prev) => {
      const next = [...prev];
      const item = next[idx];
      if (!item) return prev;
      const qty = item.qty + delta;
      if (qty <= 0) {
        next.splice(idx, 1);
      } else if (qty <= item.stock_qty) {
        next[idx] = { ...item, qty };
      } else {
        showToast(`Only ${item.stock_qty} in stock`, 'error');
      }
      return next;
    });
  };

  const holdCurrentCart = () => {
    if (cart.length === 0) return;
    setHeldCarts((prev) => [
      {
        id: Date.now(),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        customerName: customerName || 'Walk-in Customer',
        items: cart,
      },
      ...prev,
    ]);
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
    setDiscountValue('');
    showToast('Order placed on hold');
  };

  const recallHeldCart = (held) => {
    setCart(held.items);
    setCustomerName(held.customerName === 'Walk-in Customer' ? '' : held.customerName);
    setHeldCarts((prev) => prev.filter((h) => h.id !== held.id));
    setShowHeldModal(false);
    showToast('Held order restored');
  };

  const subtotal = Number(cart.reduce((s, i) => s + i.price_usd * i.qty, 0).toFixed(2));
  const rawDiscount = Math.max(0, Number(discountValue) || 0);
  const discountUsd =
    discountType === 'pct'
      ? Math.min(subtotal, Number(((subtotal * Math.min(100, rawDiscount)) / 100).toFixed(2)))
      : Math.min(subtotal, rawDiscount);
  const taxRate = Number(settings.tax_rate) || 0;
  const taxable = Math.max(0, subtotal - discountUsd);
  const taxUsd = Number(((taxable * taxRate) / 100).toFixed(2));
  const totalUsd = Number((taxable + taxUsd).toFixed(2));
  const tenderedNum = paymentMethod === 'CASH' ? Number(cashTendered) || 0 : totalUsd;
  const changeUsd = paymentMethod === 'CASH' ? Math.max(0, Number((tenderedNum - totalUsd).toFixed(2))) : 0;

  const handleCompleteSale = async () => {
    if (cart.length === 0) return;
    if (paymentMethod === 'CASH' && cashTendered !== '' && tenderedNum < totalUsd) {
      showToast('Cash tendered is less than total amount', 'error');
      return;
    }

    setProcessing(true);
    try {
      const res = await apiRequest('/api/sales', {
        method: 'POST',
        body: {
          customer_name: customerName.trim() || 'Walk-in Customer',
          customer_phone: customerPhone.trim(),
          discount_usd: discountType === 'usd' ? discountUsd : 0,
          discount_percent: discountType === 'pct' ? Math.min(100, rawDiscount) : 0,
          payment_method: paymentMethod,
          amount_tendered_usd: paymentMethod === 'CASH' ? (cashTendered === '' ? totalUsd : tenderedNum) : totalUsd,
          notes,
          items: cart.map((i) => ({
            product_id: i.product_id,
            variant: i.variant,
            qty: i.qty,
            unit_price_usd: i.price_usd,
          })),
        },
      });
      setReceiptData(res);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscountValue('');
      setCashTendered('');
      setNotes('');
      setMobileCartOpen(false);
      loadData();
      searchRef.current?.focus();
    } catch (err) {
      showToast(err.message || 'Checkout failed', 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="h-dvh flex flex-col bg-stone-100 text-stone-900 overflow-hidden">
      {/* Top POS Bar */}
      <header className="h-14 bg-[#1C1917] text-white px-4 flex items-center justify-between gap-4 shrink-0 border-b border-stone-800">
        <div className="flex items-center gap-3">
          <div className="px-2.5 py-1 rounded-lg bg-[#C89B6E] text-[#1C1917] font-display font-bold text-sm">
            3168 POS
          </div>
          <div className="hidden sm:block">
            <div className="text-sm font-semibold leading-tight">{settings.store_name} Cashier Terminal</div>
            <div className="text-[11px] text-stone-400">
              Rate: $1 = {exchangeRate.toLocaleString()} ៛ • {user.full_name} ({user.role})
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {heldCarts.length > 0 && (
            <button
              onClick={() => setShowHeldModal(true)}
              className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-amber-500/30 cursor-pointer"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              Held ({heldCarts.length})
            </button>
          )}

          <button
            onClick={loadData}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-stone-300 hover:text-white transition cursor-pointer"
            title="Refresh stock"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={toggleLang}
            className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[#E5C199]" />
            {lang === 'en' ? 'ខ្មែរ' : 'EN'}
          </button>

          <Link
            to="/"
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5"
          >
            <Store className="w-3.5 h-3.5 text-[#E5C199]" />
            <span className="hidden md:inline">Website</span>
          </Link>

          <Link
            to="/admin"
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-[#E5C199]" />
            <span className="hidden md:inline">Backend</span>
          </Link>

          <button
            onClick={logout}
            className="p-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 transition cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl shadow-lg text-xs font-semibold flex items-center gap-2 ${
            toast.type === 'error' ? 'bg-rose-600 text-white' : 'bg-emerald-700 text-white'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          {toast.msg}
        </div>
      )}

      {/* Split Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT: Product Catalog & Scanner */}
        <section className="flex-1 flex flex-col overflow-hidden p-3 sm:p-4 gap-3">
          {/* Search / Barcode Input */}
          <div className="flex gap-2.5">
            <div className="flex-1 relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleScanEnter}
                placeholder={t(
                  'Scan barcode / enter SKU (e.g. 3168-ST01) + Enter, or search item...',
                  'ស្កេនបាកូដ វាយ SKU ឬស្វែងរកឈ្មោះផលិតផល...'
                )}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-white border border-stone-300 text-sm shadow-2xs focus:border-[#C89B6E] focus:ring-2 focus:ring-[#C89B6E]/25 outline-none"
              />
              <Barcode className="w-4 h-4 text-stone-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* Category Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 shrink-0">
            <button
              onClick={() => setActiveCategory('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                activeCategory === 'all'
                  ? 'bg-[#1C1917] text-white'
                  : 'bg-white text-stone-700 border border-stone-200 hover:border-[#C89B6E]'
              }`}
            >
              {t('All', 'ទាំងអស់')} ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.slug)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  activeCategory === cat.slug
                    ? 'bg-[#1C1917] text-white'
                    : 'bg-white text-stone-700 border border-stone-200 hover:border-[#C89B6E]'
                }`}
              >
                {t(cat.name_en, cat.name_km)}
              </button>
            ))}
          </div>

          {/* Product Grid */}
          <div className="flex-1 overflow-y-auto pr-1 pb-24 lg:pb-2">
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-4 gap-3">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-xl p-2.5 h-52 animate-pulse border border-stone-200" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-4 gap-2.5 sm:gap-3">
                {filteredProducts.map((prod) => {
                  const low = prod.stock_qty <= prod.low_stock_threshold;
                  const out = prod.stock_qty <= 0;
                  return (
                    <button
                      key={prod.id}
                      onClick={() => handleTileClick(prod)}
                      disabled={out}
                      className={`text-left bg-white rounded-xl border transition overflow-hidden flex flex-col group cursor-pointer ${
                        out
                          ? 'opacity-50 border-stone-200 cursor-not-allowed'
                          : 'border-stone-200 hover:border-[#C89B6E] hover:shadow-md active:scale-[0.98]'
                      }`}
                    >
                      <div className="relative aspect-[4/3] bg-stone-100 overflow-hidden w-full">
                        <img
                          src={prod.image_url || '/images/products/hero-store.jpg'}
                          alt={prod.name_en}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                          loading="lazy"
                        />
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-white text-[10px] font-mono">
                          {prod.sku}
                        </span>
                        <span
                          className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            out
                              ? 'bg-rose-600 text-white'
                              : low
                              ? 'bg-amber-500 text-white'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {out ? '0' : prod.stock_qty}
                        </span>
                      </div>
                      <div className="p-2.5 flex-1 flex flex-col w-full">
                        <div className="text-xs font-semibold text-stone-900 line-clamp-2 leading-tight">
                          {t(prod.name_en, prod.name_km)}
                        </div>
                        <div className="mt-auto pt-2 flex items-baseline justify-between gap-1">
                          <span className="text-sm font-bold text-[#1C1917]">{formatUsd(prod.price_usd)}</span>
                          <span className="text-[10px] text-stone-500">{formatKhr(prod.price_usd, exchangeRate)}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Mobile & Portrait Tablet Floating Bottom Checkout Bar */}
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#1C1917] text-white border-t border-stone-800 px-4 pt-3 safe-pb shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMobileCartOpen(true)}
              className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
            >
              <div className="relative w-10 h-10 rounded-xl bg-[#C89B6E]/20 border border-[#C89B6E]/40 flex items-center justify-center shrink-0">
                <ShoppingCart className="w-5 h-5 text-[#E5C199]" />
                {cart.length > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#C89B6E] text-[#1C1917] text-[10px] font-bold flex items-center justify-center">
                    {cart.reduce((s, i) => s + i.qty, 0)}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="text-base font-bold text-[#E5C199] leading-tight">{formatUsd(totalUsd)}</div>
                <div className="text-[11px] text-stone-300 truncate">{formatKhr(totalUsd, exchangeRate)}</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setMobileCartOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-sm cursor-pointer shrink-0"
            >
              {cart.length > 0 ? t('Ticket & Pay', 'មើលវិក្កយបត្រ & គិតលុយ') : t('Open Ticket', 'បើកវិក្កយបត្រ')}
            </button>
          </div>
        </div>

        {/* Mobile Overlay Backdrop */}
        {mobileCartOpen && (
          <div
            onClick={() => setMobileCartOpen(false)}
            className="lg:hidden fixed inset-0 z-40 bg-black/55 backdrop-blur-xs"
          />
        )}

        {/* RIGHT: Active Register & Payment Panel (Docked on lg+, Slide-up Sheet on mobile/tablet) */}
        <aside
          className={`${
            mobileCartOpen
              ? 'fixed inset-x-0 bottom-0 top-12 z-50 flex rounded-t-3xl shadow-2xl'
              : 'hidden lg:flex'
          } lg:static lg:inset-auto lg:z-auto lg:rounded-none lg:shadow-none w-full lg:w-[410px] xl:w-[440px] bg-white lg:border-l border-stone-200 flex-col shrink-0 overflow-hidden`}
        >
          {/* Mobile Sheet Handle / Header */}
          <div className="lg:hidden flex items-center justify-between px-4 py-3 bg-[#1C1917] text-white">
            <div className="flex items-center gap-2 font-bold text-sm">
              <ShoppingCart className="w-4 h-4 text-[#E5C199]" />
              <span>{t('Active Ticket & Payment', 'វិក្កយបត្រ និង ការទូទាត់')}</span>
            </div>
            <button
              type="button"
              onClick={() => setMobileCartOpen(false)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {/* Customer Info Row */}
          <div className="px-4 py-3 border-b border-stone-200 bg-stone-50/70">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 font-bold text-sm">
                <ShoppingCart className="w-4 h-4 text-[#A67B4E]" />
                <span>
                  {t('Current Ticket', 'វិក្កយបត្របច្ចុប្បន្ន')} ({cart.reduce((s, i) => s + i.qty, 0)})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={holdCurrentCart}
                  disabled={cart.length === 0}
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <PauseCircle className="w-3.5 h-3.5" /> Hold
                </button>
                <button
                  onClick={() => setCart([])}
                  disabled={cart.length === 0}
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Clear
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Walk-in Customer"
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs outline-none focus:border-[#C89B6E]"
              />
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Phone (optional)"
                className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs outline-none focus:border-[#C89B6E]"
              />
            </div>
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto px-4 py-2 divide-y divide-stone-100">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-stone-400 py-8">
                <ShoppingCart className="w-10 h-10 mb-2 opacity-30" />
                <div className="text-xs font-medium">Tap a product or scan SKU to add</div>
              </div>
            ) : (
              cart.map((item, idx) => (
                <div key={`${item.product_id}-${item.variant}`} className="py-2.5 flex items-center gap-2.5">
                  <img
                    src={item.image_url}
                    alt={item.name_en}
                    className="w-11 h-11 rounded-lg object-cover bg-stone-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-stone-900 truncate">{t(item.name_en, item.name_km)}</div>
                    <div className="text-[11px] text-stone-500">
                      {formatUsd(item.price_usd)}
                      {item.variant ? ` • ${item.variant}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => updateQty(idx, -1)}
                      className="w-6 h-6 rounded-md bg-stone-100 hover:bg-stone-200 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold">{item.qty}</span>
                    <button
                      onClick={() => updateQty(idx, 1)}
                      className="w-6 h-6 rounded-md bg-stone-100 hover:bg-stone-200 flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="w-16 text-right text-xs font-bold">{formatUsd(item.price_usd * item.qty)}</div>
                </div>
              ))
            )}
          </div>

          {/* Totals & Payment Footer */}
          <div className="p-4 border-t border-stone-200 bg-[#FAF7F2] space-y-3">
            {/* Discount Row */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-stone-600 font-medium">Discount</span>
              <div className="flex items-center gap-1.5">
                <div className="flex rounded-lg border border-stone-300 overflow-hidden bg-white">
                  <button
                    type="button"
                    onClick={() => setDiscountType('usd')}
                    className={`px-2 py-1 text-[11px] font-bold cursor-pointer ${
                      discountType === 'usd' ? 'bg-[#1C1917] text-white' : 'text-stone-600'
                    }`}
                  >
                    $
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType('pct')}
                    className={`px-2 py-1 text-[11px] font-bold cursor-pointer ${
                      discountType === 'pct' ? 'bg-[#1C1917] text-white' : 'text-stone-600'
                    }`}
                  >
                    %
                  </button>
                </div>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder="0"
                  className="w-20 px-2 py-1 rounded-lg border border-stone-300 bg-white text-right text-xs outline-none focus:border-[#C89B6E]"
                />
              </div>
            </div>

            {/* Summary Box */}
            <div className="rounded-xl bg-[#1C1917] text-white p-3 space-y-1">
              <div className="flex justify-between text-[11px] text-stone-400">
                <span>Subtotal</span>
                <span>{formatUsd(subtotal)}</span>
              </div>
              {discountUsd > 0 && (
                <div className="flex justify-between text-[11px] text-amber-300">
                  <span>Discount</span>
                  <span>-{formatUsd(discountUsd)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline pt-1 border-t border-white/10">
                <span className="text-xs font-semibold text-stone-300">TOTAL DUE</span>
                <div className="text-right">
                  <div className="text-xl font-bold text-[#E5C199] leading-none">{formatUsd(totalUsd)}</div>
                  <div className="text-xs text-stone-300 mt-0.5">{formatKhr(totalUsd, exchangeRate)}</div>
                </div>
              </div>
            </div>

            {/* Payment Method Buttons */}
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'CASH', label: 'Cash', icon: Banknote },
                { id: 'ABA_KHQR', label: 'ABA QR', icon: QrCode },
                { id: 'WING', label: 'Wing', icon: Smartphone },
                { id: 'CARD', label: 'Card', icon: CreditCard },
              ].map((pm) => {
                const Icon = pm.icon;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`py-2 px-1 rounded-xl border text-[11px] font-semibold flex flex-col items-center gap-1 transition cursor-pointer ${
                      paymentMethod === pm.id
                        ? 'bg-[#1C1917] text-[#E5C199] border-[#1C1917]'
                        : 'bg-white text-stone-700 border-stone-200 hover:border-[#C89B6E]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{pm.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Cash Tendered & Change Calculator */}
            {paymentMethod === 'CASH' && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    placeholder={`Cash received ($${totalUsd.toFixed(2)})`}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold outline-none focus:border-[#C89B6E]"
                  />
                  {[totalUsd, 20, 50, 100].map((amt, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCashTendered(String(amt))}
                      className="px-2 py-1.5 rounded-lg bg-white border border-stone-200 hover:border-[#C89B6E] text-[11px] font-semibold cursor-pointer"
                    >
                      {i === 0 ? 'Exact' : `$${amt}`}
                    </button>
                  ))}
                </div>
                {cashTendered !== '' && (
                  <div className="flex justify-between text-xs px-1">
                    <span className="text-stone-600">Change Due:</span>
                    <span className="font-bold text-emerald-700">
                      {formatUsd(changeUsd)} ({formatKhr(changeUsd, exchangeRate)})
                    </span>
                  </div>
                )}
              </div>
            )}

            <button
              onClick={handleCompleteSale}
              disabled={cart.length === 0 || processing}
              className="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-stone-300 text-white font-bold text-sm shadow-sm transition cursor-pointer"
            >
              {processing ? 'Processing Sale...' : `Charge ${formatUsd(totalUsd)} & Print Receipt`}
            </button>
          </div>
        </aside>
      </div>

      {/* Variant Picker Modal */}
      {variantPicker && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-stone-200">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <div className="text-[11px] font-mono text-[#A67B4E]">{variantPicker.sku}</div>
                <h3 className="font-bold text-sm text-stone-900">{variantPicker.name_en}</h3>
                <div className="text-xs font-semibold text-stone-600 mt-0.5">{formatUsd(variantPicker.price_usd)}</div>
              </div>
              <button onClick={() => setVariantPicker(null)} className="p-1 rounded-lg hover:bg-stone-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-stone-500 mb-2">Choose option / color:</div>
            <div className="grid grid-cols-1 gap-2">
              {variantPicker.variants.map((v) => (
                <button
                  key={v}
                  onClick={() => addProductToCart(variantPicker, v)}
                  className="w-full py-2.5 px-3.5 rounded-xl border border-stone-200 hover:border-[#C89B6E] hover:bg-[#FAF7F2] text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer"
                >
                  <span>{v}</span>
                  <Plus className="w-4 h-4 text-[#A67B4E]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Held Carts Modal */}
      {showHeldModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl border border-stone-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-sm">Held Orders ({heldCarts.length})</h3>
              <button onClick={() => setShowHeldModal(false)} className="p-1 rounded-lg hover:bg-stone-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {heldCarts.map((h) => (
                <div
                  key={h.id}
                  className="p-3 rounded-xl border border-stone-200 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold">{h.customerName}</div>
                    <div className="text-[11px] text-stone-500">
                      {h.items.reduce((s, i) => s + i.qty, 0)} items • Saved at {h.time}
                    </div>
                  </div>
                  <button
                    onClick={() => recallHeldCart(h)}
                    className="px-3 py-1.5 rounded-lg bg-[#1C1917] text-white text-xs font-semibold cursor-pointer"
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptData && (
        <ReceiptModal
          sale={receiptData.sale}
          items={receiptData.items}
          onClose={() => setReceiptData(null)}
        />
      )}
    </div>
  );
}
