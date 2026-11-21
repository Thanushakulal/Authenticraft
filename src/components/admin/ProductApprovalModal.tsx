import React, { useState, useEffect } from 'react';
import type { Product, DuplicateCandidate } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { StatusBadge } from '../common/Badge';
import { ProductQRCode } from '../common/ProductQRCode';
import {
  CheckCircle2,
  XCircle,
  AlertCircle,
  MapPin,
  User,
  Tag,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Eye,
  AlertTriangle,
  FileText
} from 'lucide-react';
import { productService } from '../../services/productService';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { EvidenceReportDossier } from './EvidenceReportDossier';

interface ProductApprovalModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: () => void;
  onApprovalComplete?: () => void;
}

export const ProductApprovalModal: React.FC<ProductApprovalModalProps> = ({
  product: initialProduct,
  isOpen,
  onClose,
  onUpdated,
  onApprovalComplete
}) => {
  const { t } = useAuth();
  const { showToast } = useNotification();
  const [currentProduct, setCurrentProduct] = useState<Product | null>(initialProduct);
  const [isLoading, setIsLoading] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [actionReason, setActionReason] = useState<string>('');
  const [overrideJustification, setOverrideJustification] = useState<string>('');
  const [showReasonInput, setShowReasonInput] = useState<'reject' | 'correct' | 'override_approve' | 'exceptional_approve' | null>(null);
  const [selectedCandidateIndex, setSelectedCandidateIndex] = useState<number>(0);
  const [dossierTab, setDossierTab] = useState<'evidence' | 'duplicates'>('evidence');

  useEffect(() => {
    setCurrentProduct(initialProduct);
    setSelectedImage('');
    setActionReason('');
    setOverrideJustification('');
    setShowReasonInput(null);
    setSelectedCandidateIndex(0);
    setDossierTab('evidence');
  }, [initialProduct]);

  if (!currentProduct) return null;

  const product = currentProduct;
  const report = product.verificationReport;

  const images = product.productImages && product.productImages.length > 0
    ? product.productImages
    : ['https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=800'];

  const activeImage = selectedImage || images[0];

  const handleNotifyUpdated = () => {
    if (onUpdated) onUpdated();
    if (onApprovalComplete) onApprovalComplete();
  };

  const handleReanalyze = async () => {
    setIsReanalyzing(true);
    try {
      const res = await productService.reanalyzeProduct(product.productId);
      setCurrentProduct(res);
      showToast('Analysis Refreshed', 'AI duplicate analysis has been re-evaluated.', 'success');
      if (onUpdated) onUpdated();
    } catch (err: any) {
      showToast('Re-analysis Failed', err.message || 'Could not re-run AI analysis.', 'error');
    } finally {
      setIsReanalyzing(false);
    }
  };

  const handleApprove = async (isExceptional: boolean = false) => {
    if (report?.blockchainConflictDetected) {
      showToast('Approval Strictly Blocked', 'Cryptographic conflict detected on-chain. On-chain uniqueness prevents duplicate registration.', 'error');
      return;
    }

    if (!report || report.status === 'pending') {
      showToast('Approval Blocked', 'AI duplicate verification is still in progress. Please wait for completion.', 'warning');
      return;
    }

    if (report.status === 'failed') {
      showToast('Approval Blocked', 'AI duplicate verification failed. Please re-run analysis first.', 'error');
      return;
    }

    const isHighRisk = (report.maxSimilarityScore || 0) >= 92.0 || report.status === 'confirmed_duplicate';

    if (isHighRisk && !isExceptional) {
      setShowReasonInput('exceptional_approve');
      return;
    }

    if (isHighRisk && isExceptional && (!overrideJustification || overrideJustification.trim().length < 20)) {
      setShowReasonInput('exceptional_approve');
      return;
    }

    if (report.status === 'flagged' && (!overrideJustification || overrideJustification.trim().length < 10)) {
      setShowReasonInput('override_approve');
      return;
    }

    setIsLoading(true);
    try {
      await productService.approveProduct(
        product.productId,
        overrideJustification ? overrideJustification.trim() : undefined,
        actionReason.trim() || undefined,
        isExceptional
      );
      showToast('Product Approved!', `Approved ${product.productName} and registered on Ethereum Sepolia.`, 'success');
      handleNotifyUpdated();
      onClose();
    } catch (err: any) {
      showToast('Approval Failed', err.message || 'Could not approve product.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReject = async () => {
    if (!actionReason || !actionReason.trim()) {
      showToast('Reason Required', 'Please specify a rejection reason.', 'warning');
      return;
    }

    setIsLoading(true);
    try {
      await productService.rejectProduct(product.productId, actionReason.trim());
      showToast('Product Rejected', 'Rejection decision recorded with evidence.', 'error');
      handleNotifyUpdated();
      onClose();
    } catch (err: any) {
      showToast('Rejection Failed', err.message || 'Could not reject product.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCorrection = async () => {
    if (!actionReason || !actionReason.trim()) {
      showToast('Notes Required', 'Please specify what corrections the artisan must provide.', 'warning');
      return;
    }

    setIsLoading(true);
    try {
      await productService.requestProductCorrection(product.productId, actionReason.trim());
      showToast('Correction Requested', 'Correction request recorded for artisan.', 'warning');
      handleNotifyUpdated();
      onClose();
    } catch (err: any) {
      showToast('Action Failed', err.message || 'Could not send correction request.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const rankedCandidates: DuplicateCandidate[] = report?.rankedCandidates || [];
  const activeCandidate = rankedCandidates[selectedCandidateIndex] || rankedCandidates[0] || null;

  const hasCryptoConflict = !!report?.blockchainConflictDetected;
  const isHighRiskVisual = !hasCryptoConflict && (report?.status === 'confirmed_duplicate' || (report?.maxSimilarityScore || 0) >= 92.0);
  const isFlagged = report && report.status === 'flagged';
  const isPendingReport = !report || report.status === 'pending';
  const isFailedReport = report && report.status === 'failed';

  const isApproved = (product.status === 'approved') || (product.verificationStatus || '').toLowerCase() === 'approved';
  const isRejected = (product.status === 'rejected') || (product.verificationStatus || '').toLowerCase() === 'rejected';

  // Public verification URL
  const defaultProductionUrl = 'https://authenticraft-seven.vercel.app';
  const envFrontendUrl = (import.meta as any).env?.VITE_FRONTEND_URL;
  const baseUrl = envFrontendUrl && !envFrontendUrl.includes('localhost') && !envFrontendUrl.includes('127.0.0.1')
    ? envFrontendUrl
    : (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : defaultProductionUrl);
  const verificationUrl = `${baseUrl.replace(/\/$/, '')}/verify?productId=${encodeURIComponent(product.productId)}`;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isApproved
          ? t('admin_modal_approved_title')
          : isRejected
          ? t('admin_modal_rejected_title')
          : t('admin_modal_pending_title')
      }
      maxWidth="4xl"
    >
      <div className="space-y-6">
        {/* Main Grid: Images Preview + Metadata */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Multi-angle Images Gallery */}
          <div className="space-y-3">
            <div className="relative rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 aspect-square flex items-center justify-center">
              <img src={activeImage} alt={product.productName} className="w-full h-full object-cover" />
              <div className="absolute top-2 left-2 bg-slate-900/80 text-white text-[10px] px-2.5 py-1 rounded-full font-mono">
                {product.productId}
              </div>
            </div>

            {/* Thumbnails list */}
            <div className="flex gap-2 overflow-x-auto pb-1">
              {images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedImage(img)}
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                    activeImage === img ? 'border-heritage-terracotta scale-95 shadow-md' : 'border-slate-200 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={`Slot ${i}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>

          {/* Product Details & GI Metadata */}
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-mono text-slate-500 uppercase">{product.giCategory}</span>
              <StatusBadge status={product.verificationStatus} />
            </div>

            <div>
              <h2 className="text-lg font-heritage font-bold text-slate-900">{product.productName}</h2>
              <p className="text-[11px] text-slate-500 font-mono">Submitted: {product.creationDate}</p>
            </div>

            <div className="space-y-2 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
              <div className="flex items-center gap-2 text-slate-700">
                <User className="w-4 h-4 text-heritage-terracotta" />
                <span>{t('verify_master_artisan')}: <strong>{product.artisanName || 'Master Artisan'}</strong> ({product.artisanId})</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <MapPin className="w-4 h-4 text-slate-400" />
                <span>{t('verify_geo_origin')}: <strong>{product.origin}</strong></span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <Tag className="w-4 h-4 text-amber-500" />
                <span>{t('cert_gi_category')}: <strong>{product.giCategory}</strong></span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="font-semibold text-slate-700 block">{t('add_product_desc_label')}:</span>
              <p className="text-slate-600 leading-relaxed bg-amber-50/50 p-3 rounded-xl border border-amber-200/60 max-h-28 overflow-y-auto">
                {product.description}
              </p>
            </div>

            {/* Provenance & Blockchain Status Card */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">{t('admin_label_gi_status')}:</span>
                <span
                  className={`px-2.5 py-0.5 rounded-full font-mono font-bold text-[11px] ${
                    isApproved
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : isRejected
                      ? 'bg-rose-100 text-rose-800 border border-rose-300'
                      : 'bg-amber-100 text-amber-800 border border-amber-300'
                  }`}
                >
                  {isApproved ? t('badge_gi_approved') : isRejected ? t('badge_gi_rejected') : t('badge_pending_gi_review')}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">{t('admin_label_bc_status')}:</span>
                {product.blockchainStatus === 'registered' ? (
                  <span className="px-2.5 py-0.5 rounded-full font-mono font-bold text-[11px] bg-emerald-100 text-emerald-800 border border-emerald-300">
                    {t('badge_registered_sepolia')}
                  </span>
                ) : product.blockchainStatus === 'failed' ? (
                  <span className="px-2.5 py-0.5 rounded-full font-mono font-bold text-[11px] bg-rose-100 text-rose-800 border border-rose-300">
                    {t('badge_registration_failed')}
                  </span>
                ) : product.blockchainStatus === 'pending' ? (
                  <span className="px-2.5 py-0.5 rounded-full font-mono font-bold text-[11px] bg-blue-100 text-blue-800 border border-blue-200 animate-pulse">
                    {t('badge_on_chain_pending')}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full font-mono text-[11px] bg-slate-200 text-slate-700">
                    {t('badge_not_registered_onchain')}
                  </span>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
                <div className="flex items-start gap-1 font-mono text-[11px] text-slate-600">
                  <span className="font-semibold shrink-0">{t('admin_label_tx_hash')}:</span>
                  {product.blockchainTransactionHash ? (
                    <a
                      href={`https://sepolia.etherscan.io/tx/${product.blockchainTransactionHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-heritage-indigo hover:underline font-semibold underline truncate max-w-[210px]"
                      title={product.blockchainTransactionHash}
                    >
                      {product.blockchainTransactionHash} ↗
                    </a>
                  ) : (
                    <span className="text-slate-400 italic">{t('admin_no_tx_recorded')}</span>
                  )}
                </div>

                <div className="flex items-center gap-1 font-mono text-[11px] text-slate-600">
                  <span className="font-semibold shrink-0">{t('admin_label_public_link')}:</span>
                  <a
                    href={verificationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-heritage-terracotta hover:underline font-semibold underline truncate max-w-[210px]"
                    title={verificationUrl}
                  >
                    /verify?productId={product.productId} ↗
                  </a>
                </div>

                {product.blockchainStatus === 'failed' && product.blockchainErrorMessage && (
                  <p className="text-[11px] text-rose-700 font-sans mt-1">
                    Error: {product.blockchainErrorMessage}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* AI DUPLICATE SCREENING EVIDENCE SECTION */}
        <div className="rounded-3xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-heritage-indigo/10 text-heritage-indigo flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-heritage font-bold text-slate-900 text-sm">{t('ai_dossier_title')}</h3>
                <p className="text-[10px] text-slate-500 font-mono">
                  {t('ai_dossier_model')}: {report?.modelVersion || 'CLIP ViT-B/32'} • {t('ai_dossier_checked')}: {report?.analyzedAt ? new Date(report.analyzedAt).toLocaleString() : t('ai_status_analyzing')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!report || report.status === 'pending' ? (
                <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-blue-100 text-blue-800 border border-blue-200 animate-pulse">
                  ⏳ {t('ai_status_analyzing')}
                </span>
              ) : report.status === 'clear' ? (
                <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> {t('ai_status_clear')} ({report.maxSimilarityScore}%)
                </span>
              ) : report.status === 'flagged' ? (
                <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> {t('ai_status_flagged')} ({report.maxSimilarityScore}%)
                </span>
              ) : isHighRiskVisual ? (
                <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-rose-100 text-rose-900 border border-rose-300 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600" /> {t('ai_status_high_risk')} ({report.maxSimilarityScore}%)
                </span>
              ) : hasCryptoConflict ? (
                <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-red-100 text-red-800 border border-red-300 flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5 text-red-600" /> {t('ai_status_duplicate')} ({report.maxSimilarityScore}%)
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-slate-200 text-slate-700">
                  {t('ai_status_failed')}
                </span>
              )}

              {!isApproved && !isRejected && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleReanalyze}
                  isLoading={isReanalyzing}
                  icon={<RefreshCw className={`w-3.5 h-3.5 ${isReanalyzing ? 'animate-spin' : ''}`} />}
                >
                  {t('ai_btn_rescan')}
                </Button>
              )}
            </div>
          </div>

          {/* Dossier Tabs: GI Statutory Evidence vs Visual Duplicate Screening */}
          <div className="flex items-center gap-2 border-b border-slate-200/80 pb-3">
            <button
              type="button"
              onClick={() => setDossierTab('evidence')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold font-mono transition-all flex items-center gap-1.5 ${
                dossierTab === 'evidence'
                  ? 'bg-heritage-indigo text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              GI Evidence Dossier
              {report?.evidenceReport?.evidenceItems && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  dossierTab === 'evidence' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                }`}>
                  {report.evidenceReport.evidenceItems.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setDossierTab('duplicates')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold font-mono transition-all flex items-center gap-1.5 ${
                dossierTab === 'duplicates'
                  ? 'bg-heritage-indigo text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Visual Duplicate Screening
              {rankedCandidates.length > 0 && (
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  dossierTab === 'duplicates' ? 'bg-amber-400 text-slate-900 font-bold' : 'bg-amber-100 text-amber-900'
                }`}>
                  {rankedCandidates.length}
                </span>
              )}
            </button>
          </div>

          {/* Tab 1: GI Statutory Evidence Dossier */}
          {dossierTab === 'evidence' && (
            <EvidenceReportDossier product={product} />
          )}

          {/* Tab 2: Visual Motif & Candidate Screening */}
          {dossierTab === 'duplicates' && (
            <>
              {/* Cryptographic collision alert */}
              {hasCryptoConflict && (
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-900 space-y-1 text-xs">
                  <div className="flex items-center gap-2 font-bold text-red-700">
                    <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{t('ai_crypto_collision_title')}</span>
                  </div>
                  <p className="text-[11px] text-red-700 font-mono">
                    {report?.blockchainConflictDetails || 'Exact deterministic hash or contract conflict with another registered product.'}
                  </p>
                </div>
              )}

          {/* Visual motif screening skipped alert */}
          {report?.visualMotifScreeningSkipped && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1 text-xs">
              <div className="flex items-center gap-2 font-bold text-amber-800">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Visual-Motif Screening Unavailable</span>
              </div>
              <p className="text-[11px] text-amber-700 font-sans">
                {report?.scopeLimitation || 'Visual-motif comparison was skipped because GI category is missing or unspecified. Exact cryptographic and perceptual photograph checks were completed across all records.'}
              </p>
            </div>
          )}

          {/* Human readable findings & recommendation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-1">
              <span className="font-mono text-[10px] text-slate-400 uppercase font-bold block">{t('ai_findings_title')}</span>
              <p className="text-slate-700 leading-relaxed font-sans">
                {report?.findings || 'Screening in progress. Embeddings are being compared against registered craft records.'}
              </p>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-1">
              <span className="font-mono text-[10px] text-slate-400 uppercase font-bold block">{t('ai_recommendation_title')}</span>
              <p className="text-slate-700 leading-relaxed font-sans">
                {report?.recommendation || 'Wait for automated screening before making an approval decision.'}
              </p>
            </div>
          </div>

          {/* Ranked Candidates Side-by-Side Comparison */}
          {rankedCandidates.length > 0 ? (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-heritage-indigo" />
                  {t('ai_closest_matches')} ({rankedCandidates.length})
                </span>
                {rankedCandidates.length > 1 && (
                  <div className="flex gap-1">
                    {rankedCandidates.map((c, idx) => (
                      <button
                        key={idx}
                        onClick={() => setSelectedCandidateIndex(idx)}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-all ${
                          selectedCandidateIndex === idx
                            ? 'bg-heritage-indigo text-white'
                            : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        Match #{idx + 1} ({c.similarityScore}%)
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {activeCandidate && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    {/* Left: Submitted Product */}
                    <div className="space-y-1.5 text-center sm:text-left">
                      <span className="text-[10px] font-mono text-slate-400 uppercase font-bold block">
                        {t('ai_submitted_craft')} ({activeCandidate.sourceView || 'Front'})
                      </span>
                      <div className="w-full h-36 rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                        <img src={activeImage} alt={product.productName} className="w-full h-full object-cover" />
                      </div>
                      <p className="font-bold text-slate-800 text-xs truncate">{product.productName}</p>
                      <p className="text-[10px] text-slate-500 font-mono">ID: {product.productId}</p>
                    </div>

                    {/* Right: Matched Candidate */}
                    <div className="space-y-1.5 text-center sm:text-left">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono text-slate-400 uppercase font-bold">
                          {t('ai_matched_craft')} ({activeCandidate.matchedView || 'Reference'})
                        </span>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                          {activeCandidate.similarityScore}% Match
                        </span>
                      </div>
                      <div className="w-full h-36 rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                        <img
                          src={activeCandidate.matchedImageUrl || 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=800'}
                          alt={activeCandidate.productName}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="font-bold text-slate-800 text-xs truncate">{activeCandidate.productName}</p>
                      <p className="text-[10px] text-slate-500 font-mono">
                        {t('verify_master_artisan')}: {activeCandidate.artisanName} • {activeCandidate.isRegisteredOnChain ? '✓ On-Chain' : 'Pending'}
                      </p>
                    </div>
                  </div>

                  {/* Matching reasons */}
                  {activeCandidate.matchReasons && activeCandidate.matchReasons.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                      {activeCandidate.matchReasons.map((r, i) => (
                        <span key={i} className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                          • {r}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="p-3 bg-white rounded-2xl border border-slate-200 text-center text-xs text-slate-500 font-mono">
              ✓ {t('ai_no_matches')}
            </div>
          )}
            </>
          )}
        </div>

        {/* Official Product QR Code Section */}
        <ProductQRCode product={product} />

        {/* Exceptional Review Justification Box (When High Risk 92%+) */}
        {showReasonInput === 'exceptional_approve' && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 space-y-3 text-xs animate-slide-up">
            <div className="flex items-center gap-2 text-rose-900 font-bold">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>{t('ai_exceptional_title')}</span>
            </div>
            <p className="text-slate-700 leading-relaxed text-[11px]">
              {t('ai_exceptional_desc')}
            </p>
            <textarea
              value={overrideJustification}
              onChange={(e) => setOverrideJustification(e.target.value)}
              placeholder="e.g. Physically inspected artisan workshop in Channapatna. Confirmed hand-lathed vegetable lac dye craftsmanship with verified artisan hallmark distinct from registry candidate..."
              rows={3}
              className="w-full p-2.5 rounded-xl border border-rose-300 focus:ring-2 focus:ring-heritage-terracotta text-xs"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Minimum 20 characters ({overrideJustification.trim().length}/20)</span>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setShowReasonInput(null)}>
                  {t('btn_cancel')}
                </Button>
                <Button
                  variant="gold"
                  size="sm"
                  onClick={() => handleApprove(true)}
                  isLoading={isLoading}
                  disabled={overrideJustification.trim().length < 20}
                >
                  {t('ai_btn_confirm_exceptional')}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Override Justification Box (When Flagged) */}
        {showReasonInput === 'override_approve' && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 space-y-3 text-xs animate-slide-up">
            <div className="flex items-center gap-2 text-amber-900 font-bold">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <span>{t('ai_override_title')}</span>
            </div>
            <p className="text-slate-700 leading-relaxed text-[11px]">
              {t('ai_override_desc')}
            </p>
            <textarea
              value={overrideJustification}
              onChange={(e) => setOverrideJustification(e.target.value)}
              placeholder="e.g. Inspected fine wood grain carving and verified artisan distinctive hallmarks differentiate this craft from candidate..."
              rows={3}
              className="w-full p-2.5 rounded-xl border border-amber-300 focus:ring-2 focus:ring-heritage-terracotta text-xs"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500">
              <span>Minimum 10 characters ({overrideJustification.trim().length}/10)</span>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setShowReasonInput(null)}>
                  {t('btn_cancel')}
                </Button>
                <Button
                  variant="gold"
                  size="sm"
                  onClick={() => handleApprove(false)}
                  isLoading={isLoading}
                  disabled={overrideJustification.trim().length < 10}
                >
                  {t('ai_btn_confirm_override')}
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Rejection / Correction Input Form */}
        {(showReasonInput === 'reject' || showReasonInput === 'correct') && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3 text-xs animate-slide-up">
            <label className="font-bold text-slate-800 block">
              {showReasonInput === 'reject' ? t('admin_notes_label') : t('admin_notes_label')}
            </label>
            <textarea
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder={showReasonInput === 'reject' ? t('admin_notes_placeholder') : t('admin_notes_placeholder')}
              rows={2}
              className="w-full p-2.5 rounded-xl border border-amber-300 focus:ring-2 focus:ring-heritage-terracotta text-xs"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowReasonInput(null)}>
                {t('btn_cancel')}
              </Button>
              <Button
                variant={showReasonInput === 'reject' ? 'primary' : 'gold'}
                size="sm"
                onClick={showReasonInput === 'reject' ? handleReject : handleCorrection}
                isLoading={isLoading}
              >
                {showReasonInput === 'reject' ? t('admin_btn_reject') : t('admin_btn_request_correction')}
              </Button>
            </div>
          </div>
        )}

        {/* Action Controls */}
        {isApproved ? (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-2 text-emerald-800 text-xs font-semibold bg-emerald-50 px-3.5 py-2 rounded-2xl border border-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{t('admin_approved_finalized_msg')}</span>
            </div>
            <Button variant="primary" size="sm" onClick={onClose}>
              {t('btn_close')}
            </Button>
          </div>
        ) : isRejected ? (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-2 text-rose-800 text-xs font-semibold bg-rose-50 px-3.5 py-2 rounded-2xl border border-rose-200">
              <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{t('admin_rejected_finalized_msg')}{product.rejectionReason ? `: ${product.rejectionReason}` : ''}</span>
            </div>
            <Button variant="primary" size="sm" onClick={onClose}>
              {t('btn_close')}
            </Button>
          </div>
        ) : !showReasonInput ? (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => setShowReasonInput('reject')}
                icon={<XCircle className="w-4 h-4" />}
              >
                {t('admin_btn_reject')}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowReasonInput('correct')}
                icon={<AlertCircle className="w-4 h-4" />}
              >
                {t('admin_btn_request_correction')}
              </Button>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={onClose}>
                {t('btn_close')}
              </Button>

              {hasCryptoConflict ? (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-red-600 font-bold">⛔ {t('ai_crypto_collision_title')}</span>
                  <Button variant="gold" size="sm" disabled title="Cryptographic conflict cannot be approved">
                    {t('admin_btn_approve_polygon')}
                  </Button>
                </div>
              ) : isHighRiskVisual ? (
                <Button
                  variant="gold"
                  size="sm"
                  onClick={() => setShowReasonInput('exceptional_approve')}
                  icon={<ShieldAlert className="w-4 h-4 text-rose-800" />}
                >
                  {t('ai_btn_exceptional_approve')}
                </Button>
              ) : isFlagged ? (
                <Button
                  variant="gold"
                  size="sm"
                  onClick={() => setShowReasonInput('override_approve')}
                  icon={<ShieldAlert className="w-4 h-4 text-amber-800" />}
                >
                  {t('ai_btn_override_approve')}
                </Button>
              ) : isPendingReport || isFailedReport ? (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-amber-700">Requires AI Screening</span>
                  <Button variant="gold" size="sm" disabled title="Wait for AI duplicate screening to complete">
                    {t('admin_btn_approve_polygon')}
                  </Button>
                </div>
              ) : (
                <Button
                  variant="gold"
                  size="sm"
                  onClick={() => handleApprove(false)}
                  isLoading={isLoading}
                  icon={<CheckCircle2 className="w-4 h-4 text-slate-900" />}
                >
                  {t('admin_btn_approve_polygon')}
                </Button>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
};
