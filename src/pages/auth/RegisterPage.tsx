import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import { UserCheck, ArrowRight } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';

export const RegisterPage: React.FC = () => {
  const { registerArtisan, setLanguage, t } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [craft, setCraft] = useState('');
  const [giCategory, setGiCategory] = useState('Wooden Toys & Craft');
  const [language, setLanguageChoice] = useState('Kannada');
  const [idProofDetails, setIdProofDetails] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !phone || !location || !password) {
      showToast('Validation Error', 'Please complete all required fields.', 'error');
      return;
    }

    if (password.length < 6) {
      showToast('Validation Error', 'Password must be at least 6 characters long.', 'error');
      return;
    }

    setIsLoading(true);
    try {
      await registerArtisan({
        name,
        email,
        password,
        phone,
        location,
        craft: craft || 'Traditional Lacware Crafting',
        giCategory,
        language,
        idProofDetails: idProofDetails || 'Aadhaar Verified'
      });
      setLanguage(language);
      showToast('Registration Successful', 'Welcome! Your artisan account has been created.', 'success');
      navigate('/artisan/dashboard');
    } catch (err: any) {
      showToast('Registration Failed', err?.message || 'Could not complete artisan registration.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl border border-amber-900/15 p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-heritage-terracotta text-white flex items-center justify-center mx-auto shadow-md">
            <UserCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-heritage font-bold text-slate-900">{t('auth_register_title')}</h1>
          <p className="text-xs text-slate-500">{t('auth_register_subtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_artisan_name')}</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('auth_artisan_name_placeholder')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_email_label')}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('auth_email_placeholder')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_password_label')}</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('auth_password_placeholder')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_artisan_phone')}</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={t('auth_artisan_phone_placeholder')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-slate-700 block">{t('auth_artisan_location')}</label>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={t('auth_artisan_location_placeholder')}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_artisan_craft')}</label>
              <input
                type="text"
                value={craft}
                onChange={(e) => setCraft(e.target.value)}
                placeholder={t('auth_artisan_craft_placeholder')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_artisan_gi')}</label>
              <select
                value={giCategory}
                onChange={(e) => setGiCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-heritage-terracotta"
              >
                <option value="Wooden Toys & Craft">Wooden Toys & Craft (GI-91)</option>
                <option value="Puppetry & Wooden Crafts">Puppetry & Wooden Crafts (GI-4050)</option>
                <option value="Ceramics & Pottery">Ceramics & Pottery (GI-4099)</option>
                <option value="Textiles & Handloom">Textiles & Handloom (GI-104)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_artisan_lang')}</label>
              <select
                value={language}
                onChange={(e) => setLanguageChoice(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-heritage-terracotta"
              >
                <option value="English">English</option>
                <option value="Kannada">Kannada (ಕನ್ನಡ)</option>
                <option value="Hindi">Hindi (हिंदी)</option>
                <option value="Malayalam">Malayalam (മലയാളം)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_artisan_id_proof')}</label>
              <input
                type="text"
                value={idProofDetails}
                onChange={(e) => setIdProofDetails(e.target.value)}
                placeholder={t('auth_artisan_id_placeholder')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
            </div>
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={isLoading} icon={<ArrowRight className="w-4 h-4" />}>
            {t('auth_btn_register')}
          </Button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
          <span>{t('auth_already_have')} </span>
          <Link to="/login" className="font-bold text-heritage-terracotta hover:underline">
            {t('auth_btn_signin')}
          </Link>
        </div>
      </div>
    </div>
  );
};
