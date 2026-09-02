import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { QRScannerModal } from '../components/buyer/QRScannerModal';
import { productService } from '../services/productService';
import type { Product } from '../types';
import { storageDB } from '../utils/storage';
import { useAuth } from '../context/AuthContext';
import { 
  ShieldCheck, 
  QrCode, 
  Sparkles, 
  UserCheck, 
  ArrowRight, 
  Lock, 
  Globe, 
  Award,
  Search,
  Package,
  ToggleRight
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  const { t } = useAuth();
  const navigate = useNavigate();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    const fetchList = async () => {
      const list = await productService.getProducts();
      setProducts(list);
    };
    fetchList();
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/verify?productId=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const isDemo = storageDB.isDemoMode();

  return (
    <div className="space-y-16 pb-16">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-b from-amber-900/10 via-heritage-silk to-white pt-12 pb-20 border-b border-amber-900/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-100 border border-amber-300 text-heritage-terracotta text-xs font-semibold shadow-sm">
                <Award className="w-4 h-4 text-heritage-gold" />
                <span>{t('hero_tag')}</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-heritage font-bold text-slate-900 leading-tight tracking-tight">
                {t('hero_title_1')} <br />
                <span className="bg-gradient-to-r from-heritage-terracotta via-heritage-gold to-heritage-indigo bg-clip-text text-transparent">
                  {t('hero_title_2')}
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
                {t('hero_subtitle')}
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => setScannerOpen(true)}
                  icon={<QrCode className="w-5 h-5" />}
                  className="w-full sm:w-auto shadow-heritage"
                >
                  {t('hero_btn_verify')}
                </Button>
                <Link to="/login" className="w-full sm:w-auto">
                  <Button
                    variant="secondary"
                    size="lg"
                    icon={<UserCheck className="w-5 h-5 text-amber-300" />}
                    className="w-full sm:w-auto"
                  >
                    {t('hero_btn_login')}
                  </Button>
                </Link>
              </div>

              {/* Quick Scan Search Bar */}
              <form onSubmit={handleSearchSubmit} className="pt-4 max-w-md mx-auto lg:mx-0">
                <div className="flex gap-2 p-1.5 bg-white rounded-2xl border border-amber-900/20 shadow-md">
                  <input
                    type="text"
                    placeholder={t('hero_search_placeholder')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs font-mono focus:outline-none"
                  />
                  <Button type="submit" size="sm" variant="gold" icon={<Search className="w-3.5 h-3.5" />}>
                    {t('hero_search_btn')}
                  </Button>
                </div>
              </form>
            </div>

            {/* Right Visual Card Showcase */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-3xl overflow-hidden shadow-2xl border-4 border-white bg-slate-900 group">
                <img
                  src={products[0]?.productImages?.[0] || 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=800'}
                  alt="Certified GI Craft"
                  className="w-full h-[420px] object-cover group-hover:scale-105 transition-transform duration-700 opacity-90"
                />

                <div className="absolute top-4 left-4 bg-slate-900/85 backdrop-blur-md px-3 py-1.5 rounded-full border border-amber-500/30 text-white text-xs font-mono flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                  {t('nav_brand_subtitle')}
                </div>

                <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-amber-900/20 shadow-lg text-slate-900">
                  <div className="flex justify-between items-start">
                    <div>
                      {/* Preserving user product name & artisan name */}
                      <h4 className="text-sm font-heritage font-bold">
                        {products[0]?.productName || 'AuthentiCraft Provenance System'}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {products[0] ? `${t('verify_master_artisan')}: ${products[0].artisanName}` : t('add_product_status_pending')}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold font-mono">
                      {isDemo ? t('nav_mode_demo') : t('nav_mode_production')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* VISUAL FLOW DIAGRAM */}
          <div className="mt-16 pt-10 border-t border-amber-900/10">
            <h3 className="text-xs uppercase font-mono font-bold tracking-widest text-center text-slate-500 mb-6">
              {t('lifecycle_title')}
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                { step: '1', title: t('lifecycle_step1_title'), desc: t('lifecycle_step1_desc') },
                { step: '2', title: t('lifecycle_step2_title'), desc: t('lifecycle_step2_desc') },
                { step: '3', title: t('lifecycle_step3_title'), desc: t('lifecycle_step3_desc') },
                { step: '4', title: t('lifecycle_step4_title'), desc: t('lifecycle_step4_desc') },
                { step: '5', title: t('lifecycle_step5_title'), desc: t('lifecycle_step5_desc') }
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-2xl bg-white border border-amber-900/15 shadow-sm text-center space-y-1 relative group hover:border-heritage-terracotta transition-colors"
                >
                  <div className="w-7 h-7 rounded-full bg-heritage-terracotta text-white font-mono text-xs font-bold flex items-center justify-center mx-auto shadow-sm">
                    {item.step}
                  </div>
                  <p className="text-xs font-bold text-slate-900 font-heritage">{item.title}</p>
                  <p className="text-[10px] text-slate-500 leading-tight">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURES SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-2">
          <span className="text-xs font-mono uppercase tracking-widest text-heritage-terracotta font-bold">
            {t('features_tag')}
          </span>
          <h2 className="text-3xl font-heritage font-bold text-slate-900">
            {t('features_title')}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: <Lock className="w-6 h-6 text-heritage-terracotta" />,
              title: t('feat_blockchain_title'),
              desc: t('feat_blockchain_desc')
            },
            {
              icon: <Sparkles className="w-6 h-6 text-heritage-gold" />,
              title: t('feat_ai_title'),
              desc: t('feat_ai_desc')
            },
            {
              icon: <QrCode className="w-6 h-6 text-heritage-indigo" />,
              title: t('feat_qr_title'),
              desc: t('feat_qr_desc')
            },
            {
              icon: <UserCheck className="w-6 h-6 text-emerald-600" />,
              title: t('feat_artisan_title'),
              desc: t('feat_artisan_desc')
            },
            {
              icon: <Award className="w-6 h-6 text-amber-600" />,
              title: t('feat_gi_title'),
              desc: t('feat_gi_desc')
            },
            {
              icon: <Globe className="w-6 h-6 text-blue-600" />,
              title: t('feat_lang_title'),
              desc: t('feat_lang_desc')
            }
          ].map((feat, i) => (
            <div
              key={i}
              className="p-6 rounded-2xl bg-white border border-amber-900/10 shadow-sm hover:shadow-md transition-shadow space-y-3"
            >
              <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center">
                {feat.icon}
              </div>
              <h3 className="text-base font-heritage font-bold text-slate-900">{feat.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. FEATURED GI HANDICRAFTS SHOWCASE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-mono uppercase tracking-widest text-heritage-terracotta font-bold">
              {t('buyer_registered_collection')}
            </span>
            <h2 className="text-2xl font-heritage font-bold text-slate-900">
              {t('buyer_registered_collection')} ({products.length})
            </h2>
          </div>
          {products.length > 0 && (
            <Link to="/verify" className="text-xs font-semibold text-heritage-terracotta hover:underline flex items-center gap-1">
              {t('btn_view')} ({products.length}) <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {products.length === 0 ? (
          <div className="p-8 rounded-3xl bg-white border border-amber-900/10 text-center space-y-4 shadow-sm">
            <Package className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-lg font-heritage font-bold text-slate-900">{t('artisan_no_products_title')}</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {t('artisan_no_products_desc')}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <Link to="/artisan/add-product">
                <Button variant="primary" size="sm">{t('artisan_btn_add_first')}</Button>
              </Link>
              <Button variant="gold" size="sm" onClick={() => { storageDB.toggleDemoMode(true); window.location.reload(); }}>
                <ToggleRight className="w-4 h-4 mr-1" /> {t('nav_mode_demo')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.slice(0, 4).map((p) => (
              <div
                key={p.productId}
                onClick={() => navigate(`/verify?productId=${p.productId}`)}
                className="bg-white rounded-2xl border border-amber-900/10 shadow-sm overflow-hidden group hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-square overflow-hidden bg-slate-900">
                    <img
                      src={p.productImages[0]}
                      alt={p.productName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute top-2 left-2 bg-slate-900/80 text-amber-300 text-[10px] font-mono px-2 py-0.5 rounded-full">
                      {p.productId}
                    </div>
                  </div>

                  <div className="p-4 space-y-2">
                    <span className="text-[10px] uppercase font-mono text-slate-500">{p.giCategory}</span>
                    <h4 className="text-sm font-heritage font-bold text-slate-900 line-clamp-1">{p.productName}</h4>
                    <p className="text-xs text-slate-500 line-clamp-2">{p.origin}</p>
                  </div>
                </div>

                <div className="p-4 pt-0 flex items-center justify-between border-t border-slate-100 mt-2">
                  <span className="text-[10px] text-slate-500 font-mono">By {p.artisanName}</span>
                  <span className="text-xs font-bold text-heritage-terracotta group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
                    {t('btn_view')} <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* QR Scanner Modal */}
      <QRScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
};
