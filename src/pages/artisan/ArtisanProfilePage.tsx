import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import { UserCheck, MapPin, Phone, Award, Globe, CheckCircle2 } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';

export const ArtisanProfilePage: React.FC = () => {
  const { user, selectedLanguage, setLanguage, t } = useAuth();
  const { showToast } = useNotification();

  const [formData, setFormData] = useState({
    name: user?.name || 'Ramappa Gowda',
    phone: user?.phone || '+91 98450 12345',
    location: 'Channapatna, Ramanagara District, Karnataka',
    craft: 'Traditional Lacware Wooden Crafting',
    giCategory: 'Wooden Toys & Craft (GI-91)',
    language: selectedLanguage,
    idProof: 'Aadhaar Verified'
  });

  const [isSaved, setIsSaved] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLanguage(formData.language);
    setIsSaved(true);
    showToast('Profile Saved', 'Your artisan profile details have been updated.', 'success');
    setTimeout(() => setIsSaved(false), 3000);
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
          <img
            src={user?.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=300'}
            alt={formData.name}
            className="w-16 h-16 rounded-2xl object-cover border-2 border-heritage-gold shadow-md"
          />
          <div>
            {/* Preserving Artisan Name */}
            <h1 className="text-2xl font-heritage font-bold text-slate-900">{formData.name}</h1>
            <p className="text-xs text-slate-500 font-mono">Artisan ID: {user?.artisanId || 'ART-KA-1001'}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_artisan_name')}</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_artisan_phone')}</label>
              <input
                type="text"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-slate-700 block">{t('auth_artisan_location')}</label>
            <input
              type="text"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_artisan_craft')}</label>
              <input
                type="text"
                value={formData.craft}
                onChange={(e) => setFormData({ ...formData, craft: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_artisan_lang')}</label>
              <select
                value={formData.language}
                onChange={(e) => setFormData({ ...formData, language: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-heritage-terracotta"
              >
                <option value="English">English</option>
                <option value="Kannada">Kannada (ಕನ್ನಡ)</option>
                <option value="Hindi">Hindi (हिंदी)</option>
                <option value="Malayalam">Malayalam (മലയാളം)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            {isSaved && (
              <span className="text-emerald-600 font-semibold text-xs flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" /> Profile Updated!
              </span>
            )}
            <Button type="submit" variant="primary" className="ml-auto">
              {t('btn_save')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
