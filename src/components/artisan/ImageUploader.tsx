import React, { useState } from 'react';
import { Upload, X, Camera, CheckCircle2, AlertCircle } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';

interface ImageUploaderProps {
  images: string[];
  onChange: (images: string[]) => void;
  files?: (File | null)[];
  onFilesChange?: (files: (File | null)[]) => void;
  maxImages?: number;
  minImages?: number;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  images,
  onChange,
  files = [],
  onFilesChange,
  maxImages = 5,
  minImages = 4
}) => {
  const { t } = useAuth();
  const { showToast } = useNotification();
  const [dragActiveSlot, setDragActiveSlot] = useState<number | null>(null);

  const requiredSlots = [
    { key: 'front', label: t('uploader_slot_front'), desc: t('uploader_slot_front_desc') },
    { key: 'back', label: t('uploader_slot_back'), desc: t('uploader_slot_back_desc') },
    { key: 'side', label: t('uploader_slot_side'), desc: t('uploader_slot_side_desc') },
    { key: 'detail', label: t('uploader_slot_detail'), desc: t('uploader_slot_detail_desc') },
    { key: 'extra', label: t('uploader_slot_extra'), desc: t('uploader_slot_extra_desc') }
  ];

  const handleFileSelect = (fileList: FileList | null, index: number) => {
    if (!fileList || fileList.length === 0) return;

    const file = fileList[0];
    
    // File validation
    if (!file.type.startsWith('image/')) {
      showToast('Invalid File Type', t('uploader_invalid_type'), 'error');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showToast('File Too Large', t('uploader_too_large'), 'error');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      const updatedImages = [...images];
      updatedImages[index] = result;
      onChange(updatedImages);

      if (onFilesChange) {
        const updatedFiles = [...files];
        updatedFiles[index] = file;
        onFilesChange(updatedFiles);
      }

      showToast('Image Uploaded', `${requiredSlots[index].label} added successfully.`, 'success');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = (index: number) => {
    const updatedImages = [...images];
    updatedImages[index] = '';
    onChange(updatedImages);

    if (onFilesChange) {
      const updatedFiles = [...files];
      updatedFiles[index] = null;
      onFilesChange(updatedFiles);
    }
  };

  const handleDrop = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    setDragActiveSlot(null);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files, index);
    }
  };

  return (
    <div className="space-y-4">
      {/* Informational Callout as mandated by Section 12 */}
      <div className="p-4 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <p className="font-semibold text-sm">{t('uploader_banner_title')}</p>
          <p className="leading-relaxed">
            {t('uploader_banner_desc')}
          </p>
        </div>
      </div>

      {/* Grid of Upload Slots */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {requiredSlots.slice(0, maxImages).map((slot, index) => {
          const hasImage = !!images[index];
          const isRequired = index < minImages;

          return (
            <div
              key={slot.key}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActiveSlot(index);
              }}
              onDragLeave={() => setDragActiveSlot(null)}
              onDrop={(e) => handleDrop(e, index)}
              className={`relative rounded-2xl border-2 border-dashed transition-all p-3 flex flex-col justify-between min-h-[190px] ${
                hasImage
                  ? 'border-emerald-300 bg-white shadow-sm'
                  : dragActiveSlot === index
                  ? 'border-heritage-terracotta bg-amber-50/50 scale-[1.01]'
                  : isRequired
                  ? 'border-amber-300 bg-amber-50/20 hover:border-amber-400'
                  : 'border-slate-200 bg-slate-50/50 hover:border-slate-300'
              }`}
            >
              {hasImage ? (
                <div className="relative group w-full h-full min-h-[160px] rounded-xl overflow-hidden bg-slate-900">
                  <img
                    src={images[index]}
                    alt={slot.label}
                    className="w-full h-full object-cover group-hover:opacity-90 transition-opacity"
                  />
                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-900/80 text-white text-[10px] font-mono flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    {slot.key.toUpperCase()}
                  </div>

                  {/* Remove & Replace overlay */}
                  <div className="absolute inset-0 bg-slate-950/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                    <label className="p-2 rounded-full bg-white text-slate-800 hover:bg-slate-100 cursor-pointer shadow-lg">
                      <Camera className="w-4 h-4" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleFileSelect(e.target.files, index)}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(index)}
                      className="p-2 rounded-full bg-red-600 text-white hover:bg-red-700 shadow-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <label className="flex-1 flex flex-col items-center justify-center text-center p-4 cursor-pointer group">
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileSelect(e.target.files, index)}
                  />
                  <div className="w-10 h-10 rounded-full bg-amber-100/80 text-heritage-terracotta flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                    <Upload className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-semibold text-slate-800 group-hover:text-heritage-terracotta">
                    {slot.label}
                  </span>
                  <span className="text-[10px] text-slate-500 mt-1">{slot.desc}</span>
                  <span className="text-[9px] text-amber-700 font-mono mt-2 bg-amber-100/60 px-2 py-0.5 rounded-full">
                    PNG, JPG max 5MB
                  </span>
                </label>
              )}
            </div>
          );
        })}
      </div>

      {/* Progress Counter */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1 pt-1">
        <span>{t('uploader_progress_uploaded')}: <strong className="text-slate-800">{images.filter(Boolean).length} / 5</strong> {t('uploader_progress_photos')}</span>
        <span>
          {images.filter(Boolean).length < minImages ? (
            <span className="text-amber-700 font-medium">{t('uploader_progress_min_required')}</span>
          ) : (
            <span className="text-emerald-700 font-medium">{t('uploader_progress_ready')}</span>
          )}
        </span>
      </div>
    </div>
  );
};

