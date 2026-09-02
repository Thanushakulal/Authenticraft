import React, { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { reportService } from '../../services/reportService';
import { Button } from '../../components/common/Button';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';
import { AlertTriangle, Upload, CheckCircle2, ArrowLeft } from 'lucide-react';

export const ReportProductPage: React.FC = () => {
  const { t } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const productId = searchParams.get('productId') || 'AC-KA-1001';

  const [reason, setReason] = useState('Imitation Paint Material Discrepancy');
  const [description, setDescription] = useState('');
  const [reportImage, setReportImage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      setReportImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      showToast('Description Required', 'Please provide details about why you suspect this product.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      await reportService.submitReport({
        productId,
        productName: `GI Craft (${productId})`,
        reason,
        description,
        reportImage: reportImage || 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=600'
      });
      setIsSuccess(true);
      showToast('Report Submitted', t('report_success_msg'), 'success');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 font-semibold"
      >
        <ArrowLeft className="w-4 h-4" /> {t('btn_back')}
      </button>

      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="w-12 h-12 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-heritage font-bold text-slate-900">{t('report_title')}</h1>
            <p className="text-xs text-slate-500">{t('report_subtitle')}</p>
          </div>
        </div>

        {isSuccess ? (
          <div className="py-12 text-center space-y-4">
            <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
            <h3 className="text-xl font-heritage font-bold text-slate-900">{t('report_success_msg')}</h3>
            <p className="text-xs text-slate-500 font-mono">Product ID: {productId}</p>
            <Button variant="primary" onClick={() => navigate(`/verify?productId=${productId}`)}>
              {t('btn_back')}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 text-xs">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-mono text-slate-700">
              Reporting Target Product ID: <strong className="text-slate-900">{productId}</strong>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-slate-700 block">{t('report_reason_label')}</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta bg-white"
              >
                <option value="Imitation Paint Material Discrepancy">{t('report_reason_paint')}</option>
                <option value="Copied or Duplicate QR Code Tag">{t('report_reason_qr')}</option>
                <option value="Unverified Origin / Fake Artisan Claim">{t('report_reason_origin')}</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-slate-700 block">{t('report_desc_label')}</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('report_desc_placeholder')}
                rows={4}
                className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-semibold text-slate-700 block">{t('report_attach_photo')}</label>
              <div className="border-2 border-dashed border-slate-300 rounded-2xl p-4 text-center">
                {reportImage ? (
                  <div className="relative max-w-xs mx-auto aspect-video rounded-xl overflow-hidden">
                    <img src={reportImage} alt="Suspicious craft" className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <label className="cursor-pointer space-y-2 block">
                    <Upload className="w-8 h-8 text-slate-400 mx-auto" />
                    <span className="text-xs font-semibold text-heritage-terracotta block">Click to upload photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0])}
                    />
                  </label>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
                {t('btn_cancel')}
              </Button>
              <Button type="submit" variant="primary" isLoading={isSubmitting}>
                {t('report_btn_submit')}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
