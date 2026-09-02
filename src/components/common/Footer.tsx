import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Globe, Heart } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const Footer: React.FC = () => {
  const { t } = useAuth();

  return (
    <footer className="bg-slate-900 text-slate-300 pt-12 pb-8 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-8 border-b border-slate-800">
          <div className="space-y-3 md:col-span-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-heritage-terracotta flex items-center justify-center text-white">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <span className="text-lg font-heritage font-bold text-white">
                Authenti<span className="text-heritage-gold">Craft</span>
              </span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {t('footer_tagline')}
            </p>
          </div>

          <div>
            <h4 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider mb-3">
              {t('footer_quick_links')}
            </h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><Link to="/" className="hover:text-heritage-gold transition-colors">{t('nav_home')}</Link></li>
              <li><Link to="/verify" className="hover:text-heritage-gold transition-colors">{t('nav_verify_product')}</Link></li>
              <li><Link to="/buyer/history" className="hover:text-heritage-gold transition-colors">{t('nav_history')}</Link></li>
              <li><Link to="/about-gi" className="hover:text-heritage-gold transition-colors">{t('nav_about_gi')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider mb-3">
              {t('footer_portals')}
            </h4>
            <ul className="space-y-2 text-xs text-slate-400">
              <li><Link to="/login" className="hover:text-heritage-gold transition-colors">{t('nav_buyer_portal')}</Link></li>
              <li><Link to="/artisan/dashboard" className="hover:text-heritage-gold transition-colors">{t('nav_artisan_portal')}</Link></li>
              <li><Link to="/admin/dashboard" className="hover:text-heritage-gold transition-colors">{t('nav_admin_portal')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-mono font-bold text-slate-200 uppercase tracking-wider mb-3">
              {t('footer_legal')}
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {t('footer_gov_notice')}
            </p>
            <div className="pt-2 text-[11px] text-amber-400 font-mono flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" /> Polygon PoS Testnet Certified
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-2">
          <p>{t('footer_copyright')}</p>
          <p className="flex items-center gap-1 text-[11px]">
            Crafted for GI Artisans with <Heart className="w-3 h-3 text-red-500 fill-red-500" /> in India
          </p>
        </div>
      </div>
    </footer>
  );
};
