import React, { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { productService } from '../../services/productService';
import type { Product } from '../../types';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { DigitalCertificateCard } from '../../components/buyer/DigitalCertificateCard';
import { AiImageComparer } from '../../components/buyer/AiImageComparer';
import { PhysicalTagWidget } from '../../components/buyer/PhysicalTagWidget';
import { QRScannerModal } from '../../components/buyer/QRScannerModal';
import { useAuth } from '../../context/AuthContext';
import { 
  ShieldCheck, 
  MapPin, 
  UserCheck, 
  Calendar, 
  QrCode, 
  Sparkles, 
  Award, 
  Lock, 
  AlertCircle,
  FileText,
  Search,
  Radio
} from 'lucide-react';

export const VerificationPage: React.FC = () => {
  const { t } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const productIdQuery = searchParams.get('productId') || 'AC-KA-1001';

  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'ai' | 'nfc' | 'certificate'>('ai');
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    const loadProduct = async () => {
      setIsLoading(true);
      try {
        const item = await productService.getProductById(productIdQuery);
        setProduct(item);
      } finally {
        setIsLoading(false);
      }
    };
    loadProduct();
  }, [productIdQuery]);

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
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-6">
        <AlertCircle className="w-16 h-16 text-amber-500 mx-auto" />
        <div className="space-y-2">
          <h2 className="text-2xl font-heritage font-bold text-slate-900">{t('qr_not_found_msg')}</h2>
          <p className="text-xs text-slate-500 font-mono">Product ID: {productIdQuery}</p>
        </div>
        <Button variant="primary" onClick={() => setScannerOpen(true)} icon={<QrCode className="w-4 h-4" />}>
          {t('qr_try_again_btn')}
        </Button>
        <QRScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Top Banner Overview */}
      <div className="bg-white rounded-3xl border border-amber-900/15 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-slate-900 shrink-0 border-2 border-heritage-gold shadow-md">
              <img src={product.productImages[0]} alt={product.productName} className="w-full h-full object-cover" />
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-mono font-bold uppercase">
                  {product.giCategory}
                </span>
                <span className="text-xs font-mono text-slate-400">ID: {product.productId}</span>
              </div>

              {/* Preserving user-entered product name */}
              <h1 className="text-2xl sm:text-3xl font-heritage font-bold text-slate-900">{product.productName}</h1>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-sans">
                <span className="flex items-center gap-1 font-medium text-heritage-terracotta">
                  <UserCheck className="w-4 h-4 text-heritage-terracotta" />
                  {t('verify_master_artisan')}: <strong>{product.artisanName}</strong>
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  {product.origin}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  {product.creationDate}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-row lg:flex-col gap-2 justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setScannerOpen(true)}
              icon={<Search className="w-4 h-4" />}
            >
              {t('verify_search_another')}
            </Button>
            <Link to={`/buyer/report?productId=${product.productId}`}>
              <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50">
                {t('verify_report_fake_btn')}
              </Button>
            </Link>
          </div>
        </div>

        {/* 3 Verification Badges */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[10px] uppercase font-mono text-emerald-700 block">{t('verify_qr_status')}</span>
              <span className="text-xs font-bold text-emerald-900">{t('verify_status_valid')}</span>
            </div>
            <QrCode className="w-5 h-5 text-emerald-600" />
          </div>

          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[10px] uppercase font-mono text-amber-700 block">{t('verify_blockchain_status')}</span>
              <span className="text-xs font-bold text-amber-900">
                {product.blockchainTransactionId ? t('verify_status_verified') : t('cert_blockchain_pending')}
              </span>
            </div>
            <Lock className="w-5 h-5 text-heritage-gold" />
          </div>

          <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[10px] uppercase font-mono text-indigo-700 block">{t('verify_gi_validity')}</span>
              <span className="text-xs font-bold text-indigo-900">{t('verify_status_valid')}</span>
            </div>
            <Award className="w-5 h-5 text-heritage-indigo" />
          </div>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="space-y-6">
        <div className="flex border-b border-slate-200 gap-6">
          <button
            onClick={() => setActiveTab('ai')}
            className={`pb-3 text-sm font-heritage font-bold transition-all flex items-center gap-2 border-b-2 ${
              activeTab === 'ai'
                ? 'border-heritage-terracotta text-heritage-terracotta'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            {t('verify_tab_ai')}
          </button>

          <button
            onClick={() => setActiveTab('nfc')}
            className={`pb-3 text-sm font-heritage font-bold transition-all flex items-center gap-2 border-b-2 ${
              activeTab === 'nfc'
                ? 'border-heritage-terracotta text-heritage-terracotta'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Radio className="w-4 h-4" />
            {t('verify_tab_nfc')}
          </button>

          <button
            onClick={() => setActiveTab('certificate')}
            className={`pb-3 text-sm font-heritage font-bold transition-all flex items-center gap-2 border-b-2 ${
              activeTab === 'certificate'
                ? 'border-heritage-terracotta text-heritage-terracotta'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <FileText className="w-4 h-4" />
            {t('verify_tab_cert')}
          </button>
        </div>

        {/* Tab Contents */}
        {activeTab === 'ai' && (
          <div className="bg-white rounded-3xl border border-amber-900/15 p-6 sm:p-8 shadow-sm">
            <AiImageComparer
              productId={product.productId}
              registeredImages={product.productImages}
              productName={product.productName}
            />
          </div>
        )}

        {activeTab === 'nfc' && (
          <div className="bg-white rounded-3xl border border-amber-900/15 p-6 sm:p-8 shadow-sm">
            <PhysicalTagWidget productId={product.productId} />
          </div>
        )}

        {activeTab === 'certificate' && (
          <DigitalCertificateCard certificate={null} product={product} />
        )}
      </div>

      <QRScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
};
