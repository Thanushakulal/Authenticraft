import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { productService } from '../../services/productService';
import type { Product } from '../../types';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { PlusCircle, Package, CheckCircle2, Clock, XCircle, ArrowRight, UserCheck, UserX } from 'lucide-react';
import { storageDB } from '../../utils/storage';

export const ArtisanDashboardPage: React.FC = () => {
  const { user, t } = useAuth();
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      setIsLoading(true);
      try {
        if (!user || user.role !== 'artisan' || !user.artisanId) {
          setProducts([]);
          return;
        }
        const list = await productService.getProducts({ artisanId: user.artisanId });
        setProducts(list);
      } finally {
        setIsLoading(false);
      }
    };
    fetchProducts();
  }, [user]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-heritage-terracotta border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 font-mono">{t('artisan_loading_dash')}</p>
      </div>
    );
  }

  // Requirement #1: If no artisan profile is logged in/registered, show explicit empty state!
  if (!user || (user.role === 'artisan' && !user.artisanId && !storageDB.isDemoMode())) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-6">
        <div className="w-16 h-16 rounded-full bg-amber-100 text-heritage-terracotta flex items-center justify-center mx-auto shadow-md">
          <UserX className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-heritage font-bold text-slate-900">{t('artisan_no_profile_title')}</h2>
          <p className="text-xs text-slate-600">{t('artisan_no_profile_desc')}</p>
        </div>
        <div className="flex justify-center gap-3">
          <Link to="/login">
            <Button variant="outline" size="sm">{t('nav_log_in')}</Button>
          </Link>
          <Link to="/register">
            <Button variant="primary" size="sm">{t('nav_artisan_register')}</Button>
          </Link>
        </div>
      </div>
    );
  }

  const total = products.length;
  const approved = products.filter((p) => p.verificationStatus === 'Approved').length;
  const pending = products.filter((p) => p.verificationStatus === 'Pending').length;
  const rejected = products.filter((p) => p.verificationStatus === 'Rejected').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Artisan Welcome Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-gradient-to-r from-amber-900/10 via-white to-amber-50 p-6 rounded-3xl border border-amber-900/15 shadow-sm">
        <div className="flex items-center gap-4">
          <img
            src={user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300'}
            alt={user.name}
            className="w-14 h-14 rounded-2xl object-cover border-2 border-heritage-gold shadow-md"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-heritage font-bold text-slate-900">{user.name}</h1>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-mono font-bold flex items-center gap-1">
                <UserCheck className="w-3 h-3 text-emerald-600" /> {t('artisan_registered_badge')}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-mono">
              {t('artisan_id_label')}: {user.artisanId || 'ART-REGISTERED'}
            </p>
          </div>
        </div>

        <Link to="/artisan/add-product">
          <Button variant="primary" size="lg" icon={<PlusCircle className="w-5 h-5" />} className="shadow-heritage">
            {t('nav_add_product')}
          </Button>
        </Link>
      </div>

      {/* 4 Key Metric Cards (Starts at 0 for new account) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-semibold text-slate-500 uppercase">{t('artisan_stat_total')}</span>
            <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold font-mono text-slate-900">{total}</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-semibold text-emerald-600 uppercase">{t('artisan_stat_verified')}</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold font-mono text-emerald-700">{approved}</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-semibold text-amber-600 uppercase">{t('artisan_stat_pending')}</span>
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold font-mono text-amber-700">{pending}</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-semibold text-red-600 uppercase">{t('artisan_stat_rejected')}</span>
            <div className="w-8 h-8 rounded-xl bg-red-100 text-red-700 flex items-center justify-center">
              <XCircle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold font-mono text-red-700">{rejected}</p>
        </div>
      </div>

      {/* Recent Products List / Empty State (Section 2 & 10 Requirement) */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-heritage font-bold text-slate-900">{t('my_products_title')}</h2>
            <p className="text-xs text-slate-500">{t('artisan_recent_submissions_sub')}</p>
          </div>
          {total > 0 && (
            <Link to="/artisan/my-products" className="text-xs font-semibold text-heritage-terracotta hover:underline flex items-center gap-1">
              {t('artisan_view_all_count')} ({total}) <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {total === 0 ? (
          <div className="text-center py-12 space-y-3 bg-slate-50 rounded-2xl border border-dashed border-slate-300">
            <Package className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-base font-heritage font-bold text-slate-800">{t('artisan_no_products_title')}</h3>
            <p className="text-xs text-slate-500">{t('artisan_no_products_desc')}</p>
            <Link to="/artisan/add-product">
              <Button variant="primary" size="sm" icon={<PlusCircle className="w-4 h-4" />}>
                {t('artisan_btn_add_first')}
              </Button>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {products.slice(0, 5).map((p) => (
              <div
                key={p.productId}
                onClick={() => navigate(`/artisan/product/${p.productId}`)}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 p-3 rounded-2xl transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-200">
                    <img src={p.productImages[0]} alt={p.productName} className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h4 className="text-sm font-heritage font-bold text-slate-900">{p.productName}</h4>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 font-mono">
                      <span>{p.productId}</span>
                      <span>•</span>
                      <span>{p.giCategory}</span>
                      <span>•</span>
                      <span>{p.createdAt}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <StatusBadge status={p.verificationStatus} />
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
