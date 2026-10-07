import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { productService } from '../../services/productService';
import type { Product } from '../../types';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { DigitalCertificateCard } from '../../components/buyer/DigitalCertificateCard';
import { ProductQRCode } from '../../components/common/ProductQRCode';
import { useAuth } from '../../context/AuthContext';
import { ArrowLeft } from 'lucide-react';

export const ArtisanProductDetailPage: React.FC = () => {
  const { t } = useAuth();
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchItem = async () => {
      if (!productId) return;
      setIsLoading(true);
      try {
        const item = await productService.getProductById(productId);
        setProduct(item);
      } finally {
        setIsLoading(false);
      }
    };
    fetchItem();
  }, [productId]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-heritage-terracotta border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 font-mono">{t('translation_loading')}</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-xl font-heritage font-bold text-slate-900">{t('qr_not_found_msg')}</h2>
        <Button variant="ghost" onClick={() => navigate('/artisan/my-products')}>
          {t('btn_back')}
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 font-semibold"
      >
        <ArrowLeft className="w-4 h-4" /> {t('btn_back')}
      </button>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row items-start justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full font-bold">
              {product.giCategory}
            </span>
            {/* Preserving user product name */}
            <h1 className="text-2xl font-heritage font-bold text-slate-900 mt-1">{product.productName}</h1>
            <p className="text-xs text-slate-500 font-mono">Product ID: {product.productId}</p>
          </div>
          <StatusBadge status={product.verificationStatus} size="lg" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase text-slate-400">{t('add_product_photos_title')}</h3>
            <div className="grid grid-cols-3 gap-2">
              {product.productImages.map((img, i) => (
                <div key={i} className="aspect-square rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                  <img src={img} alt={`Angle ${i}`} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <h3 className="text-xs font-mono font-bold uppercase text-slate-400">{t('verify_page_title')}</h3>
            <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('verify_master_artisan')}:</span>
                <span className="font-bold text-slate-900">{product.artisanName}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('verify_geo_origin')}:</span>
                <span className="font-medium text-slate-900">{product.origin}</span>
              </div>
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">{t('verify_reg_date')}:</span>
                <span className="font-mono text-slate-900">{product.creationDate}</span>
              </div>
            </div>

            <div className="pt-2">
              <h4 className="font-semibold text-slate-700 block mb-1">{t('add_product_desc_label')}</h4>
              {/* Preserving user-entered description */}
              <p className="text-slate-600 leading-relaxed bg-amber-50/50 p-3 rounded-xl border border-amber-200">
                {product.description}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Product Authenticity QR Code Card */}
      <ProductQRCode product={product} />

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
        <h3 className="text-lg font-heritage font-bold text-slate-900">{t('verify_tab_cert')}</h3>
        <DigitalCertificateCard certificate={null} product={product} />
      </div>
    </div>
  );
};
