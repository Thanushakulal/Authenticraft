import React, { useState, useEffect } from 'react';
import { productService } from '../../services/productService';
import type { Product } from '../../types';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { ProductApprovalModal } from '../../components/admin/ProductApprovalModal';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import { Search, ShieldCheck, AlertTriangle, RefreshCw, Eye } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

type AdminStatusTab = 'pending' | 'approved' | 'correction_requested' | 'rejected' | 'all';

export const AdminProductsPageContent: React.FC = () => {
  const { t } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminStatusTab>('pending');

  const statusTabs: { id: AdminStatusTab; label: string }[] = [
    { id: 'pending', label: t('admin_tab_pending') },
    { id: 'approved', label: t('admin_tab_approved') },
    { id: 'correction_requested', label: t('admin_tab_correction') },
    { id: 'rejected', label: t('admin_tab_rejected') },
    { id: 'all', label: t('admin_tab_all') }
  ];

  const fetchProducts = async (tab: AdminStatusTab = activeTab) => {
    setIsLoading(true);
    setIsError(false);
    try {
      const list = await productService.getAdminProducts(tab);
      setProducts(list || []);
    } catch (err) {
      console.error('Error fetching products:', err);
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts(activeTab);
  }, [activeTab]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-heritage-indigo border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 font-mono">{t('admin_loading_registry')}</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />
        <h2 className="text-lg font-heritage font-bold text-slate-900">{t('admin_error_registry')}</h2>
        <Button variant="primary" onClick={() => fetchProducts(activeTab)} icon={<RefreshCw className="w-4 h-4" />}>
          {t('btn_retry')}
        </Button>
      </div>
    );
  }

  const filtered = (products || []).filter(
    (p) =>
      p &&
      (p.productName?.toLowerCase().includes(search.toLowerCase()) ||
        p.productId?.toLowerCase().includes(search.toLowerCase()) ||
        p.artisanName?.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heritage font-bold text-slate-900">{t('admin_products_title')}</h1>
          <p className="text-xs text-slate-500">{t('admin_products_subtitle')}</p>
        </div>
        <div className="relative w-full sm:w-72">
          <input
            type="text"
            placeholder={t('admin_search_placeholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200">
        {statusTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-2xl text-xs font-bold font-mono transition-all shrink-0 ${
              activeTab === tab.id
                ? 'bg-heritage-indigo text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 font-mono">
            {t('admin_empty_status')}: <span className="font-bold text-slate-700">{activeTab}</span>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-mono border-b border-slate-200 uppercase">
                <tr>
                  <th className="p-4">{t('history_col_product')}</th>
                  <th className="p-4">{t('verify_master_artisan')}</th>
                  <th className="p-4">{t('cert_gi_category')}</th>
                  <th className="p-4">{t('admin_col_ai_screening')}</th>
                  <th className="p-4">{t('history_col_result')}</th>
                  <th className="p-4 text-right">{t('history_col_action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {filtered.map((p) => {
                  const rep = p.verificationReport;
                  return (
                    <tr key={p.productId} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4">
                        <div className="flex items-center gap-3">
                          <img src={p.productImages[0]} alt={p.productName} className="w-10 h-10 rounded-xl object-cover bg-slate-900" />
                          <div>
                            <p className="font-heritage font-bold text-slate-900">{p.productName}</p>
                            <p className="font-mono text-[10px] text-slate-400">ID: {p.productId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 font-semibold text-slate-800">{p.artisanName}</td>
                      <td className="p-4 text-slate-600 font-mono">{p.giCategory}</td>
                      <td className="p-4">
                        {!rep || rep.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200 animate-pulse">
                            ⏳ {t('ai_status_analyzing')}
                          </span>
                        ) : rep.status === 'clear' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            ✓ {t('ai_status_clear')} ({rep.maxSimilarityScore}%)
                          </span>
                        ) : rep.status === 'flagged' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-50 text-amber-900 border border-amber-300">
                            ⚠ {t('ai_status_flagged')} ({rep.maxSimilarityScore}%)
                          </span>
                        ) : rep.status === 'confirmed_duplicate' ? (
                          rep.blockchainConflictDetected ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-red-50 text-red-700 border border-red-200">
                              ⛔ {t('ai_status_duplicate')}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-50 text-rose-800 border border-rose-300">
                              ⚠ {t('ai_status_high_risk')} ({rep.maxSimilarityScore}%)
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-600 border border-slate-300">
                            {t('ai_status_failed')}
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        <StatusBadge status={p.verificationStatus} size="sm" />
                      </td>
                      <td className="p-4 text-right">
                        {p.status === 'approved' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedProduct(p)}
                            icon={<Eye className="w-3.5 h-3.5 text-heritage-indigo" />}
                            className="text-heritage-indigo border-indigo-200 hover:bg-indigo-50"
                          >
                            {t('admin_btn_view_details_qr')}
                          </Button>
                        ) : p.status === 'rejected' ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedProduct(p)}
                            icon={<Eye className="w-3.5 h-3.5 text-slate-600" />}
                          >
                            {t('admin_btn_view_details')}
                          </Button>
                        ) : (
                          <Button
                            variant="gold"
                            size="sm"
                            onClick={() => setSelectedProduct(p)}
                            icon={<ShieldCheck className="w-3.5 h-3.5" />}
                          >
                            {t('admin_btn_inspect_approve')}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedProduct && (
        <ProductApprovalModal
          product={selectedProduct}
          isOpen={!!selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onApprovalComplete={() => {
            setSelectedProduct(null);
            fetchProducts(activeTab);
          }}
        />
      )}
    </div>
  );
};

export const AdminProductsPage: React.FC = () => (
  <ErrorBoundary fallbackTitle="Admin Product Management Error">
    <AdminProductsPageContent />
  </ErrorBoundary>
);
