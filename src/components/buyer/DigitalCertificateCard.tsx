import React, { useRef } from 'react';
import type { Certificate, Product } from '../../types';
import { Button } from '../common/Button';
import {
  ShieldCheck,
  Printer,
  Lock,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Clock,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface DigitalCertificateCardProps {
  certificate: Certificate | null;
  product?: Product | null;
}

export const DigitalCertificateCard: React.FC<DigitalCertificateCardProps> = ({ certificate, product }) => {
  const { t } = useAuth();
  const certRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    window.print();
  };

  // Determine eligibility based on GI authority approval AND confirmed blockchain registration
  const vStatus = (product?.verificationStatus || product?.status || '').toString().toLowerCase().trim();
  const bcStatus = (product?.blockchainStatus || '').toString().toLowerCase().trim();
  const isApproved = vStatus === 'approved';
  const isRegistered = bcStatus === 'registered';
  const isEligible = (isApproved && isRegistered) || !!certificate;

  // If not eligible for an official certificate, render honest contextual status
  if (!isEligible) {
    const isRejected = vStatus === 'rejected' || product?.status === 'rejected';
    const isCorrectionRequested = vStatus === 'correction_requested' || product?.status === 'correction_requested';
    const isPendingApproval = vStatus === 'pending' || product?.status === 'pending';
    const isAwaitingBlockchain = isApproved && bcStatus !== 'registered';

    let title = t('cert_not_issued_title');
    let description = t('cert_not_issued_desc');
    let badgeBorder = 'border-amber-200';
    let badgeBg = 'bg-amber-50/70';
    let icon = <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />;

    if (isRejected) {
      title = t('cert_status_rejected');
      description = product?.rejectionReason
        ? `This craft was rejected by the GI Authority: "${product.rejectionReason}". Provenance certificates are only issued for authentic GI crafts approved by the registry.`
        : 'This craft was rejected during GI Authority review. Provenance certificates are not issued for rejected submissions.';
      badgeBorder = 'border-red-200';
      badgeBg = 'bg-red-50/70';
      icon = <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />;
    } else if (isCorrectionRequested) {
      title = t('cert_status_correction');
      description = product?.rejectionReason
        ? `The GI Authority requested modifications: "${product.rejectionReason}". The certificate will be issued after the artisan updates and resubmits the craft for approval.`
        : 'The GI Authority has requested corrections for this craft. The provenance certificate will be issued once resubmitted and approved.';
      badgeBorder = 'border-amber-200';
      badgeBg = 'bg-amber-50/70';
      icon = <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />;
    } else if (isPendingApproval) {
      title = t('cert_status_pending');
      description = 'This craft is currently undergoing visual and provenance review by the Geographical Indications Authority. A digital provenance certificate will be minted upon official approval.';
      badgeBorder = 'border-blue-200';
      badgeBg = 'bg-blue-50/70';
      icon = <Clock className="w-12 h-12 text-blue-500 mx-auto" />;
    } else if (isAwaitingBlockchain) {
      title = t('cert_status_approved_pending');
      description = bcStatus === 'failed'
        ? 'Product was approved by the GI Authority, but the blockchain registration transaction failed. An administrator will reconcile or retry registration before the certificate activates.'
        : 'Product has been approved by the GI Authority. The blockchain registration transaction is currently confirming on the Ethereum Sepolia network. The certificate will activate once confirmed.';
      badgeBorder = 'border-amber-200';
      badgeBg = 'bg-amber-50/70';
      icon = <RefreshCw className="w-12 h-12 text-amber-600 mx-auto animate-spin" />;
    }

    return (
      <div className={`rounded-3xl border ${badgeBorder} ${badgeBg} p-8 text-center space-y-4 shadow-sm text-slate-900`}>
        {icon}
        <h3 className="text-lg font-heritage font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
          {description}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2 text-[11px] font-mono font-semibold">
          <span className={`px-2.5 py-1 rounded-full border ${isApproved ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : isRejected ? 'bg-red-100 text-red-800 border-red-300' : 'bg-amber-100 text-amber-800 border-amber-300'}`}>
            GI Approval: {isApproved ? '✓ Approved' : isRejected ? '✕ Rejected' : isCorrectionRequested ? '⚠️ Corrections' : '⏳ Pending'}
          </span>
          <span className={`px-2.5 py-1 rounded-full border ${isRegistered ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : bcStatus === 'failed' ? 'bg-red-100 text-red-800 border-red-300' : 'bg-slate-100 text-slate-700 border-slate-300'}`}>
            Blockchain: {isRegistered ? '✓ Sepolia Registered' : bcStatus === 'failed' ? '✕ Failed' : '⏳ Pending'}
          </span>
        </div>
      </div>
    );
  }

  // Construct verified certificate data from real product and blockchain records
  const pId = product?.productId || (product as any)?.id || certificate?.productId || '';
  const txHash = product?.blockchainTransactionHash || product?.blockchainTransactionId || certificate?.blockchainTransactionId || '';
  const contractAddress = product?.blockchainContractAddress || '0x6a0d9441daE218bB818A842546aac78a62559e4C';
  const provenanceHash = product?.blockchainProductHash || '';

  const certData = {
    certificateId: certificate?.certificateId || product?.certificateId || `CERT-${pId.slice(-8).toUpperCase()}`,
    productName: certificate?.productName || product?.productName || 'Authentic GI Craft',
    productId: pId,
    giCategory: certificate?.giCategory || product?.giCategory || 'Authentic GI Handicraft',
    artisanName: certificate?.artisanName || product?.artisanName || 'Master Artisan',
    artisanId: certificate?.artisanId || product?.artisanId || '',
    origin: certificate?.origin || product?.origin || (product as any)?.placeOfOrigin || 'Registered Geographical Region',
    blockchainTransactionId: txHash,
    blockchainContractAddress: contractAddress,
    blockchainProductHash: provenanceHash,
    blockchainBlockNumber: product?.blockchainBlockNumber,
    issueDate: product?.blockchainRegisteredAt
      ? new Date(product.blockchainRegisteredAt).toISOString().split('T')[0]
      : (product?.creationDate || new Date().toISOString().split('T')[0])
  };

  const productImage =
    product?.productImages?.[0] ||
    (product as any)?.images?.[0]?.url ||
    'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=800';

  const explorerUrl = txHash ? `https://sepolia.etherscan.io/tx/${txHash}` : '';
  const contractUrl = `https://sepolia.etherscan.io/address/${contractAddress}`;

  return (
    <div className="space-y-4">
      {/* Scoped Print CSS for window.print() */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-certificate-section, #printable-certificate-section * {
            visibility: visible;
          }
          #printable-certificate-section {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            margin: 0;
            padding: 24px;
            background: white !important;
            color: black !important;
            box-shadow: none !important;
            border: 4px double #78350f !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      {/* Formal Printable Certificate Frame */}
      <div
        id="printable-certificate-section"
        ref={certRef}
        className="relative bg-white border-[6px] border-double border-amber-800/40 p-6 sm:p-10 rounded-2xl shadow-2xl overflow-hidden text-slate-900 bg-silk-pattern"
      >
        {/* Heritage Corner Ornaments */}
        <div className="absolute top-2 left-2 w-8 h-8 border-t-2 border-l-2 border-heritage-gold"></div>
        <div className="absolute top-2 right-2 w-8 h-8 border-t-2 border-r-2 border-heritage-gold"></div>
        <div className="absolute bottom-2 left-2 w-8 h-8 border-b-2 border-l-2 border-heritage-gold"></div>
        <div className="absolute bottom-2 right-2 w-8 h-8 border-b-2 border-r-2 border-heritage-gold"></div>

        <div className="relative z-10 space-y-6">
          {/* Certificate Header */}
          <div className="text-center space-y-1.5 border-b border-amber-900/20 pb-4">
            <div className="flex justify-center mb-2">
              <div className="w-14 h-14 rounded-full bg-heritage-terracotta text-white flex items-center justify-center shadow-lg border-2 border-heritage-gold">
                <ShieldCheck className="w-8 h-8" />
              </div>
            </div>
            <h2 className="text-2xl sm:text-3xl font-heritage font-bold tracking-widest text-slate-900 uppercase">
              {t('cert_title')}
            </h2>
            <p className="text-xs font-heritage font-semibold uppercase tracking-widest text-heritage-terracotta">
              {t('cert_subtitle')}
            </p>
            <div className="flex items-center justify-center gap-3 pt-1 text-[11px] font-mono text-slate-500">
              <span>{t('cert_product_id')}: <strong className="text-slate-800">{certData.certificateId}</strong></span>
              <span>•</span>
              <span>Issued: <strong className="text-slate-800">{certData.issueDate}</strong></span>
            </div>
          </div>

          {/* Certificate Body */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            {/* Craft Image & Verification Seal */}
            <div className="md:col-span-1 flex flex-col items-center text-center">
              <div className="w-36 h-36 rounded-2xl overflow-hidden border-4 border-heritage-gold shadow-md bg-slate-900 mb-2.5">
                <img src={productImage} alt={certData.productName} className="w-full h-full object-cover" />
              </div>
              <span className="text-[10px] font-mono bg-emerald-50 text-emerald-800 px-3 py-1 rounded-full font-bold flex items-center gap-1.5 border border-emerald-300 shadow-sm">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                {t('cert_blockchain_verified')}
              </span>
              <span className="text-[9px] font-mono text-slate-500 mt-1">
                Ethereum Sepolia Testnet
              </span>
            </div>

            {/* Core Provenance Details */}
            <div className="md:col-span-2 space-y-3 text-xs">
              <div className="border-b border-slate-200 pb-2">
                <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_product_name')}</span>
                <span className="text-lg font-bold font-heritage text-slate-900">{certData.productName}</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_product_id')}</span>
                  <span className="font-mono font-bold text-slate-800 text-xs">{certData.productId}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_gi_category')}</span>
                  <span className="font-semibold text-slate-800">{certData.giCategory}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_artisan')}</span>
                  <span className="font-bold text-heritage-terracotta text-sm">{certData.artisanName}</span>
                  {certData.artisanId && (
                    <span className="text-[10px] text-slate-500 block font-mono">ID: {certData.artisanId}</span>
                  )}
                </div>
                <div>
                  <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_origin')}</span>
                  <span className="font-medium text-slate-800">{certData.origin}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
                <div>
                  <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_blockchain_network')}</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-slate-800 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-amber-700" /> Ethereum Sepolia (11155111)
                    </span>
                    {contractUrl && (
                      <a
                        href={contractUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-mono text-heritage-terracotta hover:underline no-print flex items-center gap-0.5"
                        title="View Smart Contract on Sepolia Etherscan"
                      >
                        (Contract <ExternalLink className="w-2.5 h-2.5 inline" />)
                      </a>
                    )}
                  </div>
                </div>
                {certData.blockchainBlockNumber && (
                  <div>
                    <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_block_number')}</span>
                    <span className="font-mono font-semibold text-slate-800">#{certData.blockchainBlockNumber}</span>
                  </div>
                )}
              </div>

              {/* On-Chain Transaction Hash */}
              <div className="pt-1">
                <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_contract_hash')}</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-mono text-[10px] bg-slate-100 p-2 rounded-lg text-slate-800 block truncate flex-1 border border-slate-200">
                    {certData.blockchainTransactionId || 'Registered On-Chain (Hash Available via Etherscan)'}
                  </span>
                  {explorerUrl && (
                    <a
                      href={explorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg bg-heritage-gold/20 hover:bg-heritage-gold/30 text-heritage-terracotta transition-colors shrink-0 flex items-center gap-1 text-[11px] font-semibold no-print"
                      title={t('cert_view_etherscan')}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              {/* Cryptographic Provenance Hash (if stored) */}
              {certData.blockchainProductHash && (
                <div>
                  <span className="text-[10px] uppercase font-mono text-slate-500 block">{t('cert_provenance_hash')}</span>
                  <span className="font-mono text-[10px] bg-amber-50/60 p-1.5 rounded text-amber-900 block truncate border border-amber-200">
                    {certData.blockchainProductHash}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Certificate Footer / Legal Guarantee */}
          <div className="pt-4 border-t border-amber-900/20 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <div className="space-y-0.5">
              <span className="text-[10px] font-mono uppercase text-slate-500 tracking-wider block">
                {t('cert_official_seal')}
              </span>
              <p className="text-[11px] text-slate-600 max-w-md italic">
                This document certifies that the handicraft listed above is recognized under the Geographical Indications Registry of India and permanently anchored to the Ethereum Sepolia ledger.
              </p>
            </div>
            <div className="text-center shrink-0 border-t sm:border-t-0 sm:border-l border-amber-900/10 pt-2 sm:pt-0 sm:pl-6">
              <div className="font-heritage font-bold text-xs text-slate-900 tracking-wide">
                {t('cert_director_sig')}
              </div>
              <span className="text-[9px] font-mono text-emerald-700 font-semibold block mt-0.5">
                Cryptographically Signed & Timestamped
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap justify-end gap-3 no-print">
        {explorerUrl && (
          <a
            href={explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm transition-all"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {t('cert_view_etherscan')}
          </a>
        )}
        <Button variant="gold" onClick={handlePrint} icon={<Printer className="w-4 h-4" />}>
          {t('cert_btn_download')}
        </Button>
      </div>
    </div>
  );
};
