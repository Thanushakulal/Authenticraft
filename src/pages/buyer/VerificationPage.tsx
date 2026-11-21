import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { verificationService, type BuyerVerificationResponse } from '../../services/verificationService';
import type { Product } from '../../types';
import { Button } from '../../components/common/Button';
import { DigitalCertificateCard } from '../../components/buyer/DigitalCertificateCard';
import { AiImageComparer } from '../../components/buyer/AiImageComparer';
import { PhysicalTagWidget } from '../../components/buyer/PhysicalTagWidget';
import { QRScannerModal } from '../../components/buyer/QRScannerModal';
import { useAuth } from '../../context/AuthContext';
import { 
  MapPin, 
  UserCheck, 
  Calendar, 
  QrCode, 
  Sparkles, 
  Award, 
  Lock, 
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Search,
  Radio,
  ExternalLink
} from 'lucide-react';

export const VerificationPage: React.FC = () => {
  const { t } = useAuth();
  const [searchParams] = useSearchParams();
  const productIdQuery = searchParams.get('productId') || 'AC-KA-1001';

  const [verificationRes, setVerificationRes] = useState<BuyerVerificationResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'ai' | 'nfc' | 'certificate'>('ai');
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    const loadVerification = async () => {
      setIsLoading(true);
      try {
        const res = await verificationService.verifyProductById(productIdQuery);
        setVerificationRes(res);
      } finally {
        setIsLoading(false);
      }
    };
    loadVerification();
  }, [productIdQuery]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-heritage-terracotta border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 font-mono">{t('verify_loading_chain')}</p>
      </div>
    );
  }

  if (!verificationRes || verificationRes.status === 'not_found' || (!verificationRes.product && verificationRes.status !== 'unavailable')) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-6">
        <AlertCircle className="w-16 h-16 text-amber-500 mx-auto" />
        <div className="space-y-2">
          <h2 className="text-2xl font-heritage font-bold text-slate-900">{t('verify_not_found_title')}</h2>
          <p className="text-xs text-slate-500 font-mono">{t('verify_not_found_desc')}</p>
          <p className="text-xs font-mono text-slate-400">{t('verify_queried_id')}: {productIdQuery}</p>
        </div>
        <Button variant="primary" onClick={() => setScannerOpen(true)} icon={<QrCode className="w-4 h-4" />}>
          {t('qr_try_again_btn')}
        </Button>
        <QRScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
      </div>
    );
  }

  if (verificationRes.status === 'unavailable' || !verificationRes.product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-6">
        <AlertTriangle className="w-16 h-16 text-amber-600 mx-auto" />
        <div className="space-y-2">
          <h2 className="text-2xl font-heritage font-bold text-slate-900">{t('verify_service_unavailable_title')}</h2>
          <p className="text-xs text-slate-600 font-mono">{verificationRes.message || 'Could not connect to the backend verification server.'}</p>
          <p className="text-xs font-mono text-slate-400">{t('verify_queried_id')}: {productIdQuery}</p>
        </div>
        <Button variant="primary" onClick={() => window.location.reload()}>
          {t('btn_retry')}
        </Button>
      </div>
    );
  }

  const prodPayload = verificationRes.product;
  const product: Product = {
    productId: prodPayload.productId,
    productName: prodPayload.productName,
    giCategory: prodPayload.giCategory,
    origin: prodPayload.placeOfOrigin,
    description: prodPayload.description,
    creationDate: prodPayload.creationDate,
    productImages: prodPayload.images && prodPayload.images.length > 0
      ? prodPayload.images
      : ['https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=800'],
    artisanId: 'artisan-1',
    artisanName: prodPayload.artisanName,
    verificationStatus: prodPayload.status === 'approved' ? 'Approved' : prodPayload.status === 'rejected' ? 'Rejected' : 'Pending',
    status: prodPayload.status as any,
    blockchainStatus: verificationRes.blockchain?.registered ? 'registered' : 'not_registered',
    blockchainTransactionId: verificationRes.blockchain?.transactionHash || undefined,
    blockchainTransactionHash: verificationRes.blockchain?.transactionHash || undefined,
    blockchainBlockNumber: verificationRes.blockchain?.blockNumber || undefined,
    blockchainContractAddress: verificationRes.blockchain?.contractAddress || undefined,
    blockchainProductHash: verificationRes.blockchain?.onChainHash || verificationRes.blockchain?.expectedHash || undefined,
    blockchainRegisteredAt: verificationRes.blockchain?.registeredAt || undefined,
    createdAt: new Date().toISOString()
  };

  const status = verificationRes.status;
  const bc = verificationRes.blockchain;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* 1. AUTHENTICITY STATUS HERO BANNER */}
      {status === 'authentic' && (
        <div className="bg-emerald-950 text-white rounded-3xl p-6 sm:p-8 border-2 border-emerald-500 shadow-xl space-y-5">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-emerald-500/20 rounded-2xl border border-emerald-400/30">
                <CheckCircle2 className="w-10 h-10 text-emerald-400" />
              </div>
              <div>
                <span className="text-xs font-mono tracking-widest text-emerald-400 uppercase font-bold">{t('verify_status_authentic_tag')}</span>
                <h1 className="text-2xl sm:text-3xl font-heritage font-bold text-white flex items-center gap-2">
                  {t('verify_status_authentic_title')}
                </h1>
              </div>
            </div>
            {bc?.transactionHash && (
              <a
                href={`https://sepolia.etherscan.io/tx/${bc.transactionHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-mono font-semibold transition-all flex items-center gap-2 shadow"
              >
                <span>{t('verify_etherscan_btn')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          <p className="text-sm text-emerald-100 font-sans">
            {verificationRes.message}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-emerald-800/80 text-xs text-emerald-200 font-medium">
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-900/60 border border-emerald-700/50">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{t('verify_badge_admin_approved')}</span>
            </div>
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-900/60 border border-emerald-700/50">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{t('verify_badge_sepolia_reg')}</span>
            </div>
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-900/60 border border-emerald-700/50">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{t('verify_badge_hash_verified')}</span>
            </div>
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-900/60 border border-emerald-700/50">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{t('verify_badge_record_match')}</span>
            </div>
          </div>
        </div>
      )}

      {status === 'suspicious' && (
        <div className="bg-amber-950 text-white rounded-3xl p-6 sm:p-8 border-2 border-amber-500 shadow-xl space-y-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-amber-500/20 rounded-2xl border border-amber-400/30">
              <AlertTriangle className="w-10 h-10 text-amber-400" />
            </div>
            <div>
              <span className="text-xs font-mono tracking-widest text-amber-400 uppercase font-bold">{t('verify_status_failed_tag')}</span>
              <h1 className="text-2xl sm:text-3xl font-heritage font-bold text-amber-200">
                {t('verify_status_failed_title')}
              </h1>
            </div>
          </div>

          <p className="text-sm text-amber-100 font-sans">
            {verificationRes.message}
          </p>

          <div className="p-4 bg-amber-900/70 rounded-2xl text-xs font-mono text-amber-200 space-y-1.5 border border-amber-700/50">
            <div>Blockchain registration: Found</div>
            <div>Blockchain hash: Mismatch</div>
            <div className="text-amber-300 font-sans pt-1">Please verify the product with the GI authority or seller.</div>
          </div>
        </div>
      )}

      {status === 'not_registered' && (
        <div className="bg-slate-900 text-white rounded-3xl p-6 border-2 border-amber-500/40 space-y-3">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-7 h-7 text-amber-400 shrink-0" />
            <div>
              <h2 className="text-xl font-heritage font-bold text-amber-200">{t('verify_status_not_bc_title')}</h2>
              <p className="text-xs text-slate-300 mt-1">{verificationRes.message}</p>
            </div>
          </div>
        </div>
      )}

      {status === 'not_verified' && (
        <div className="bg-slate-900 text-white rounded-3xl p-6 border-2 border-slate-700 space-y-3">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-7 h-7 text-slate-400 shrink-0" />
            <div>
              <h2 className="text-xl font-heritage font-bold text-slate-200">{t('verify_status_pending_title')}</h2>
              <p className="text-xs text-slate-300 mt-1">{verificationRes.message}</p>
            </div>
          </div>
        </div>
      )}

      {(status as string) === 'unavailable' && (
        <div className="bg-slate-900 text-white rounded-3xl p-6 border-2 border-slate-700 space-y-3">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-7 h-7 text-slate-400 shrink-0" />
            <div>
              <h2 className="text-xl font-heritage font-bold text-slate-200">{t('verify_status_unavail_title')}</h2>
              <p className="text-xs text-slate-300 mt-1">{verificationRes.message}</p>
            </div>
          </div>
        </div>
      )}

      {/* Top Banner Overview & Product Metadata */}
      <div className="bg-white rounded-3xl border border-amber-900/15 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-start gap-5 flex-1">
            {/* Main Image Thumbnail */}
            <div className="w-32 h-32 sm:w-36 sm:h-36 rounded-2xl overflow-hidden bg-slate-900 shrink-0 border-2 border-heritage-gold shadow-md">
              <img src={product.productImages[0]} alt={product.productName} className="w-full h-full object-cover" />
            </div>

            <div className="space-y-2 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-mono font-bold uppercase">
                  {product.giCategory}
                </span>
                <span className="text-xs font-mono text-slate-500 font-semibold">ID: {product.productId}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-heritage font-bold text-slate-900">{product.productName}</h1>

              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-sans pt-1">
                <span className="flex items-center gap-1 font-semibold text-heritage-terracotta">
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

          <div className="flex flex-row lg:flex-col gap-2 justify-end shrink-0">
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

        {/* Registered Artisan Product Description */}
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <h3 className="text-xs font-mono font-bold uppercase text-slate-500 tracking-wider">Registered Craft Description</h3>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-amber-50/50 p-4 rounded-2xl border border-amber-200/60 font-sans">
            {product.description}
          </p>
        </div>

        {/* Multi-angle Registered Reference Images */}
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <h3 className="text-xs font-mono font-bold uppercase text-slate-500 tracking-wider">
            Registered Reference Images ({product.productImages.length} Views)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {product.productImages.map((imgUrl, idx) => (
              <div key={idx} className="relative aspect-square rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 group shadow-sm">
                <img src={imgUrl} alt={`Registered view ${idx + 1}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                <span className="absolute bottom-1.5 left-1.5 bg-slate-900/80 text-white text-[10px] font-mono px-2 py-0.5 rounded-md font-semibold">
                  View #{idx + 1}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Ethereum Sepolia Blockchain Provenance Box */}
        {bc && bc.registered && (
          <div className="p-4 sm:p-5 rounded-2xl bg-slate-900 text-white space-y-3 border border-emerald-500/30">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-emerald-400" />
                <h4 className="text-sm font-heritage font-bold text-white">Ethereum Sepolia On-Chain Provenance Record</h4>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono text-[11px] font-bold">
                Status: Verified On-Chain
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono text-slate-300">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase">Network:</span>
                <span className="font-semibold text-slate-200">Ethereum Sepolia Testnet</span>
              </div>

              {bc.contractAddress && (
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Contract Address:</span>
                  <span className="font-mono text-slate-200 truncate block" title={bc.contractAddress}>
                    {bc.contractAddress}
                  </span>
                </div>
              )}

              {bc.transactionHash && (
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Transaction Hash:</span>
                  <a
                    href={`https://sepolia.etherscan.io/tx/${bc.transactionHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-400 hover:underline flex items-center gap-1 font-mono text-xs truncate"
                  >
                    <span className="truncate">{bc.transactionHash}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              )}

              {bc.blockNumber !== undefined && bc.blockNumber !== null && (
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase">Block Number:</span>
                  <span className="font-semibold text-slate-200">#{bc.blockNumber}</span>
                </div>
              )}

              {bc.onChainHash && (
                <div className="sm:col-span-2">
                  <span className="text-slate-500 block text-[10px] uppercase">Keccak-256 Product Hash:</span>
                  <span className="font-mono text-amber-300 text-[11px] break-all">{bc.onChainHash}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3 Verification Badges */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[10px] uppercase font-mono text-emerald-700 block">{t('verify_qr_status')}</span>
              <span className="text-xs font-bold text-emerald-900">{t('verify_status_valid')}</span>
            </div>
            <QrCode className="w-5 h-5 text-emerald-600" />
          </div>

          <div className={`p-3 rounded-2xl flex items-center justify-between border ${
            status === 'authentic'
              ? 'bg-emerald-50 border-emerald-200'
              : status === 'suspicious'
              ? 'bg-amber-50 border-amber-200'
              : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="space-y-0.5">
              <span className="text-[10px] uppercase font-mono text-slate-600 block">{t('verify_blockchain_status')}</span>
              <span className={`text-xs font-bold ${
                status === 'authentic' ? 'text-emerald-900' : status === 'suspicious' ? 'text-amber-900' : 'text-slate-700'
              }`}>
                {status === 'authentic' ? 'Verified on Sepolia' : status === 'suspicious' ? 'Hash Mismatch' : 'Not Registered'}
              </span>
            </div>
            <Lock className="w-5 h-5 text-heritage-gold" />
          </div>

          <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-[10px] uppercase font-mono text-indigo-700 block">{t('verify_gi_validity')}</span>
              <span className="text-xs font-bold text-indigo-900">
                {product.verificationStatus === 'Approved' ? 'GI Approved' : product.verificationStatus}
              </span>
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
