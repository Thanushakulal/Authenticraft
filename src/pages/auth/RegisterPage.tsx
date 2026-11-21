import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import { UserCheck, ArrowRight, Eye, EyeOff, Check, X, Shield, Sparkles } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';
import { validatePasswordPolicy, generateSecurePassword } from '../../utils/passwordPolicy';

export const RegisterPage: React.FC = () => {
  const { registerArtisan, setLanguage, t } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [craft, setCraft] = useState('');
  const [giCategory, setGiCategory] = useState('Wooden Toys & Craft');
  const [language, setLanguageChoice] = useState('Kannada');
  const [idProofDetails, setIdProofDetails] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const policyResult = validatePasswordPolicy(password, confirmPassword);

  const handleGeneratePassword = () => {
    const generated = generateSecurePassword(18);
    setPassword(generated);
    setConfirmPassword(generated);
    setPasswordTouched(true);
    showToast('Strong Password Generated', 'An 18-character secure password has been generated and populated.', 'info');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !phone || !location || !password || !confirmPassword) {
      showToast(t('auth_toast_validation_error') || 'Validation Error', t('auth_toast_fill_all') || 'Please fill in all required fields.', 'error');
      return;
    }

    if (!policyResult.isValid) {
      showToast('Password Security Requirement', policyResult.errors[0], 'error');
      return;
    }

    setIsLoading(true);
    try {
      await registerArtisan({
        name,
        email,
        password,
        confirmPassword,
        phone,
        location,
        craft: craft || 'Traditional Lacware Crafting',
        giCategory,
        language,
        idProofDetails: idProofDetails || 'Aadhaar Verified'
      });
      setLanguage(language);
      showToast(t('auth_toast_reg_success') || 'Registration Successful', t('auth_toast_welcome_created') || 'Your artisan profile has been registered.', 'success');
      navigate('/artisan/dashboard');
    } catch (err: any) {
      showToast(t('auth_toast_reg_failed') || 'Registration Failed', err?.message || 'Could not complete artisan registration.', 'error');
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
          {/* Artisan Name & Email */}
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

          {/* Artisan Phone & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
          </div>

          {/* Password & Confirm Password */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">{t('auth_password_label')}</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setPasswordTouched(true);
                  }}
                  placeholder="Min 16 characters"
                  className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-slate-700 block">Confirm Password *</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3 py-2 pr-9 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none"
                  tabIndex={-1}
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Live Password Requirements & Strength Feedback */}
          {(passwordTouched || password.length > 0 || confirmPassword.length > 0) && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2 text-[11px]">
              <div className="flex items-center justify-between text-slate-700 font-semibold">
                <span className="flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-heritage-terracotta" />
                  Password Policy Requirements
                </span>
                <button
                  type="button"
                  onClick={handleGeneratePassword}
                  className="text-heritage-terracotta hover:underline font-mono inline-flex items-center gap-1 text-[11px]"
                  title="Generate a cryptographically secure random password that satisfies all requirements"
                >
                  <Sparkles className="w-3 h-3 text-amber-500" />
                  Generate Strong Password
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-slate-600">
                <div className={`flex items-center gap-1.5 transition-colors ${policyResult.requirements.minLength ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                  {policyResult.requirements.minLength ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-slate-300 flex items-center justify-center text-[9px] shrink-0">•</span>
                  )}
                  <span>At least 16 characters ({password.length}/16)</span>
                </div>

                <div className={`flex items-center gap-1.5 transition-colors ${policyResult.requirements.hasUpper ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                  {policyResult.requirements.hasUpper ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-slate-300 flex items-center justify-center text-[9px] shrink-0">•</span>
                  )}
                  <span>At least one uppercase letter (A-Z)</span>
                </div>

                <div className={`flex items-center gap-1.5 transition-colors ${policyResult.requirements.hasLower ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                  {policyResult.requirements.hasLower ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-slate-300 flex items-center justify-center text-[9px] shrink-0">•</span>
                  )}
                  <span>At least one lowercase letter (a-z)</span>
                </div>

                <div className={`flex items-center gap-1.5 transition-colors ${policyResult.requirements.hasNumber ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                  {policyResult.requirements.hasNumber ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-slate-300 flex items-center justify-center text-[9px] shrink-0">•</span>
                  )}
                  <span>At least one number (0-9)</span>
                </div>

                <div className={`flex items-center gap-1.5 transition-colors ${policyResult.requirements.hasSpecial ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                  {policyResult.requirements.hasSpecial ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-slate-300 flex items-center justify-center text-[9px] shrink-0">•</span>
                  )}
                  <span>At least one special character (!@#$...)</span>
                </div>

                <div className={`flex items-center gap-1.5 transition-colors ${policyResult.requirements.notCommon ? 'text-emerald-700 font-medium' : 'text-rose-600 font-medium'}`}>
                  {policyResult.requirements.notCommon ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <X className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  )}
                  <span>Not common or easily guessed</span>
                </div>
              </div>

              {confirmPassword.length > 0 && (
                <div className={`flex items-center gap-1.5 pt-1 border-t border-slate-200 transition-colors ${policyResult.requirements.matchesConfirm ? 'text-emerald-700 font-medium' : 'text-rose-600 font-medium'}`}>
                  {policyResult.requirements.matchesConfirm ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <X className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                  )}
                  <span>{policyResult.requirements.matchesConfirm ? 'Confirm password matches password' : 'Confirm password does not match password'}</span>
                </div>
              )}
            </div>
          )}

          {/* Artisan Craft & GI Tag Category */}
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

          {/* Preferred Language & ID Proof */}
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
