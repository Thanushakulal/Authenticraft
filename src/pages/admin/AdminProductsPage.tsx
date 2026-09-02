import React, { useState, useEffect } from 'react';
import { productService } from '../../services/productService';
import type { Product } from '../../types';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { ProductApprovalModal } from '../../components/admin/ProductApprovalModal';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import { Package, Search, ShieldCheck, AlertTriangle, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AdminProductsPageContent: React.FC = () => {
  const { t } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const fetchProducts = async () => {
    setIsLoading(true);
    setIsError(false);
    try {
      const list = await productService.getProducts();
      setProducts(list || []);
    } catch (err) {
      console.error('Error fetching products:', err);
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-heritage-indigo border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 font-mono">Loading Product Registry...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />
        <h2 className="text-lg font-heritage font-bold text-slate-900">Unable to load product registry</h2>
        <Button variant="primary" onClick={fetchProducts} icon={<RefreshCw className="w-4 h-4" />}>
          Retry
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
            placeholder="Search by product name, ID or artisan..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 font-mono">
            No products registered yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-mono border-b border-slate-200 uppercase">
                <tr>
                  <th className="p-4">{t('history_col_product')}</th>
                  <th className="p-4">{t('verify_master_artisan')}</th>
                  <th className="p-4">{t('cert_gi_category')}</th>
                  <th className="p-4">{t('verify_reg_date')}</th>
                  <th className="p-4">{t('history_col_result')}</th>
                  <th className="p-4 text-right">{t('history_col_action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {filtered.map((p) => (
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
                    <td className="p-4 font-mono text-slate-500">{p.creationDate}</td>
                    <td className="p-4">
                      <StatusBadge status={p.verificationStatus} size="sm" />
                    </td>
                    <td className="p-4 text-right">
                      <Button variant="gold" size="sm" onClick={() => setSelectedProduct(p)} icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                        {t('admin_btn_inspect_approve')}
                      </Button>
                    </td>
                  </tr>
                ))}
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
            fetchProducts();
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
