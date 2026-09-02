import React, { useRef } from 'react';
import type { Certificate, Product } from '../../types';
import { Button } from '../common/Button';
import { ShieldCheck, Download, Lock, AlertCircle } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import { storageDB } from '../../utils/storage';
import { useAuth } from '../../context/AuthContext';

interface DigitalCertificateCardProps {
  certificate: Certificate | null;
  product?: Product | null;
}

export const DigitalCertificateCard: React.FC<DigitalCertificateCardProps> = ({ certificate, product }) => {
  const { t } = useAuth();
  const { showToast } = useNotification();
  const certRef = useRef<HTMLDivElement>(null);

  const handleDownload = () => {
    showToast('Preparing Certificate PDF', 'Generating digital provenance certificate...', 'info');
    setTimeout(() => {
      window.print();
    }, 600);
  };

  const isDemo = storageDB.isDemoMode();

  if (!certificate && !isDemo) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
        <AlertCircle className="w-12 h-12 text-slate-300 mx-auto" />
        <h3 className="text-lg font-heritage font-bold text-slate-900">{t('cert_not_issued_title')}</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          “{t('cert_not_issued_desc')}”
        </p>
      </div>
    );
  }

  const certData = certificate || {
    certificateId: 'CERT-AC-2024-1001',
    productName: product?.productName || 'Channapatna Royal Lacware Rocking Horse',
    productId: product?.productId || 'AC-KA-1001',
    giCategory: product?.giCategory || 'Wooden Toys & Craft',
    artisanName: product?.artisanName || 'Master Artisan',
    artisanId: product?.artisanId || 'ART-KA-1001',
    origin: product?.origin || 'Channapatna, Karnataka',
    blockchainTransactionId: product?.blockchainTransactionId || 'Pending Backend Polygon Node',
    certificateStatus: 'Active' as const,
    issueDate: new Date().toISOString().split('T')[0]
  };

  const productImage = product?.productImages?.[0] || 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=800';

  return (
    <div className="space-y-4">
      {/* Formal Printable Certificate Frame */}
      <div
        ref={certRef}
        className="relative bg-white border-[6px] border-double border-amber-800/40 p-6 sm:p-10 rounded-2xl shadow-2xl overflow-hidden text-slate-900 bg-silk-pattern"
      >
        {/* Heritage Corner Ornaments */}
        <div className="absolute top-2 left-2 w-8 h-8 border-t-2 border-l-2 border-heritage-gold"></div>
        <div className="absolute top-2 right-2 w-8 h-8 border-t-2 border-r-2 border-heritage-gold"></div>
        <div className="absolute bottom-2 left-2 w-8 h-8 border-b-2 border-l-2 border-heritage-gold"></div>
        <div className="absolute bottom-2 right-2 w-8 h-8 border-b-2 border-r-2 border-heritage-gold"></div>

        <div className="relative z-10 space-y-6">
          {/* Header */}
          <div className="text-center space-y-1 border-b border-amber-900/20 pb-4">
            <div className="flex justify-center mb-2">
              <div className="w-12 h-12 rounded-full bg-heritage-terracotta text-white flex items-center justify-center shadow-lg">
                <ShieldCheck className="w-7 h-7" />
              </div>
            </div>
            <h2 className="text-2xl sm:text-3xl font-heritage font-bold tracking-widest text-slate-900 uppercase">
              {t('cert_title')}
            </h2>
            <p className="text-xs font-heritage font-semibold uppercase tracking-widest text-heritage-terracotta">
              {t('cert_subtitle')}
            </p>
            <p className="text-[10px] font-mono text-slate-500">{t('cert_product_id')}: {certData.certificateId}</p>
          </div>

          {/* Certificate Body */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div className="md:col-span-1 flex flex-col items-center">
              <div className="w-36 h-36 rounded-2xl overflow-hidden border-4 border-heritage-gold shadow-md bg-slate-900 mb-2">
                <img src={productImage} alt={certData.productName} className="w-full h-full object-cover" />
              </div>
              <span className="text-[10px] font-mono bg-amber-100 text-amber-900 px-2.5 py-1 rounded-full font-bold flex items-center gap-1 border border-amber-300">
                <Lock className="w-3 h-3 text-amber-700" />
                {isDemo ? t('cert_blockchain_verified') : t('cert_blockchain_pending')}
              </span>
            </div>

            <div className="md:col-span-2 space-y-3 text-xs">
              <div className="border-b border-slate-200 pb-2">
                <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_product_name')}</span>
                {/* Preserving user-entered product name */}
                <span className="text-base font-bold font-heritage text-slate-900">{certData.productName}</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_product_id')}</span>
                  <span className="font-mono font-bold text-slate-800">{certData.productId}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_gi_category')}</span>
                  <span className="font-semibold text-slate-800">{certData.giCategory}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_artisan')}</span>
                  {/* Preserving master artisan name */}
                  <span className="font-bold text-heritage-terracotta">{certData.artisanName}</span>
                  <span className="text-[10px] text-slate-500 block font-mono">({certData.artisanId})</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_origin')}</span>
                  <span className="font-medium text-slate-800">{certData.origin}</span>
                </div>
              </div>

              <div>
                <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_contract_hash')}</span>
                <span className="font-mono text-[10px] bg-slate-100 p-1.5 rounded text-slate-700 block truncate">
                  {certData.blockchainTransactionId}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <Button variant="gold" onClick={handleDownload} icon={<Download className="w-4 h-4" />}>
          {t('cert_btn_download')}
        </Button>
      </div>
    </div>
  );
};
