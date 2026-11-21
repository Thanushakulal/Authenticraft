import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { productService } from '../../services/productService';
import { Button } from '../../components/common/Button';
import { ImageUploader } from '../../components/artisan/ImageUploader';
import { VoiceInputModal } from '../../components/artisan/VoiceInputModal';
import { PlusCircle, Mic, CheckCircle2, Package } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';

export const AddProductPage: React.FC = () => {
  const { user, t } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    productName: '',
    giCategory: 'Wooden Toys & Craft',
    origin: '',
    description: '',
    creationDate: new Date().toISOString().split('T')[0],
  });

  const [images, setImages] = useState<string[]>([]);
  const [imageFiles, setImageFiles] = useState<(File | null)[]>([]);
  const [activeVoiceField, setActiveVoiceField] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const artisanId = user?.artisanId || user?.id || 'ART-KA-1001';
  const artisanName = user?.name || 'Registered Artisan';

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleApplyVoiceText = (text: string) => {
    if (activeVoiceField === 'productName') {
      setFormData((prev) => ({ ...prev, productName: text }));
    } else if (activeVoiceField === 'description') {
      setFormData((prev) => ({ ...prev, description: text }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.productName.trim()) {
      showToast('Validation Error', t('add_product_validation_name'), 'error');
      return;
    }
    if (!formData.origin.trim()) {
      showToast('Validation Error', t('add_product_validation_origin'), 'error');
      return;
    }
    if (!formData.description.trim()) {
      showToast('Validation Error', t('add_product_validation_desc'), 'error');
      return;
    }

    const requiredViewNames = ['Front View', 'Back View', 'Side View', 'Detail View'];
    for (let i = 0; i < 4; i++) {
      if (!imageFiles[i]) {
        showToast('Images Required', `Please upload a photo for ${requiredViewNames[i]}. At least 4 reference views are required.`, 'error');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const dataPayload = new FormData();
      dataPayload.append('productName', formData.productName.trim());
      dataPayload.append('giCategory', formData.giCategory);
      dataPayload.append('creationDate', formData.creationDate);
      dataPayload.append('placeOfOrigin', formData.origin.trim());
      dataPayload.append('description', formData.description.trim());

      const slotKeys = ['front', 'back', 'side', 'detail', 'additional'];
      imageFiles.forEach((file, index) => {
        if (file && index < slotKeys.length) {
          dataPayload.append(slotKeys[index], file);
        }
      });

      const created = await productService.createProduct(dataPayload);

      setIsSuccess(true);
      showToast('Product Submitted', `Product ${created.productName} submitted for GI verification.`, 'success');
    } catch (err: any) {
      showToast('Submission Failed', err.message || 'Could not register product.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="bg-white rounded-3xl border border-amber-900/15 p-6 sm:p-10 shadow-xl space-y-8">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-heritage-terracotta flex items-center justify-center shrink-0 shadow-sm">
            <Package className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-heritage font-bold text-slate-900">{t('add_product_title')}</h1>
            <p className="text-xs text-slate-500 max-w-xl">{t('add_product_subtitle')}</p>
          </div>
        </div>

        {isSuccess ? (
          <div className="py-12 text-center space-y-4">
            <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-12 h-12" />
            </div>
            <h2 className="text-2xl font-heritage font-bold text-slate-900">{t('add_product_submitted_title')}</h2>
            <p className="text-xs text-amber-700 bg-amber-50 px-4 py-2 rounded-full inline-block font-mono border border-amber-200">
              {t('add_product_status_pending')}
            </p>
            <div className="pt-4 flex justify-center gap-3">
              <Button variant="outline" size="sm" onClick={() => { setIsSuccess(false); setImages([]); setImageFiles([]); setFormData({ productName: '', giCategory: 'Wooden Toys & Craft', origin: '', description: '', creationDate: new Date().toISOString().split('T')[0] }); }}>
                {t('add_register_another')}
              </Button>
              <Button variant="primary" size="sm" onClick={() => navigate('/artisan/my-products')}>
                {t('nav_my_products')}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6 text-xs">
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 font-mono text-slate-700 flex flex-wrap justify-between gap-2">
              <span>{t('verify_master_artisan')}: <strong className="text-slate-900">{artisanName}</strong></span>
              <span>{t('artisan_id_label')}: <strong className="text-heritage-terracotta">{artisanId}</strong></span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-slate-700 block">{t('add_product_name_label')}</label>
                <button
                  type="button"
                  onClick={() => setActiveVoiceField('productName')}
                  className="text-heritage-terracotta hover:underline font-semibold flex items-center gap-1 text-[11px]"
                >
                  <Mic className="w-3.5 h-3.5" /> 🎤 {t('voice_modal_title')}
                </button>
              </div>
              <input
                type="text"
                name="productName"
                value={formData.productName}
                onChange={handleChange}
                placeholder={t('add_product_name_placeholder')}
                className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">{t('add_product_gi_label')}</label>
                <select
                  name="giCategory"
                  value={formData.giCategory}
                  onChange={handleChange}
                  className="w-full p-3 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-heritage-terracotta"
                >
                  <option value="Wooden Toys & Craft">Wooden Toys & Craft (GI-91)</option>
                  <option value="Puppetry & Wooden Crafts">Puppetry & Wooden Crafts (GI-4050)</option>
                  <option value="Ceramics & Pottery">Ceramics & Pottery (GI-4099)</option>
                  <option value="Textiles & Handloom">Textiles & Handloom (GI-104)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">{t('add_product_date_label')}</label>
                <input
                  type="date"
                  name="creationDate"
                  value={formData.creationDate}
                  onChange={handleChange}
                  className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-slate-700 block">{t('add_product_origin_label')}</label>
              <input
                type="text"
                name="origin"
                value={formData.origin}
                onChange={handleChange}
                placeholder={t('add_product_origin_placeholder')}
                className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-slate-700 block">{t('add_product_desc_label')}</label>
                <button
                  type="button"
                  onClick={() => setActiveVoiceField('description')}
                  className="text-heritage-terracotta hover:underline font-semibold flex items-center gap-1 text-[11px]"
                >
                  <Mic className="w-3.5 h-3.5" /> 🎤 {t('voice_modal_title')}
                </button>
              </div>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder={t('add_product_desc_placeholder')}
                rows={4}
                className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>

            {/* Photo Uploader */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <h3 className="text-sm font-heritage font-bold text-slate-900">{t('add_product_photos_title')}</h3>
              <p className="text-slate-500 text-xs">{t('add_product_photos_desc')}</p>
              <ImageUploader
                images={images}
                onChange={setImages}
                files={imageFiles}
                onFilesChange={setImageFiles}
                maxImages={5}
                minImages={4}
              />
            </div>

            <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
              <Button type="button" variant="ghost" onClick={() => navigate('/artisan/dashboard')}>
                {t('btn_cancel')}
              </Button>
              <Button type="submit" variant="primary" size="lg" isLoading={isSubmitting} icon={<PlusCircle className="w-4 h-4" />}>
                {t('add_product_btn_submit')}
              </Button>
            </div>
          </form>
        )}
      </div>

      <VoiceInputModal
        isOpen={!!activeVoiceField}
        onClose={() => setActiveVoiceField(null)}
        fieldName={activeVoiceField === 'productName' ? t('add_product_name_label') : t('add_product_desc_label')}
        onApplyText={handleApplyVoiceText}
        initialText={activeVoiceField === 'productName' ? formData.productName : formData.description}
      />
    </div>
  );
};
