import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';
import type { Role } from '../../types';
import { ShieldCheck, User, Lock, ArrowRight } from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';

export const LoginPage: React.FC = () => {
  const { login, t } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('artisan');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await login(email, password, role);
      showToast(t('auth_toast_welcome'), `${t('auth_toast_signed_in')} ${role}`, 'success');
      if (role === 'artisan') navigate('/artisan/dashboard');
      else if (role === 'admin') navigate('/admin/dashboard');
      else navigate('/verify');
    } catch (err: any) {
      showToast(t('auth_toast_signin_failed'), err?.message || 'Invalid credentials or connection error.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="bg-white rounded-3xl border border-amber-900/15 p-8 shadow-xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-heritage-terracotta text-white flex items-center justify-center mx-auto shadow-md">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-heritage font-bold text-slate-900">{t('auth_login_title')}</h1>
          <p className="text-xs text-slate-500">{t('auth_login_subtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="space-y-1">
            <label className="font-semibold text-slate-700 block">{t('auth_role_label')}</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'artisan', label: t('auth_role_artisan') },
                { id: 'buyer', label: t('auth_role_buyer') },
                { id: 'admin', label: t('auth_role_admin') }
              ].map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setRole(item.id as Role)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-all ${
                    role === item.id
                      ? 'bg-heritage-terracotta text-white border-heritage-terracotta shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-slate-700 block">{t('auth_email_label')}</label>
            <div className="relative">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t('auth_email_placeholder')}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-semibold text-slate-700 block">{t('auth_password_label')}</label>
            <div className="relative">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('auth_password_placeholder')}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            </div>
          </div>

          <div className="flex justify-end">
            <Link to="/forgot-password" className="text-[11px] text-heritage-terracotta hover:underline">
              {t('auth_forgot_link')}
            </Link>
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={isLoading} icon={<ArrowRight className="w-4 h-4" />}>
            {t('auth_btn_signin')}
          </Button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
          <span>{t('auth_need_account')} </span>
          <Link to="/register" className="font-bold text-heritage-terracotta hover:underline">
            {t('nav_artisan_register')}
          </Link>
        </div>
      </div>
    </div>
  );
};
