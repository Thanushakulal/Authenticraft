import React, { useState } from 'react';
import type { Product } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { StatusBadge } from '../common/Badge';
import { ProductQRCode } from '../common/ProductQRCode';
import { CheckCircle2, XCircle, AlertCircle, MapPin, User, Tag } from 'lucide-react';
import { productService } from '../../services/productService';
import { useNotification } from '../../context/NotificationContext';

interface ProductApprovalModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: () => void;
  onApprovalComplete?: () => void;
}

export const ProductApprovalModal: React.FC<ProductApprovalModalProps> = ({
  product,
  isOpen,
  onClose,
  onUpdated,
  onApprovalComplete
}) => {
  const { showToast } = useNotification();
  const [isLoading, setIsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string>('');
  const [actionReason, setActionReason] = useState<string>('');
  const [showReasonInput, setShowReasonInput] = useState<'reject' | 'correct' | null>(null);

  if (!product) return null;

  const images = product.productImages && product.productImages.length > 0
    ? product.productImages
    : ['https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=800'];

  const activeImage = selectedImage || images[0];

  const handleNotifyUpdated = () => {
    if (onUpdated) onUpdated();
    if (onApprovalComplete) onApprovalComplete();
  };

  const handleApprove = async () => {
    setIsLoading(true);
    try {
      await productService.approveProduct(product.productId);
      showToast('Product Approved!', `Approved ${product.productName} for GI Registration.`, 'success');
      handleNotifyUpdated();
      onClose();
    } catch (err: any) {
      showToast('Approval Failed', err.message || 'Could not approve product.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReject = async () => {
    setIsLoading(true);
    try {
      await productService.rejectProduct(product.productId, actionReason);
      showToast('Product Rejected', 'Rejection notice recorded for artisan.', 'error');
      handleNotifyUpdated();
      onClose();
    } catch (err: any) {
      showToast('Rejection Failed', err.message || 'Could not reject product.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCorrection = async () => {
    setIsLoading(true);
    try {
      await productService.requestProductCorrection(product.productId, actionReason);
      showToast('Correction Requested', 'Artisan requested to resubmit clearer detail photos.', 'warning');
      handleNotifyUpdated();
      onClose();
    } catch (err: any) {
      showToast('Action Failed', err.message || 'Could not send correction request.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Admin GI Handicraft Verification Inspector" maxWidth="4xl">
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
                <span>Artisan: <strong>{product.artisanName || 'Master Artisan'}</strong> ({product.artisanId})</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <MapPin className="w-4 h-4 text-slate-400" />
                <span>Origin: <strong>{product.origin}</strong></span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <Tag className="w-4 h-4 text-amber-500" />
                <span>GI Registry: <strong>{product.giCategory}</strong></span>
              </div>
            </div>

            <div className="space-y-1">
              <span className="font-semibold text-slate-700 block">Artisan Description:</span>
              <p className="text-slate-600 leading-relaxed bg-amber-50/50 p-3 rounded-xl border border-amber-200/60 max-h-32 overflow-y-auto">
                {product.description}
              </p>
            </div>

            {/* Blockchain Sepolia Registration Status Badge / Link */}
            {product.blockchainStatus === 'registered' || product.blockchainTransactionHash ? (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>✓ Registered on Ethereum Sepolia</span>
                </div>
                {product.blockchainTransactionHash && (
                  <p className="font-mono text-[11px] text-slate-700 flex items-center gap-1">
                    <span>Tx:</span>
                    <a
                      href={`https://sepolia.etherscan.io/tx/${product.blockchainTransactionHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-heritage-indigo hover:underline font-semibold underline truncate max-w-[220px]"
                      title={product.blockchainTransactionHash}
                    >
                      {product.blockchainTransactionHash}
                    </a>
                  </p>
                )}
              </div>
            ) : product.blockchainStatus === 'failed' ? (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1">
                <div className="flex items-center gap-1.5 font-bold text-amber-800">
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                  <span>⚠ Blockchain registration failed</span>
                </div>
                {product.blockchainErrorMessage && (
                  <p className="text-[11px] text-amber-700">{product.blockchainErrorMessage}</p>
                )}
              </div>
            ) : null}
          </div>
        </div>

        {/* Official Product QR Code Section */}
        <ProductQRCode product={product} />

        {/* Reason / Feedback input form */}
        {showReasonInput && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3 text-xs animate-slide-up">
            <label className="font-bold text-slate-800 block">
              {showReasonInput === 'reject' ? 'Specify Reason for Rejection:' : 'Specify Corrections Required by Artisan:'}
            </label>
            <textarea
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder={showReasonInput === 'reject' ? 'e.g. Photo resolution too low or non-authentic craft dyes...' : 'e.g. Please re-upload clearer side angle photo...'}
              rows={2}
              className="w-full p-2.5 rounded-xl border border-amber-300 focus:ring-2 focus:ring-heritage-terracotta"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowReasonInput(null)}>
                Cancel
              </Button>
              <Button
                variant={showReasonInput === 'reject' ? 'primary' : 'gold'}
                size="sm"
                onClick={showReasonInput === 'reject' ? handleReject : handleCorrection}
                isLoading={isLoading}
              >
                Confirm {showReasonInput === 'reject' ? 'Rejection' : 'Correction Request'}
              </Button>
            </div>
          </div>
        )}

        {/* Action Controls */}
        {!showReasonInput && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                className="text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => setShowReasonInput('reject')}
                icon={<XCircle className="w-4 h-4" />}
              >
                Reject Product
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowReasonInput('correct')}
                icon={<AlertCircle className="w-4 h-4" />}
              >
                Request Correction
              </Button>
            </div>

            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={onClose}>
                Close
              </Button>
              <Button
                variant="gold"
                size="sm"
                onClick={handleApprove}
                isLoading={isLoading}
                icon={<CheckCircle2 className="w-4 h-4 text-slate-900" />}
              >
                Approve Product
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
