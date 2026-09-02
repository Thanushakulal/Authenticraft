import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { productService } from '../../services/productService';
import type { Product } from '../../types';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Package, PlusCircle, Search, ArrowRight } from 'lucide-react';

export const MyProductsPage: React.FC = () => {
  const { user, t } = useAuth();
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      setIsLoading(true);
      try {
        if (!user || !user.artisanId) return;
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
        <p className="text-xs text-slate-500 font-mono">Loading My Products...</p>
      </div>
    );
  }

  const filteredProducts = products.filter(
    (p) =>
      p.productName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.productId.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-heritage font-bold text-slate-900">{t('my_products_title')}</h1>
          <p className="text-xs text-slate-500">{t('my_products_subtitle')}</p>
        </div>
        <Link to="/artisan/add-product">
          <Button variant="primary" size="sm" icon={<PlusCircle className="w-4 h-4" />}>
            {t('nav_add_product')}
          </Button>
        </Link>
      </div>

      <div className="flex gap-4">
        <div className="flex-1 relative">
          <input
            type="text"
            placeholder={t('my_products_search')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden p-6">
        {filteredProducts.length === 0 ? (
          <div className="py-12 text-center space-y-3">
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((p) => (
              <div
                key={p.productId}
                onClick={() => navigate(`/artisan/product/${p.productId}`)}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-all cursor-pointer space-y-3 group"
              >
                <div className="aspect-video rounded-xl overflow-hidden bg-slate-900 relative">
                  <img src={p.productImages[0]} alt={p.productName} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                  <span className="absolute top-2 left-2 bg-slate-900/80 text-amber-300 text-[10px] font-mono px-2 py-0.5 rounded-full">
                    {p.productId}
                  </span>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase text-heritage-terracotta">{p.giCategory}</span>
                  {/* Preserving user-entered product name */}
                  <h4 className="text-sm font-heritage font-bold text-slate-900 line-clamp-1">{p.productName}</h4>
                  <p className="text-xs text-slate-500">{p.origin}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <StatusBadge status={p.verificationStatus} size="sm" />
                  <span className="text-xs font-bold text-heritage-terracotta flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    {t('btn_view')} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
