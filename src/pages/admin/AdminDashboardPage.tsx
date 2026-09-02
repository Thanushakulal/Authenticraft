import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { analyticsService } from '../../services/analyticsService';
import { productService } from '../../services/productService';
import type { AnalyticsSummary, Product } from '../../types';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { AnalyticsCharts } from '../../components/admin/AnalyticsCharts';
import { ProductApprovalModal } from '../../components/admin/ProductApprovalModal';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import { useAuth } from '../../context/AuthContext';
import { 
  Users, 
  Package, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Search, 
  ArrowRight,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';

export const AdminDashboardPageContent: React.FC = () => {
  const { t } = useAuth();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [pendingProducts, setPendingProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isError, setIsError] = useState<boolean>(false);

  const loadAdminData = async () => {
    setIsLoading(true);
    setIsError(false);
    try {
      const stats = await analyticsService.getAnalyticsSummary();
      setSummary(stats);
      const pending = await productService.getProducts({ status: 'Pending' });
      setPendingProducts(pending || []);
    } catch (err) {
      console.error('Error loading GI Admin Dashboard data:', err);
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-12 h-12 border-4 border-heritage-indigo border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-sm font-heritage font-bold text-slate-800">Loading GI Admin Portal...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto shadow-sm">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-heritage font-bold text-slate-900">Unable to load admin data</h2>
        <p className="text-xs text-slate-500">An error occurred while communicating with the admin service layer.</p>
        <div className="pt-2 flex justify-center">
          <Button variant="primary" onClick={loadAdminData} icon={<RefreshCw className="w-4 h-4" />}>
            Retry Loading Admin Portal
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Executive Header Banner */}
      <div className="bg-gradient-to-r from-heritage-indigo via-slate-900 to-heritage-indigo text-white p-6 sm:p-8 rounded-3xl shadow-xl border border-amber-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-heritage font-bold">{t('admin_dash_title')}</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono border border-amber-500/30">
              Executive View
            </span>
          </div>
          <p className="text-xs text-slate-300">{t('admin_dash_subtitle')}</p>
        </div>
      </div>

      {/* 6 Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-[10px] font-mono uppercase text-slate-500 block">{t('admin_stat_artisans')}</span>
          <p className="text-2xl font-bold font-mono text-slate-900">{summary?.totalArtisans || 0}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-[10px] font-mono uppercase text-slate-500 block">{t('admin_stat_products')}</span>
          <p className="text-2xl font-bold font-mono text-slate-900">{summary?.totalProducts || 0}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-[10px] font-mono uppercase text-emerald-600 block">{t('admin_stat_verified')}</span>
          <p className="text-2xl font-bold font-mono text-emerald-700">{summary?.verifiedProducts || 0}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-[10px] font-mono uppercase text-amber-600 block">{t('admin_stat_pending')}</span>
          <p className="text-2xl font-bold font-mono text-amber-700">{summary?.pendingApprovals || 0}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-[10px] font-mono uppercase text-red-600 block">{t('admin_stat_reports')}</span>
          <p className="text-2xl font-bold font-mono text-red-700">{summary?.suspiciousProducts || 0}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1">
          <span className="text-[10px] font-mono uppercase text-blue-600 block">{t('admin_stat_verifications')}</span>
          <p className="text-2xl font-bold font-mono text-blue-700">{summary?.totalVerifications || 0}</p>
        </div>
      </div>

      {/* Pending Approval Action Queue */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-heritage font-bold text-slate-900">
              {t('admin_pending_queue_title')} ({pendingProducts.length})
            </h2>
            <p className="text-xs text-slate-500">{t('admin_pending_queue_subtitle')}</p>
          </div>
          <Link to="/admin/products">
            <Button variant="outline" size="sm">
              View All Products
            </Button>
          </Link>
        </div>

        {pendingProducts.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 font-mono">
            No products awaiting approval.
          </div>
        ) : (
          <div className="space-y-3">
            {pendingProducts.map((p) => (
              <div key={p.productId} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-900 shrink-0">
                    <img src={p.productImages[0]} alt={p.productName} className="w-full h-full object-cover" />
                  </div>
                  <div>
                    <h4 className="text-sm font-heritage font-bold text-slate-900">{p.productName}</h4>
                    <p className="text-xs text-slate-500 font-mono">{p.productId} • {p.giCategory}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <StatusBadge status={p.verificationStatus} size="sm" />
                  <Button variant="gold" size="sm" onClick={() => setSelectedProduct(p)} icon={<ShieldCheck className="w-4 h-4" />}>
                    {t('admin_btn_inspect_approve')}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Analytics Charts */}
      {summary && <AnalyticsCharts data={summary} />}

      {/* Modal */}
      {selectedProduct && (
        <ProductApprovalModal
          product={selectedProduct}
          isOpen={!!selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onApprovalComplete={() => {
            setSelectedProduct(null);
            loadAdminData();
          }}
        />
      )}
    </div>
  );
};

export const AdminDashboardPage: React.FC = () => (
  <ErrorBoundary fallbackTitle="GI Admin Dashboard Error">
    <AdminDashboardPageContent />
  </ErrorBoundary>
);
