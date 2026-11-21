import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, QrCode, CheckCircle2, ShieldCheck, Lock } from 'lucide-react';
import { Button } from './Button';
import type { Product } from '../../types';
import { useAuth } from '../../context/AuthContext';

export interface ProductQRCodeProps {
  productId?: string;
  productName?: string;
  verificationStatus?: string;
  blockchainStatus?: string;
  blockchainTransactionHash?: string;
  giCategory?: string;
  artisanName?: string;
  verificationUrl?: string;
  product?: Product;
  size?: number;
  className?: string;
}

import { isProductQREligible } from '../../utils/qrHelper';
export { isProductQREligible };

export const ProductQRCode: React.FC<ProductQRCodeProps> = ({
  productId: propId,
  productName: propName,
  verificationStatus: propStatus,
  blockchainStatus: propBcStatus,
  blockchainTransactionHash: propTxHash,
  giCategory: propGiCategory,
  artisanName: propArtisanName,
  verificationUrl: propUrl,
  product,
  size = 200,
  className = ''
}) => {
  const { t } = useAuth();
  const pId = product?.productId || propId || '';
  const pName = product?.productName || propName || 'Handicraft Product';
  const vStatus = (product?.verificationStatus || product?.status || propStatus || '').toString().toLowerCase();
  const bcStatus = (product?.blockchainStatus || propBcStatus || '').toString().toLowerCase();
  const txHash = product?.blockchainTransactionHash || product?.blockchainTransactionId || propTxHash || '';
  const giCat = product?.giCategory || propGiCategory || 'Authentic GI Handicraft';
  const artisan = product?.artisanName || propArtisanName || 'Master Artisan';

  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [error, setError] = useState<string>('');

  // Verification eligibility check: MUST be approved AND registered on Ethereum Sepolia
  const isApproved = vStatus === 'approved';
  const isRegistered = bcStatus === 'registered';
  const isEligible = isProductQREligible(vStatus, bcStatus);

  // Determine Frontend Base URL (Production: https://authenticraft-seven.vercel.app)
  const getVerificationUrl = (): string => {
    if (propUrl) return propUrl;

    const defaultProductionUrl = 'https://authenticraft-seven.vercel.app';
    const envFrontendUrl = import.meta.env.VITE_FRONTEND_URL;

    // Use environment variable if non-localhost, or fall back to default production Vercel domain
    const baseUrl =
      envFrontendUrl && !envFrontendUrl.includes('localhost') && !envFrontendUrl.includes('127.0.0.1')
        ? envFrontendUrl
        : defaultProductionUrl;

    const cleanBase = baseUrl.replace(/\/$/, '');
    return `${cleanBase}/verify?productId=${encodeURIComponent(pId)}`;
  };

  const finalVerificationUrl = getVerificationUrl();

  useEffect(() => {
    if (!isEligible || !pId) {
      setQrDataUrl('');
      return;
    }

    let isMounted = true;
    QRCode.toDataURL(finalVerificationUrl, {
      width: Math.max(size, 300),
      margin: 2,
      color: {
        dark: '#1c1917', // Heritage dark obsidian color
        light: '#ffffff'
      },
      errorCorrectionLevel: 'H'
    })
      .then((url) => {
        if (isMounted) {
          setQrDataUrl(url);
        }
      })
      .catch((err) => {
        console.error('Failed to generate QR Code:', err);
        if (isMounted) {
          setError('Failed to render QR Code');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [pId, finalVerificationUrl, isEligible, size]);

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `authenticraft-${pId}-qr.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isEligible) {
    return (
      <div className={`p-5 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-center space-y-2 ${className}`}>
        <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center mx-auto text-amber-700">
          <QrCode className="w-5 h-5" />
        </div>
        <h4 className="text-xs font-heritage font-bold text-slate-800">{t('qr_unavailable_title')}</h4>
        <p className="text-[11px] text-slate-600 max-w-sm mx-auto leading-relaxed">
          {!isApproved
            ? t('qr_unavailable_desc_approval')
            : t('qr_unavailable_desc_blockchain')}
        </p>
        <div className="flex items-center justify-center gap-2 pt-1 text-[10px] font-mono text-amber-800 font-semibold">
          <span>{t('qr_status_gi_approval')}: {isApproved ? `✓ ${t('qr_status_approved')}` : `⏳ ${t('qr_status_pending')}`}</span>
          <span>•</span>
          <span>{t('qr_status_blockchain')}: {isRegistered ? `✓ ${t('qr_status_registered')}` : `⏳ ${t('qr_status_pending')}`}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-3xl border border-amber-900/15 p-6 shadow-sm text-slate-900 space-y-5 ${className}`}>
      {/* Printable Area Container for window.print() */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-qr-section, #printable-qr-section * {
            visibility: visible;
          }
          #printable-qr-section {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            padding: 20px;
            background: white !important;
            color: black !important;
          }
        }
      `}</style>

      {/* Main Visible Component Card */}
      <div className="flex flex-col sm:flex-row items-center gap-6">
        {/* QR Code Image Container */}
        <div className="relative group p-3 bg-white rounded-2xl border-2 border-amber-900/20 shadow-md shrink-0 flex flex-col items-center justify-center">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`AuthentiCraft QR for ${pName}`}
              className="w-44 h-44 object-contain rounded-lg"
            />
          ) : (
            <div className="w-44 h-44 flex items-center justify-center text-slate-400 font-mono text-xs">
              {error || t('qr_generating')}
            </div>
          )}
          <span className="text-[10px] font-mono text-slate-500 mt-2 font-bold tracking-wider">
            ID: {pId}
          </span>
        </div>

        {/* Product & Blockchain Verification Info */}
        <div className="space-y-3 flex-1 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-mono font-bold uppercase flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> {t('qr_official_badge')}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-mono font-semibold">
              {giCat}
            </span>
          </div>

          <div>
            <h3 className="text-lg font-heritage font-bold text-slate-900">{pName}</h3>
            <p className="text-xs text-slate-500 font-sans mt-0.5">
              {t('qr_master_artisan')}: <strong className="text-slate-700">{artisan}</strong>
            </p>
          </div>

          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-xs font-mono space-y-1 text-slate-700">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
              <Lock className="w-3.5 h-3.5 text-emerald-600" />
              <span>{t('qr_status_blockchain')}: {t('badge_registered_sepolia')}</span>
            </div>
            {txHash && (
              <p className="text-[10px] text-slate-500 font-mono truncate" title={txHash}>
                Tx: {txHash}
              </p>
            )}
            <p className="text-[10px] text-slate-500 truncate" title={finalVerificationUrl}>
              URL: {finalVerificationUrl}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownload}
              icon={<Download className="w-3.5 h-3.5" />}
            >
              {t('qr_btn_download')}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={handlePrint}
              icon={<Printer className="w-3.5 h-3.5" />}
            >
              {t('qr_btn_print_tag')}
            </Button>
          </div>
        </div>
      </div>

      {/* Hidden Print Container (Targeted by @media print) */}
      <div id="printable-qr-section" className="hidden print:block">
        <div className="max-w-md mx-auto p-8 border-4 border-amber-900/30 rounded-3xl text-center space-y-4 font-sans bg-white">
          <div className="flex items-center justify-center gap-2 text-amber-900 border-b border-amber-200 pb-3">
            <ShieldCheck className="w-8 h-8 text-amber-800" />
            <div className="text-left">
              <h1 className="text-xl font-heritage font-bold tracking-tight">AuthentiCraft</h1>
              <p className="text-[10px] font-mono tracking-widest text-amber-800 uppercase">{t('qr_print_tag_header')}</p>
            </div>
          </div>

          <div className="py-2 flex justify-center">
            {qrDataUrl && (
              <img src={qrDataUrl} alt="Printable QR Code" className="w-56 h-56 mx-auto border-2 border-slate-900 p-2 rounded-xl" />
            )}
          </div>

          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">{pName}</h2>
            <p className="text-xs text-slate-600 font-mono">Product ID: {pId}</p>
            <p className="text-xs text-slate-600">{t('cert_gi_category')}: {giCat} | {t('qr_master_artisan')}: {artisan}</p>
          </div>

          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs font-semibold text-amber-950 space-y-0.5">
            <p className="font-bold">{t('qr_print_gi_guarantee')}</p>
            <p className="text-[10px] text-amber-800 font-mono">{t('qr_immutable_ledger')}</p>
          </div>

          <p className="text-[9px] text-slate-400 font-mono pt-2 border-t border-slate-200">
            AuthentiCraft GI Registry & Blockchain Provenance Platform
          </p>
        </div>
      </div>
    </div>
  );
};
