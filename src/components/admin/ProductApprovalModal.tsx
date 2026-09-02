import React, { useState } from 'react';
import type { Product } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { StatusBadge } from '../common/Badge';
import { CheckCircle2, XCircle, AlertCircle, ShieldCheck, MapPin, User, Tag, Calendar, Eye } from 'lucide-react';
import { productService } from '../../services/productService';
import { useNotification } from '../../context/NotificationContext';

interface ProductApprovalModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

export const ProductApprovalModal: React.FC<ProductApprovalModalProps> = ({
  product,
  isOpen,
  onClose,
  onUpdated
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

  const handleApprove = async () => {
    setIsLoading(true);
    try {
      await productService.approveProduct(product.productId);
      showToast('Product Approved!', `${product.productName} is now ready for Polygon Blockchain Certification.`, 'success');
      onUpdated();
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  const handleReject = async () => {
    setIsLoading(true);
    try {
      await productService.rejectProduct(product.productId, actionReason);
      showToast('Product Rejected', 'Rejection notice sent to artisan.', 'error');
      onUpdated();
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  const handleCorrection = async () => {
    setIsLoading(true);
    try {
      await productService.requestProductCorrection(product.productId, actionReason);
      showToast('Correction Requested', 'Artisan requested to resubmit clearer detail photos.', 'warning');
      onUpdated();
      onClose();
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
                  className={`w-16 h-16 rounded-xl overflow-hidden border-2 transition-all shrink-0 ${
                    activeImage === img ? 'border-heritage-terracotta scale-105 shadow' : 'border-slate-200 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt={`Angle ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-500 font-mono">
              Total {images.length} multi-angle reference photos uploaded by artisan for AI baseline matching.
            </p>
          </div>

          {/* Product & Artisan Metadata */}
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <StatusBadge status={product.verificationStatus} size="lg" />
              <span className="text-[10px] text-slate-400 font-mono">Created: {product.createdAt}</span>
            </div>

            <div>
              <h3 className="text-xl font-heritage font-bold text-slate-900">{product.productName}</h3>
              <p className="text-xs text-heritage-terracotta font-mono font-semibold mt-0.5">{product.productId}</p>
            </div>

            <div className="p-3 bg-amber-50/60 rounded-xl border border-amber-200/60 space-y-2">
              <div className="flex items-center gap-2 text-slate-700">
                <Tag className="w-4 h-4 text-heritage-terracotta shrink-0" />
                <span>GI Category: <strong className="text-slate-900">{product.giCategory}</strong></span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <MapPin className="w-4 h-4 text-heritage-terracotta shrink-0" />
                <span>Origin: <strong className="text-slate-900">{product.origin}</strong></span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <User className="w-4 h-4 text-heritage-terracotta shrink-0" />
                <span>Artisan: <strong className="text-slate-900">{product.artisanName || 'Master Artisan'}</strong> ({product.artisanId})</span>
              </div>
            </div>

            <div>
              <span className="font-bold text-slate-800 uppercase tracking-wider block mb-1 text-[11px]">Craft Description</span>
              <p className="text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
                {product.description}
              </p>
            </div>

            {/* Approval Callout Status */}
            {product.verificationStatus === 'Approved' ? (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Ready for Polygon Blockchain Certification & Digital Certificate Issue
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Pending GI Authority Verification Approval</span>
              </div>
            )}
          </div>
        </div>

        {/* Reason Text Input for Reject/Correction */}
        {showReasonInput && (
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-300 space-y-2 animate-fade-in">
            <label className="text-xs font-bold text-slate-800 block">
              {showReasonInput === 'reject' ? 'Reason for Rejection:' : 'Specify Corrections Required:'}
            </label>
            <textarea
              rows={2}
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="e.g. GI seal mark unclear in reference photos..."
              className="w-full p-2.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-heritage-terracotta"
            />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setShowReasonInput(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant={showReasonInput === 'reject' ? 'danger' : 'outline'}
                onClick={showReasonInput === 'reject' ? handleReject : handleCorrection}
                isLoading={isLoading}
              >
                Submit Action
              </Button>
            </div>
          </div>
        )}

        {/* Admin Action Buttons */}
        {!showReasonInput && (
          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button variant="ghost" onClick={onClose}>
              Close Inspector
            </Button>
            {product.verificationStatus !== 'Rejected' && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setShowReasonInput('reject')}
                icon={<XCircle className="w-4 h-4" />}
              >
                Reject Product
              </Button>
            )}
            {product.verificationStatus !== 'Approved' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowReasonInput('correct')}
                  icon={<AlertCircle className="w-4 h-4" />}
                >
                  Request Correction
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  onClick={handleApprove}
                  isLoading={isLoading}
                  icon={<ShieldCheck className="w-4 h-4" />}
                >
                  Approve Product (Ready for Blockchain)
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};
