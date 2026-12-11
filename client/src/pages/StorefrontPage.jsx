import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShoppingBag,
  Search,
  Sparkles,
  Phone,
  Send,
  X,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Monitor,
  LayoutDashboard,
  Globe,
  ShieldCheck,
  Truck,
  Award,
  ArrowRight,
  Package,
  Images,
  ChevronLeft,
  ChevronRight,
  Menu,
} from 'lucide-react';
import { apiRequest, formatKhr, formatUsd } from '../lib/api';
import { useApp } from '../context/AppContext';

export default function StorefrontPage() {
  const { lang, toggleLang, t, settings, exchangeRate } = useApp();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [onlyFeatured, setOnlyFeatured] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [selectedQty, setSelectedQty] = useState(1);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const touchStartX = useRef(null);

  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('3168_store_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const [checkoutForm, setCheckoutForm] = useState({
    customer_name: '',
    customer_phone: '',
    customer_address: '',
    payment_method: 'ABA_KHQR',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [orderConfirmation, setOrderConfirmation] = useState(null);

  const loadCatalog = async () => {
    try {
      const data = await apiRequest('/api/store/catalog');
      setCategories(data.categories || []);
      setProducts(data.products || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  useEffect(() => {
    localStorage.setItem('3168_store_cart', JSON.stringify(cart));
  }, [cart]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (activeCategory !== 'all' && p.category_slug !== activeCategory) return false;
      if (onlyFeatured && !p.featured) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${p.name_en} ${p.name_km} ${p.sku} ${p.description_en}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, activeCategory, onlyFeatured, search]);

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.price_usd * item.qty, 0);

  const openProductModal = (prod) => {
    setSelectedProduct(prod);
    setSelectedVariant(prod.variants?.[0] || '');
    setSelectedQty(1);
    setActivePhotoIdx(0);
  };

  useEffect(() => {
    if (!selectedProduct) return;
    const gallery =
      selectedProduct.images?.length > 0
        ? selectedProduct.images
        : [selectedProduct.image_url || '/images/products/hero-store.jpg'];
    const onKeyDown = (e) => {
      if (e.key === 'ArrowRight') {
        setActivePhotoIdx((i) => (i + 1) % gallery.length);
      } else if (e.key === 'ArrowLeft') {
        setActivePhotoIdx((i) => (i - 1 + gallery.length) % gallery.length);
      } else if (e.key === 'Escape') {
        setSelectedProduct(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedProduct]);

  const addToCart = (prod, variant = '', qty = 1) => {
    const finalVariant = variant || prod.variants?.[0] || '';
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product_id === prod.id && i.variant === finalVariant);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: Math.min(prod.stock_qty, next[idx].qty + qty) };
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
          image_url: prod.image_url,
          stock_qty: prod.stock_qty,
          variant: finalVariant,
          qty,
        },
      ];
    });
    setSelectedProduct(null);
    setCartOpen(true);
  };

  const updateCartQty = (idx, delta) => {
    setCart((prev) => {
      const next = [...prev];
      const target = next[idx];
      if (!target) return prev;
      const updated = target.qty + delta;
      if (updated <= 0) {
        next.splice(idx, 1);
      } else {
        next[idx] = { ...target, qty: Math.min(target.stock_qty || 99, updated) };
      }
      return next;
    });
  };

  const removeCartItem = (idx) => {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setCheckoutError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/api/store/orders', {
        method: 'POST',
        body: {
          ...checkoutForm,
          items: cart.map((c) => ({
            product_id: c.product_id,
            variant: c.variant,
            qty: c.qty,
          })),
        },
      });
      setOrderConfirmation(res);
      setCart([]);
      setCheckoutOpen(false);
      setCartOpen(false);
      setCheckoutForm({
        customer_name: '',
        customer_phone: '',
        customer_address: '',
        payment_method: 'ABA_KHQR',
        notes: '',
      });
      loadCatalog();
    } catch (err) {
      setCheckoutError(err.message || 'Could not submit order');
    } finally {
      setSubmitting(false);
    }
  };

  const telegramClean = (settings.telegram || '086460931').replace(/\s+/g, '');
  const telegramIntl = telegramClean.startsWith('0') ? `855${telegramClean.slice(1)}` : telegramClean;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1C1917]">
      {/* Announcement Strip */}
      <div className="bg-[#1C1917] text-[#E5C199] text-xs py-2 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="font-khmer">
              {t(
                '3168 House — Professional Cosmetics, LED Makeup Stations & Beauty School Supplies',
                '3168 House — លក់សម្ភារៈ គ្រឿងសម្អាងគ្រប់ប្រភេទ តុផាត់មុខ និង សម្ភារៈសាឡន'
              )}
            </span>
          </div>
          <div className="flex items-center gap-4 text-stone-300">
            <a
              href={`https://t.me/+${telegramIntl}`}
              target="_blank"
              rel="noreferrer"
              className="hover:text-white flex items-center gap-1.5 transition"
            >
              <Send className="w-3 h-3 text-[#C89B6E]" />
              Telegram: <strong className="text-white">{settings.telegram}</strong>
            </a>
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/92 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-[#1C1917] text-[#E5C199] flex items-center justify-center font-display font-bold text-base shadow-sm group-hover:scale-105 transition">
              3168
            </div>
            <div>
              <div className="font-display text-lg font-bold tracking-tight leading-none">
                {settings.store_name}
              </div>
              <div className="text-[11px] text-stone-500 font-khmer mt-0.5 hidden sm:block">
                {settings.store_subtitle_km}
              </div>
            </div>
          </Link>

          {/* Desktop Search */}
          <div className="hidden md:flex flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Search stations, bags, mannequins, brushes...', 'ស្វែងរកតុផាត់មុខ កាបូប ក្បាលម៉ាណូកាំង ជក់...')}
              className="w-full pl-10 pr-4 py-2 rounded-full bg-white border border-stone-200 text-sm focus:border-[#C89B6E] focus:ring-2 focus:ring-[#C89B6E]/20 outline-none transition"
            />
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleLang}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
              title="Switch Language"
            >
              <Globe className="w-3.5 h-3.5 text-[#A67B4E]" />
              <span>{lang === 'en' ? 'ខ្មែរ' : 'EN'}</span>
            </button>

            <Link
              to="/pos"
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white hover:border-[#C89B6E] text-xs font-semibold text-stone-700 transition"
            >
              <Monitor className="w-3.5 h-3.5 text-[#A67B4E]" />
              <span>POS</span>
            </Link>

            <Link
              to="/admin"
              className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white hover:border-[#C89B6E] text-xs font-semibold text-stone-700 transition"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-[#A67B4E]" />
              <span>Backend</span>
            </Link>

            <button
              onClick={() => setCartOpen(true)}
              className="relative px-3.5 py-2 rounded-xl bg-[#1C1917] hover:bg-stone-800 text-white text-xs font-semibold flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 text-[#E5C199]" />
              <span className="hidden sm:inline">{t('Cart', 'កន្ត្រក')}</span>
              {cartCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#C89B6E] text-[#1C1917] text-[10px] font-bold">
                  {cartCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setMobileMenuOpen((o) => !o)}
              className="sm:hidden p-2 rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 cursor-pointer"
              aria-label="Open menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Quick Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="sm:hidden border-t border-stone-200 bg-white px-4 py-3 space-y-2 shadow-lg">
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/pos"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#1C1917] text-white text-xs font-semibold"
              >
                <Monitor className="w-4 h-4 text-[#E5C199]" />
                POS Terminal
              </Link>
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-stone-300 bg-stone-50 text-stone-900 text-xs font-semibold"
              >
                <LayoutDashboard className="w-4 h-4 text-[#A67B4E]" />
                Backend Admin
              </Link>
            </div>
            <a
              href={`https://t.me/+${telegramIntl}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-800 text-xs font-semibold"
            >
              <Send className="w-3.5 h-3.5" />
              Telegram: {settings.telegram}
            </a>
          </div>
        )}
      </header>

      {/* Editorial Hero */}
      <section className="relative overflow-hidden border-b border-stone-200/70 bg-gradient-to-br from-[#F6EFE6] via-[#FAF7F2] to-[#EFE5D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 border border-[#C89B6E]/35 text-xs font-semibold text-[#8C6239] shadow-2xs">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('Cambodia’s Pro Makeup & Salon Supply House', 'មជ្ឈមណ្ឌលផ្គត់ផ្គង់សម្ភារៈផាត់មុខ និងសាឡនអាជីព')}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#1C1917] leading-[1.12]">
              {t(
                'Studio-Grade Beauty Equipment for Makeup Artists & Salons',
                'សម្ភារៈផាត់មុខ និង ឧបករណ៍សាឡនស្តង់ដារអាជីព 3168 House'
              )}
            </h1>

            <p className="text-stone-600 text-sm sm:text-base max-w-xl leading-relaxed">
              {t(
                'Shop standing LED makeup stations, 360° rolling trolleys, 70%–90% human hair mannequin heads, natural-hair brush sets, dustproof organizers, and complete beauty school kits.',
                'មានលក់តុផាត់មុខភ្លើង LED វ៉ាលីផាត់មុខ ក្បាលម៉ាណូកាំងសក់ពិត ៧០%-៩០% ឈុតជក់រោមសត្វ ទូដាក់គ្រឿងសម្អាង និងឈុតសិស្សពេញលេញ។'
              )}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#catalog"
                className="px-6 py-3 rounded-full bg-[#1C1917] hover:bg-stone-800 text-white text-sm font-semibold inline-flex items-center gap-2 shadow-md transition"
              >
                {t('Explore Catalog', 'មើលផលិតផលទាំងអស់')}
                <ArrowRight className="w-4 h-4 text-[#E5C199]" />
              </a>
              <a
                href={`https://t.me/+${telegramIntl}`}
                target="_blank"
                rel="noreferrer"
                className="px-5 py-3 rounded-full bg-white hover:bg-stone-50 border border-stone-300 text-stone-800 text-sm font-semibold inline-flex items-center gap-2 transition"
              >
                <Phone className="w-4 h-4 text-[#A67B4E]" />
                {t(`Order via Telegram (${settings.telegram})`, `កម្ម៉ង់តាម Telegram (${settings.telegram})`)}
              </a>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 max-w-lg border-t border-stone-300/60">
              <div className="flex items-center gap-2 text-xs text-stone-700">
                <Truck className="w-4 h-4 text-[#A67B4E] shrink-0" />
                <span>{t('Fast Phnom Penh & Province Delivery', 'ដឹកជញ្ជូនរហ័សទូទាំងប្រទេស')}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-stone-700">
                <ShieldCheck className="w-4 h-4 text-[#A67B4E] shrink-0" />
                <span>{t('Wholesale & Retail Pricing', 'តម្លៃបោះដុំ និងលក់រាយ')}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-stone-700">
                <Award className="w-4 h-4 text-[#A67B4E] shrink-0" />
                <span>{t('37+ Pro Items Ready in Stock', 'ផលិតផលជាង ៣៧ មុខមានក្នុងស្តុក')}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
            <div className="space-y-3.5">
              <div className="rounded-2xl overflow-hidden shadow-lg border border-white/80 bg-white aspect-square">
                <img
                  src="/images/products/hero-store.jpg"
                  alt="3168 House Showroom"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="rounded-2xl bg-[#1C1917] text-white p-4 shadow-lg">
                <div className="text-[11px] uppercase tracking-widest text-[#E5C199] font-semibold">
                  {t('Dual Currency Accepted', 'ទទួលប្រាក់ដុល្លារ និងប្រាក់រៀល')}
                </div>
                <div className="text-lg font-bold mt-1">USD $ &amp; KHR ៛</div>
                <div className="text-xs text-stone-400 mt-0.5">ABA KHQR • Wing • Cash on Delivery</div>
              </div>
            </div>
            <div className="space-y-3.5 pt-6">
              <div className="rounded-2xl overflow-hidden shadow-lg border border-white/80 bg-white aspect-square">
                <img
                  src="/images/products/st01.jpg"
                  alt="Standing LED Makeup Station"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="rounded-2xl overflow-hidden shadow-lg border border-white/80 bg-white aspect-square">
                <img
                  src="/images/products/bg01.jpg"
                  alt="Quilted LED Mirror Makeup Bag"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Section */}
      <main id="catalog" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-10">
        {/* Mobile Search */}
        <div className="md:hidden mb-4 relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Search cosmetics & equipment...', 'ស្វែងរកផលិតផល...')}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-stone-200 text-sm outline-none focus:border-[#C89B6E]"
          />
        </div>

        {/* Category Tabs + Featured Toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-7">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
            <button
              onClick={() => setActiveCategory('all')}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                activeCategory === 'all'
                  ? 'bg-[#1C1917] text-white shadow-sm'
                  : 'bg-white border border-stone-200 text-stone-700 hover:border-[#C89B6E]'
              }`}
            >
              {t('All Products', 'ផលិតផលទាំងអស់')} ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.slug)}
                className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  activeCategory === cat.slug
                    ? 'bg-[#1C1917] text-white shadow-sm'
                    : 'bg-white border border-stone-200 text-stone-700 hover:border-[#C89B6E]'
                }`}
              >
                {t(cat.name_en, cat.name_km)}
              </button>
            ))}
          </div>

          <button
            onClick={() => setOnlyFeatured((v) => !v)}
            className={`px-3.5 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border shrink-0 transition cursor-pointer ${
              onlyFeatured
                ? 'bg-[#C89B6E] text-[#1C1917] border-[#C89B6E]'
                : 'bg-white text-stone-600 border-stone-200 hover:border-[#C89B6E]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t('Bestsellers Only', 'ផលិតផលលក់ដាច់')}
          </button>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl p-3 border border-stone-200/70 animate-pulse">
                <div className="aspect-square rounded-xl bg-stone-200 mb-3" />
                <div className="h-4 bg-stone-200 rounded w-3/4 mb-2" />
                <div className="h-3 bg-stone-200 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center">
            <Package className="w-10 h-10 text-stone-300 mx-auto mb-3" />
            <h3 className="font-semibold text-stone-800">{t('No matching products found', 'រកមិនឃើញផលិតផល')}</h3>
            <p className="text-xs text-stone-500 mt-1">
              {t('Try clearing your search or selecting another category.', 'សូមសាកល្បងស្វែងរកពាក្យផ្សេង ឬជ្រើសរើសប្រភេទផ្សេង។')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {filteredProducts.map((prod) => {
              const outOfStock = prod.stock_qty <= 0;
              return (
                <div
                  key={prod.id}
                  className="group bg-white rounded-2xl border border-stone-200/80 hover:border-[#C89B6E]/70 hover:shadow-lg transition-all duration-200 flex flex-col overflow-hidden"
                >
                  <div
                    onClick={() => openProductModal(prod)}
                    className="relative aspect-square bg-stone-100 overflow-hidden cursor-pointer"
                  >
                    <img
                      src={prod.image_url || '/images/products/hero-store.jpg'}
                      alt={prod.name_en}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      loading="lazy"
                    />
                    <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5">
                      {prod.featured && (
                        <span className="px-2 py-0.5 rounded-full bg-[#1C1917]/90 text-[#E5C199] text-[10px] font-semibold tracking-wide">
                          {t('Bestseller', 'លក់ដាច់')}
                        </span>
                      )}
                      {outOfStock ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-semibold">
                          {t('Out of Stock', 'អស់ស្តុក')}
                        </span>
                      ) : prod.stock_qty <= prod.low_stock_threshold ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-semibold">
                          {t(`Only ${prod.stock_qty} left`, `នៅសល់ ${prod.stock_qty}`)}
                        </span>
                      ) : null}
                    </div>
                    {prod.images?.length > 1 && (
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-semibold flex items-center gap-1 backdrop-blur-xs">
                        <Images className="w-3 h-3 text-[#E5C199]" />
                        {prod.images.length}
                      </span>
                    )}
                  </div>

                  <div className="p-3.5 sm:p-4 flex-1 flex flex-col">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#A67B4E]">
                      {t(prod.category_name_en, prod.category_name_km)} • {prod.sku}
                    </div>
                    <h3
                      onClick={() => openProductModal(prod)}
                      className="mt-1 font-semibold text-sm text-stone-900 leading-snug line-clamp-2 cursor-pointer hover:text-[#8C6239]"
                    >
                      {t(prod.name_en, prod.name_km)}
                    </h3>
                    {lang === 'en' && prod.name_km && (
                      <div className="text-[11px] text-stone-500 font-khmer line-clamp-1 mt-0.5">
                        {prod.name_km}
                      </div>
                    )}

                    {prod.variants?.length > 1 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {prod.variants.slice(0, 3).map((v) => (
                          <span
                            key={v}
                            className="px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 text-[10px]"
                          >
                            {v}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-auto pt-3 flex items-end justify-between gap-2">
                      <div>
                        <div className="text-base sm:text-lg font-bold text-[#1C1917]">
                          {formatUsd(prod.price_usd)}
                        </div>
                        <div className="text-[11px] text-stone-500 font-medium">
                          {formatKhr(prod.price_usd, exchangeRate)}
                        </div>
                      </div>

                      <button
                        disabled={outOfStock}
                        onClick={() =>
                          prod.variants?.length > 1 ? openProductModal(prod) : addToCart(prod, prod.variants?.[0] || '', 1)
                        }
                        className="px-3 py-2 rounded-xl bg-[#1C1917] hover:bg-[#8C6239] disabled:bg-stone-200 disabled:text-stone-400 text-white text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t('Add', 'ទិញ')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-[#1C1917] text-stone-300 border-t border-stone-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid sm:grid-cols-3 gap-8 text-sm">
          <div>
            <div className="font-display text-xl font-bold text-white">{settings.store_name}</div>
            <div className="font-khmer text-xs text-[#E5C199] mt-1">{settings.store_subtitle_km}</div>
            <p className="text-xs text-stone-400 mt-3 leading-relaxed">
              {settings.store_subtitle_en}. {settings.address}.
            </p>
          </div>
          <div>
            <div className="font-semibold text-white mb-2.5 text-xs uppercase tracking-wider">Quick Links</div>
            <div className="space-y-2 text-xs">
              <div>
                <a href="#catalog" className="hover:text-white transition">
                  Product Catalog
                </a>
              </div>
              <div>
                <Link to="/pos" className="hover:text-white transition">
                  POS Cashier Terminal
                </Link>
              </div>
              <div>
                <Link to="/admin" className="hover:text-white transition">
                  Backend Inventory &amp; Orders System
                </Link>
              </div>
            </div>
          </div>
          <div>
            <div className="font-semibold text-white mb-2.5 text-xs uppercase tracking-wider">Contact &amp; Orders</div>
            <div className="space-y-1.5 text-xs">
              <div>Telegram / Hotline: <strong className="text-white">{settings.telegram}</strong></div>
              <div>Exchange Rate: $1 = {exchangeRate.toLocaleString()} ៛</div>
              <div>Payments: Cash • ABA KHQR • Wing • COD</div>
            </div>
          </div>
        </div>
      </footer>

      {/* Product Detail / Multi-Photo Gallery Modal */}
      {selectedProduct && (() => {
        const gallery =
          selectedProduct.images && selectedProduct.images.length > 0
            ? selectedProduct.images
            : [selectedProduct.image_url || '/images/products/hero-store.jpg'];
        const safeIdx = Math.min(activePhotoIdx, gallery.length - 1);
        const currentPhoto = gallery[safeIdx];
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
            <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-stone-200 grid sm:grid-cols-2">
              {/* Left: Interactive Multi-Photo Gallery (supports touch swipe!) */}
              <div className="bg-stone-100 flex flex-col">
                <div
                  className="relative aspect-square bg-stone-100 overflow-hidden select-none"
                  onTouchStart={(e) => {
                    touchStartX.current = e.touches[0].clientX;
                  }}
                  onTouchEnd={(e) => {
                    if (touchStartX.current === null || gallery.length <= 1) return;
                    const dx = e.changedTouches[0].clientX - touchStartX.current;
                    touchStartX.current = null;
                    if (Math.abs(dx) > 40) {
                      if (dx < 0) {
                        setActivePhotoIdx((safeIdx + 1) % gallery.length);
                      } else {
                        setActivePhotoIdx((safeIdx - 1 + gallery.length) % gallery.length);
                      }
                    }
                  }}
                >
                  <img
                    src={currentPhoto}
                    alt={`${selectedProduct.name_en} (${safeIdx + 1})`}
                    className="w-full h-full object-cover transition duration-200"
                  />
                  {gallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setActivePhotoIdx((safeIdx - 1 + gallery.length) % gallery.length)}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition cursor-pointer"
                        aria-label="Previous photo"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActivePhotoIdx((safeIdx + 1) % gallery.length)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition cursor-pointer"
                        aria-label="Next photo"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/65 text-white text-[11px] font-semibold">
                        {safeIdx + 1} / {gallery.length}
                      </span>
                    </>
                  )}
                </div>

                {gallery.length > 1 && (
                  <div className="p-2.5 bg-white border-t border-stone-200 flex items-center gap-2 overflow-x-auto">
                    {gallery.map((imgUrl, idx) => (
                      <button
                        key={`${imgUrl}-${idx}`}
                        type="button"
                        onClick={() => setActivePhotoIdx(idx)}
                        className={`w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition cursor-pointer ${
                          idx === safeIdx
                            ? 'border-[#1C1917] ring-2 ring-[#C89B6E]/40'
                            : 'border-stone-200 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img src={imgUrl} alt={`Angle ${idx + 1}`} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Details & Variant Selector */}
              <div className="p-6 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A67B4E]">
                    {selectedProduct.sku} • {t(selectedProduct.category_name_en, selectedProduct.category_name_km)}
                  </div>
                  <button
                    onClick={() => setSelectedProduct(null)}
                    className="p-1 rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-800 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <h2 className="mt-1.5 font-display text-xl font-bold text-stone-900">
                  {t(selectedProduct.name_en, selectedProduct.name_km)}
                </h2>
                <div className="text-xs text-stone-500 font-khmer mt-0.5">
                  {lang === 'en' ? selectedProduct.name_km : selectedProduct.name_en}
                </div>

                <div className="mt-3 flex items-baseline gap-2.5">
                  <span className="text-2xl font-bold text-[#1C1917]">{formatUsd(selectedProduct.price_usd)}</span>
                  <span className="text-sm text-stone-500">{formatKhr(selectedProduct.price_usd, exchangeRate)}</span>
                </div>

                <p className="mt-3 text-xs text-stone-600 leading-relaxed">
                  {t(selectedProduct.description_en, selectedProduct.description_km)}
                </p>

                {selectedProduct.variants?.length > 0 && (
                  <div className="mt-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-2">
                      {t('Select Option', 'ជ្រើសរើសប្រភេទ / ពណ៌')}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedProduct.variants.map((v) => (
                        <button
                          key={v}
                          onClick={() => setSelectedVariant(v)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                            selectedVariant === v
                              ? 'bg-[#1C1917] text-white border-[#1C1917]'
                              : 'bg-white text-stone-700 border-stone-200 hover:border-[#C89B6E]'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-auto pt-5 flex items-center gap-3">
                  <div className="flex items-center border border-stone-200 rounded-xl overflow-hidden">
                    <button
                      onClick={() => setSelectedQty((q) => Math.max(1, q - 1))}
                      className="px-3 py-2 hover:bg-stone-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-sm font-semibold">{selectedQty}</span>
                    <button
                      onClick={() => setSelectedQty((q) => Math.min(selectedProduct.stock_qty || 1, q + 1))}
                      className="px-3 py-2 hover:bg-stone-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button
                    disabled={selectedProduct.stock_qty <= 0}
                    onClick={() => addToCart(selectedProduct, selectedVariant, selectedQty)}
                    className="flex-1 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#8C6239] disabled:bg-stone-300 text-white text-sm font-semibold transition cursor-pointer"
                  >
                    {selectedProduct.stock_qty <= 0
                      ? t('Out of Stock', 'អស់ស្តុក')
                      : t('Add to Cart', 'ដាក់ចូលកន្ត្រក')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Slide-over Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/45 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-base">
                <ShoppingBag className="w-5 h-5 text-[#A67B4E]" />
                <span>
                  {t('Shopping Cart', 'កន្ត្រកទំនិញ')} ({cartCount})
                </span>
              </div>
              <button onClick={() => setCartOpen(false)} className="p-1.5 rounded-lg hover:bg-stone-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
              {cart.length === 0 ? (
                <div className="text-center py-16 text-stone-400">
                  <ShoppingBag className="w-10 h-10 mx-auto mb-3 opacity-40" />
                  <div className="text-sm font-medium text-stone-600">{t('Your cart is empty', 'កន្ត្រករបស់អ្នកទទេ')}</div>
                </div>
              ) : (
                cart.map((item, idx) => (
                  <div
                    key={`${item.product_id}-${item.variant}`}
                    className="flex gap-3 p-3 rounded-2xl border border-stone-200/80 bg-stone-50/50"
                  >
                    <img
                      src={item.image_url}
                      alt={item.name_en}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 bg-stone-200"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-stone-900 line-clamp-2">
                        {t(item.name_en, item.name_km)}
                      </div>
                      {item.variant && <div className="text-[11px] text-[#A67B4E] mt-0.5">{item.variant}</div>}
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-xs font-bold">{formatUsd(item.price_usd * item.qty)}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => updateCartQty(idx, -1)}
                            className="w-6 h-6 rounded-lg bg-white border border-stone-200 flex items-center justify-center hover:bg-stone-100"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="text-xs font-bold w-5 text-center">{item.qty}</span>
                          <button
                            onClick={() => updateCartQty(idx, 1)}
                            className="w-6 h-6 rounded-lg bg-white border border-stone-200 flex items-center justify-center hover:bg-stone-100"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => removeCartItem(idx)}
                            className="ml-1 p-1 text-stone-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-5 border-t border-stone-200 bg-[#FAF7F2] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-stone-600">{t('Subtotal', 'សរុប')}</span>
                  <div className="text-right">
                    <div className="text-lg font-bold">{formatUsd(cartSubtotal)}</div>
                    <div className="text-xs text-stone-500">{formatKhr(cartSubtotal, exchangeRate)}</div>
                  </div>
                </div>
                <button
                  onClick={() => setCheckoutOpen(true)}
                  className="w-full py-3 rounded-xl bg-[#1C1917] hover:bg-[#8C6239] text-white font-semibold text-sm transition cursor-pointer"
                >
                  {t('Proceed to Checkout', 'បន្តការកម្ម៉ង់ទិញ')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Online Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden border border-stone-200">
            <div className="px-6 py-4 bg-[#1C1917] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">{t('Complete Online Order', 'បំពេញព័ត៌មានកម្ម៉ង់ទិញ')}</h3>
                <p className="text-xs text-stone-400">
                  {cartCount} items • {formatUsd(cartSubtotal)} ({formatKhr(cartSubtotal, exchangeRate)})
                </p>
              </div>
              <button onClick={() => setCheckoutOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCheckout} className="p-6 space-y-4">
              {checkoutError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {checkoutError}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    {t('Full Name *', 'ឈ្មោះពេញ *')}
                  </label>
                  <input
                    required
                    value={checkoutForm.customer_name}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, customer_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm outline-none focus:border-[#C89B6E]"
                    placeholder="e.g. Sokha Beauty"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-600 mb-1">
                    {t('Phone / Telegram *', 'លេខទូរស័ព្ទ / Telegram *')}
                  </label>
                  <input
                    required
                    value={checkoutForm.customer_phone}
                    onChange={(e) => setCheckoutForm({ ...checkoutForm, customer_phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm outline-none focus:border-[#C89B6E]"
                    placeholder="012 345 678"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  {t('Delivery Address', 'អាសយដ្ឋានដឹកជញ្ជូន')}
                </label>
                <input
                  value={checkoutForm.customer_address}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, customer_address: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm outline-none focus:border-[#C89B6E]"
                  placeholder="Phnom Penh / Province delivery address"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                  {t('Payment Method', 'វិធីទូទាត់ប្រាក់')}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'ABA_KHQR', label: 'ABA KHQR' },
                    { id: 'COD', label: 'Cash on Delivery' },
                    { id: 'WING', label: 'Wing Pay' },
                  ].map((pm) => (
                    <button
                      type="button"
                      key={pm.id}
                      onClick={() => setCheckoutForm({ ...checkoutForm, payment_method: pm.id })}
                      className={`py-2.5 px-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                        checkoutForm.payment_method === pm.id
                          ? 'bg-[#1C1917] text-white border-[#1C1917]'
                          : 'bg-white text-stone-700 border-stone-200 hover:border-[#C89B6E]'
                      }`}
                    >
                      {pm.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  {t('Order Note (Optional)', 'ចំណាំបន្ថែម')}
                </label>
                <textarea
                  rows={2}
                  value={checkoutForm.notes}
                  onChange={(e) => setCheckoutForm({ ...checkoutForm, notes: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm outline-none focus:border-[#C89B6E]"
                  placeholder="Delivery time preference or color note..."
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#1C1917] hover:bg-[#8C6239] text-white font-semibold text-sm transition cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? t('Placing Order...', 'កំពុងបញ្ជូន...')
                  : t(`Place Order — ${formatUsd(cartSubtotal)}`, `បញ្ជាក់ការកម្ម៉ង់ — ${formatUsd(cartSubtotal)}`)}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Order Confirmed Modal */}
      {orderConfirmation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-7 text-center shadow-2xl border border-stone-200">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="mt-4 font-display text-2xl font-bold text-stone-900">
              {t('Order Confirmed!', 'ការកម្ម៉ង់ទទួលបានជោគជ័យ!')}
            </h3>
            <p className="mt-1.5 text-xs text-stone-500">
              Order Code: <strong className="text-stone-900">{orderConfirmation.sale.receipt_no}</strong>
            </p>
            <div className="mt-4 p-4 rounded-2xl bg-[#FAF7F2] border border-stone-200 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-stone-500">Customer:</span>
                <span className="font-semibold">{orderConfirmation.sale.customer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Payment:</span>
                <span className="font-semibold">{orderConfirmation.sale.payment_method}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Total:</span>
                <span className="font-bold text-stone-900">
                  {formatUsd(orderConfirmation.sale.total_usd)} ({formatKhr(orderConfirmation.sale.total_usd, exchangeRate)})
                </span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <a
                href={`https://t.me/+${telegramIntl}`}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                <Send className="w-4 h-4" />
                Chat on Telegram ({settings.telegram})
              </a>
              <button
                onClick={() => setOrderConfirmation(null)}
                className="w-full py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-semibold transition cursor-pointer"
              >
                {t('Continue Shopping', 'បន្តទិញទំនិញ')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
