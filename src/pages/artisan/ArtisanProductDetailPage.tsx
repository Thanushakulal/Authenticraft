import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { productService } from '../../services/productService';
import type { Product } from '../../types';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { DigitalCertificateCard } from '../../components/buyer/DigitalCertificateCard';
import { ProductQRCode } from '../../components/common/ProductQRCode';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';
import { ArrowLeft, AlertTriangle, Edit3, X, Upload, CheckCircle2, RefreshCw } from 'lucide-react';

export const ArtisanProductDetailPage: React.FC = () => {
  const { t } = useAuth();
  const { showToast } = useNotification();
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const requiredSlots = [
    { key: 'front', label: t('uploader_slot_front'), desc: t('uploader_slot_front_desc') },
    { key: 'back', label: t('uploader_slot_back'), desc: t('uploader_slot_back_desc') },
    { key: 'side', label: t('uploader_slot_side'), desc: t('uploader_slot_side_desc') },
    { key: 'detail', label: t('uploader_slot_detail'), desc: t('uploader_slot_detail_desc') },
    { key: 'additional', label: t('uploader_slot_extra'), desc: t('uploader_slot_extra_desc') }
  ];

  // Edit & Resubmit state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editFormData, setEditFormData] = useState({
    productName: '',
    giCategory: 'Wooden Toys & Craft',
    origin: '',
    description: '',
    creationDate: '',
  });
  const [replacementFiles, setReplacementFiles] = useState<{ [key: string]: File | null }>({
    front: null,
    back: null,
    side: null,
    detail: null,
    additional: null,
  });
  const [replacementPreviews, setReplacementPreviews] = useState<{ [key: string]: string }>({});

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

  useEffect(() => {
    fetchItem();
  }, [productId]);

  const handleOpenEditModal = () => {
    if (!product) return;
    setEditFormData({
      productName: product.productName || '',
      giCategory: product.giCategory || 'Wooden Toys & Craft',
      origin: product.origin || (product as any).placeOfOrigin || '',
      description: product.description || '',
      creationDate: product.creationDate || new Date().toISOString().split('T')[0],
    });
    setReplacementFiles({
      front: null,
      back: null,
      side: null,
      detail: null,
      additional: null,
    });
    setReplacementPreviews({});
    setIsEditModalOpen(true);
  };

  const handleFileChange = (slotKey: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('Invalid File Type', 'Please upload a JPG, PNG, or WebP image.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('File Too Large', 'Maximum allowed image size is 5MB.', 'error');
      return;
    }

    setReplacementFiles((prev) => ({ ...prev, [slotKey]: file }));
    const reader = new FileReader();
    reader.onloadend = () => {
      setReplacementPreviews((prev) => ({ ...prev, [slotKey]: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;

    if (!editFormData.productName.trim()) {
      showToast('Validation Error', t('add_product_validation_name'), 'error');
      return;
    }
    if (!editFormData.origin.trim()) {
      showToast('Validation Error', t('add_product_validation_origin'), 'error');
      return;
    }
    if (!editFormData.description.trim()) {
      showToast('Validation Error', t('add_product_validation_desc'), 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = new FormData();
      payload.append('productName', editFormData.productName.trim());
      payload.append('giCategory', editFormData.giCategory);
      payload.append('creationDate', editFormData.creationDate);
      payload.append('placeOfOrigin', editFormData.origin.trim());
      payload.append('description', editFormData.description.trim());

      Object.entries(replacementFiles).forEach(([key, file]) => {
        if (file) {
          payload.append(key, file);
        }
      });

      const updated = await productService.resubmitProduct(product.productId, payload);
      setProduct(updated);
      setIsEditModalOpen(false);
      showToast('Product Resubmitted', 'Craft updated and resubmitted for AI duplicate screening.', 'success');
    } catch (err: any) {
      showToast('Resubmission Failed', err.message || 'Could not resubmit craft.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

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

  const isApproved =
    product.status === 'approved' ||
    (product.verificationStatus && product.verificationStatus.toLowerCase() === 'approved');

  const isCorrection =
    product.status === 'correction_requested' ||
    product.verificationStatus === 'Correction Requested' ||
    product.verificationStatus?.toLowerCase() === 'correction_requested';

  const isRejected =
    product.status === 'rejected' ||
    product.verificationStatus === 'Rejected' ||
    product.verificationStatus?.toLowerCase() === 'rejected';

  const reviewReason =
    product.adminReview?.decisionReason ||
    product.rejectionReason ||
    (product as any).decisionReason;

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 font-semibold"
        >
          <ArrowLeft className="w-4 h-4" /> {t('btn_back')}
        </button>
        {!isApproved && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleOpenEditModal}
            icon={<Edit3 className="w-3.5 h-3.5" />}
          >
            {t('artisan_btn_edit_resubmit')}
          </Button>
        )}
      </div>

      {/* Admin Correction or Rejection Notice Alert */}
      {(isCorrection || isRejected) && (
        <div
          className={`p-5 rounded-2xl border ${
            isCorrection
              ? 'bg-amber-50/90 border-amber-300 text-amber-900'
              : 'bg-rose-50/90 border-rose-300 text-rose-900'
          } shadow-sm space-y-3`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                isCorrection ? 'text-amber-600' : 'text-rose-600'
              }`}
            />
            <div className="space-y-1.5 flex-1">
              <h3 className="font-bold text-sm">
                {isCorrection
                  ? t('artisan_correction_notice_title')
                  : t('artisan_rejection_notice_title')}
              </h3>
              <p className="text-xs text-slate-600">
                {t('artisan_correction_desc')}
              </p>
              {reviewReason && (
                <div className="mt-2 p-3 bg-white/90 rounded-xl border border-slate-200 font-mono text-xs text-slate-800">
                  {reviewReason}
                </div>
              )}
              {product.adminReview?.reviewedAt && (
                <p className="text-[10px] text-slate-500 font-mono">
                  Reviewed on: {new Date(product.adminReview.reviewedAt).toLocaleDateString()}
                </p>
              )}
            </div>
          </div>
          <div className="pt-2 flex justify-end">
            <Button
              variant="primary"
              size="sm"
              onClick={handleOpenEditModal}
              icon={<Edit3 className="w-4 h-4" />}
            >
              {t('artisan_btn_edit_resubmit')}
            </Button>
          </div>
        </div>
      )}

      {/* Main Details Card */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row items-start justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="space-y-1">
            <span className="text-[10px] font-mono uppercase bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full font-bold">
              {product.giCategory}
            </span>
            <h1 className="text-2xl font-heritage font-bold text-slate-900 mt-1">{product.productName}</h1>
            <p className="text-xs text-slate-500 font-mono">Product ID: {product.productId}</p>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={product.verificationStatus} size="lg" />
            {!isApproved && (
              <Button
                variant="primary"
                size="sm"
                onClick={handleOpenEditModal}
                icon={<Edit3 className="w-3.5 h-3.5" />}
              >
                {t('artisan_btn_edit_resubmit')}
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase text-slate-400">{t('add_product_photos_title')}</h3>
            <div className="grid grid-cols-3 gap-2">
              {product.productImages && product.productImages.length > 0 ? (
                product.productImages.map((img, i) => (
                  <div key={i} className="aspect-square rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
                    <img src={img} alt={`Angle ${i}`} className="w-full h-full object-cover" />
                  </div>
                ))
              ) : (
                <div className="col-span-3 text-xs text-slate-400 font-mono py-4 text-center">
                  {t('detail_no_images')}
                </div>
              )}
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

      {/* Edit & Resubmit Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full p-6 sm:p-8 shadow-2xl space-y-6 my-8 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-heritage font-bold text-slate-900">
                  {t('artisan_resubmit_modal_title')}
                </h2>
                <p className="text-xs text-slate-500">
                  {t('artisan_correction_desc')}
                </p>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResubmit} className="space-y-5 text-xs">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  {t('add_product_name_label')} *
                </label>
                <input
                  type="text"
                  value={editFormData.productName}
                  onChange={(e) => setEditFormData({ ...editFormData, productName: e.target.value })}
                  className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta text-xs"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 block">
                    {t('add_product_gi_label')}
                  </label>
                  <select
                    value={editFormData.giCategory}
                    onChange={(e) => setEditFormData({ ...editFormData, giCategory: e.target.value })}
                    className="w-full p-3 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-heritage-terracotta text-xs"
                  >
                    <option value="Wooden Toys & Craft">Wooden Toys & Craft (GI-91)</option>
                    <option value="Puppetry & Wooden Crafts">Puppetry & Wooden Crafts (GI-4050)</option>
                    <option value="Ceramics & Pottery">Ceramics & Pottery (GI-4099)</option>
                    <option value="Textiles & Handloom">Textiles & Handloom (GI-104)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="font-semibold text-slate-700 block">
                    {t('add_product_date_label')}
                  </label>
                  <input
                    type="date"
                    value={editFormData.creationDate}
                    onChange={(e) => setEditFormData({ ...editFormData, creationDate: e.target.value })}
                    className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  {t('add_product_origin_label')} *
                </label>
                <input
                  type="text"
                  value={editFormData.origin}
                  onChange={(e) => setEditFormData({ ...editFormData, origin: e.target.value })}
                  className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta text-xs"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  {t('add_product_desc_label')} *
                </label>
                <textarea
                  value={editFormData.description}
                  onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                  rows={3}
                  className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta text-xs"
                  required
                />
              </div>

              {/* Photo replacement slots */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="font-semibold text-slate-700 block">
                  {t('add_product_photos_title')}
                </label>
                <p className="text-[11px] text-slate-500">
                  {t('detail_replace_photos_desc')}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {requiredSlots.map((slot, idx) => {
                    const existingImage = product.productImages?.[idx];
                    const preview = replacementPreviews[slot.key];
                    return (
                      <div key={slot.key} className="border border-slate-200 rounded-xl p-2.5 space-y-2 bg-slate-50/60">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[11px] text-slate-700">{slot.label}</span>
                          {preview && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                        </div>
                        <div className="aspect-square rounded-lg overflow-hidden bg-slate-200 relative border border-slate-300">
                          {preview ? (
                            <img src={preview} alt={slot.label} className="w-full h-full object-cover" />
                          ) : existingImage ? (
                            <img src={existingImage} alt={slot.label} className="w-full h-full object-cover opacity-80" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400 text-[10px]">
                              {t('detail_empty_slot')}
                            </div>
                          )}
                        </div>
                        <label className="flex items-center justify-center gap-1.5 w-full py-1.5 px-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg cursor-pointer text-[11px] font-medium transition-colors">
                          <Upload className="w-3 h-3 text-slate-500" />
                          <span>{t('btn_replace')}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleFileChange(slot.key, e)}
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setIsEditModalOpen(false)}
                  disabled={isSubmitting}
                >
                  {t('btn_cancel')}
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  isLoading={isSubmitting}
                  icon={<RefreshCw className="w-4 h-4" />}
                >
                  {t('artisan_resubmit_submit_btn')}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

