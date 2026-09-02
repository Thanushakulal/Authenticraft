import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { Role } from '../../types';
import { storageDB } from '../../utils/storage';
import { 
  ShieldCheck, 
  Globe, 
  Menu, 
  X, 
  UserCheck, 
  LogOut, 
  PlusCircle, 
  LayoutDashboard, 
  Package, 
  Search, 
  FileText, 
  BarChart3, 
  Users,
  Sparkles,
  ChevronDown,
  ToggleLeft,
  ToggleRight
} from 'lucide-react';
import { useNotification } from '../../context/NotificationContext';

export const Navbar: React.FC = () => {
  const { user, role, switchRole, selectedLanguage, setLanguage, logout, t } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [demoMode, setDemoMode] = useState<boolean>(storageDB.isDemoMode());

  const languages = ['English', 'Kannada', 'Hindi', 'Malayalam'];

  const handleToggleDemoMode = (enable: boolean) => {
    storageDB.toggleDemoMode(enable);
    setDemoMode(enable);
    showToast(
      enable ? 'Demo Mode Activated' : 'Production Mode Activated',
      enable ? 'Loaded sample seed data for presentation testing.' : 'Reset to clean database (0 products/users).',
      enable ? 'info' : 'warning'
    );
    window.location.reload();
  };

  const handleRoleChange = async (newRole: Role) => {
    await switchRole(newRole);
    if (newRole === 'artisan') navigate('/artisan/dashboard');
    else if (newRole === 'admin') navigate('/admin/dashboard');
    else navigate('/verify');
  };

  const isActive = (path: string) => location.pathname === path;

  const renderNavLinks = () => {
    if (role === 'artisan') {
      return (
        <>
          <Link
            to="/artisan/dashboard"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/artisan/dashboard')
                ? 'bg-heritage-terracotta/10 text-heritage-terracotta font-semibold'
                : 'text-slate-700 hover:text-heritage-terracotta hover:bg-slate-50'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            {t('nav_dashboard')}
          </Link>
          <Link
            to="/artisan/add-product"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/artisan/add-product')
                ? 'bg-heritage-terracotta/10 text-heritage-terracotta font-semibold'
                : 'text-slate-700 hover:text-heritage-terracotta hover:bg-slate-50'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            {t('nav_add_product')}
          </Link>
          <Link
            to="/artisan/my-products"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/artisan/my-products')
                ? 'bg-heritage-terracotta/10 text-heritage-terracotta font-semibold'
                : 'text-slate-700 hover:text-heritage-terracotta hover:bg-slate-50'
            }`}
          >
            <Package className="w-4 h-4" />
            {t('nav_my_products')}
          </Link>
          <Link
            to="/artisan/profile"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/artisan/profile')
                ? 'bg-heritage-terracotta/10 text-heritage-terracotta font-semibold'
                : 'text-slate-700 hover:text-heritage-terracotta hover:bg-slate-50'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            {t('nav_profile')}
          </Link>
        </>
      );
    }

    if (role === 'admin') {
      return (
        <>
          <Link
            to="/admin/dashboard"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/admin/dashboard')
                ? 'bg-heritage-indigo/10 text-heritage-indigo font-semibold'
                : 'text-slate-700 hover:text-heritage-indigo hover:bg-slate-50'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            {t('nav_admin_overview')}
          </Link>
          <Link
            to="/admin/artisans"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/admin/artisans')
                ? 'bg-heritage-indigo/10 text-heritage-indigo font-semibold'
                : 'text-slate-700 hover:text-heritage-indigo hover:bg-slate-50'
            }`}
          >
            <Users className="w-4 h-4" />
            {t('nav_artisans')}
          </Link>
          <Link
            to="/admin/products"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/admin/products')
                ? 'bg-heritage-indigo/10 text-heritage-indigo font-semibold'
                : 'text-slate-700 hover:text-heritage-indigo hover:bg-slate-50'
            }`}
          >
            <Package className="w-4 h-4" />
            {t('nav_products')}
          </Link>
          <Link
            to="/admin/reports"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/admin/reports')
                ? 'bg-heritage-indigo/10 text-heritage-indigo font-semibold'
                : 'text-slate-700 hover:text-heritage-indigo hover:bg-slate-50'
            }`}
          >
            <FileText className="w-4 h-4" />
            {t('nav_reports')}
          </Link>
          <Link
            to="/admin/analytics"
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/admin/analytics')
                ? 'bg-heritage-indigo/10 text-heritage-indigo font-semibold'
                : 'text-slate-700 hover:text-heritage-indigo hover:bg-slate-50'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            {t('nav_analytics')}
          </Link>
        </>
      );
    }

    return (
      <>
        <Link
          to="/"
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            isActive('/') ? 'text-heritage-terracotta font-semibold' : 'text-slate-700 hover:text-heritage-terracotta'
          }`}
        >
          {t('nav_home')}
        </Link>
        <Link
          to="/verify"
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            isActive('/verify') ? 'text-heritage-terracotta font-semibold' : 'text-slate-700 hover:text-heritage-terracotta'
          }`}
        >
          <Search className="w-4 h-4" />
          {t('nav_verify_product')}
        </Link>
        <Link
          to="/buyer/history"
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            isActive('/buyer/history') ? 'text-heritage-terracotta font-semibold' : 'text-slate-700 hover:text-heritage-terracotta'
          }`}
        >
          <FileText className="w-4 h-4" />
          {t('nav_history')}
        </Link>
        <Link
          to="/about-gi"
          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
            isActive('/about-gi') ? 'text-heritage-terracotta font-semibold' : 'text-slate-700 hover:text-heritage-terracotta'
          }`}
        >
          {t('nav_about_gi')}
        </Link>
      </>
    );
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/90 backdrop-blur-md border-b border-amber-900/10 shadow-sm">
      {/* Top Banner Mode Switcher */}
      <div className="bg-slate-900 text-slate-200 text-xs py-1.5 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="font-mono text-amber-300 font-bold">AUTHENTICRAFT</span>
            
            <div className="flex items-center gap-1.5 bg-slate-800 px-2.5 py-0.5 rounded-full border border-slate-700">
              <span className="text-[11px] text-slate-300">
                Mode: <strong className={demoMode ? 'text-amber-400 font-mono' : 'text-emerald-400 font-mono'}>{demoMode ? t('nav_mode_demo') : t('nav_mode_production')}</strong>
              </span>
              <button
                onClick={() => handleToggleDemoMode(!demoMode)}
                className="text-slate-400 hover:text-white transition-colors"
                title={demoMode ? 'Switch to Production Clean DB' : 'Switch to Demo Seed Data'}
              >
                {demoMode ? (
                  <ToggleRight className="w-4 h-4 text-amber-400" />
                ) : (
                  <ToggleLeft className="w-4 h-4 text-slate-400" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-slate-400 font-medium hidden md:inline">{t('nav_switch_portal')}</span>
            <div className="inline-flex rounded-lg p-0.5 bg-slate-800 border border-slate-700">
              <button
                onClick={() => handleRoleChange('buyer')}
                className={`px-2.5 py-0.5 rounded-md transition-all text-xs ${
                  role === 'buyer' ? 'bg-heritage-terracotta text-white font-semibold shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('nav_buyer_portal')}
              </button>
              <button
                onClick={() => handleRoleChange('artisan')}
                className={`px-2.5 py-0.5 rounded-md transition-all text-xs ${
                  role === 'artisan' ? 'bg-heritage-terracotta text-white font-semibold shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('nav_artisan_portal')}
              </button>
              <button
                onClick={() => handleRoleChange('admin')}
                className={`px-2.5 py-0.5 rounded-md transition-all text-xs ${
                  role === 'admin' ? 'bg-heritage-indigo-light text-white font-semibold shadow-sm' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t('nav_admin_portal')}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-heritage-terracotta via-heritage-gold to-heritage-indigo flex items-center justify-center shadow-md group-hover:scale-105 transition-transform">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <div>
            <span className="text-xl font-heritage font-bold text-slate-900 tracking-wide block leading-none">
              {t('nav_brand_title')}
            </span>
            <span className="text-[10px] uppercase font-mono tracking-widest text-slate-500 block mt-0.5">
              {t('nav_brand_subtitle')}
            </span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {renderNavLinks()}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          <div className="relative">
            <button
              onClick={() => setLangDropdownOpen(!langDropdownOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Globe className="w-3.5 h-3.5 text-heritage-terracotta" />
              <span>{selectedLanguage}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {langDropdownOpen && (
              <div className="absolute right-0 mt-2 w-36 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1">
                {languages.map((lang) => (
                  <button
                    key={lang}
                    onClick={() => {
                      setLanguage(lang);
                      setLangDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs transition-colors flex items-center justify-between ${
                      selectedLanguage === lang ? 'bg-amber-50 text-heritage-terracotta font-semibold' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {lang}
                    {selectedLanguage === lang && <Sparkles className="w-3 h-3 text-heritage-gold" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {user ? (
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <img
                src={user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'}
                alt={user.name}
                className="w-8 h-8 rounded-full object-cover border-2 border-heritage-gold shadow-sm"
              />
              <div className="text-left text-xs hidden xl:block">
                {/* Preserve Artisan Name in original form */}
                <p className="font-semibold text-slate-900 leading-tight">{user.name}</p>
                <p className="text-[10px] text-slate-500 capitalize">{user.role}</p>
              </div>
              <button
                onClick={() => logout()}
                title="Logout"
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors ml-1"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-heritage-terracotta"
              >
                {t('nav_log_in')}
              </Link>
              <Link
                to="/register"
                className="px-3.5 py-1.5 text-xs font-semibold bg-heritage-terracotta text-white rounded-lg shadow-sm hover:bg-heritage-terracotta-dark"
              >
                {t('nav_artisan_register')}
              </Link>
            </div>
          )}
        </div>

        <div className="flex lg:hidden items-center gap-2">
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg text-slate-700 hover:bg-slate-100"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 pt-2 pb-6 space-y-3">
          <div className="flex flex-col gap-1">{renderNavLinks()}</div>
        </div>
      )}
    </header>
  );
};
