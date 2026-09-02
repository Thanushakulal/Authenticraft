import React from 'react';
import { Award, ShieldCheck, Landmark, Globe, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AboutGIPage: React.FC = () => {
  const { t } = useAuth();

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-10">
      <div className="text-center space-y-3">
        <div className="w-16 h-16 rounded-3xl bg-amber-100 text-heritage-terracotta flex items-center justify-center mx-auto shadow-md">
          <Award className="w-8 h-8" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-heritage font-bold text-slate-900">{t('about_gi_title')}</h1>
        <p className="text-sm text-slate-600 max-w-xl mx-auto">{t('about_gi_subtitle')}</p>
      </div>

      <div className="space-y-8">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-3">
          <div className="flex items-center gap-3 text-heritage-terracotta">
            <Landmark className="w-6 h-6" />
            <h2 className="text-lg font-heritage font-bold text-slate-900">{t('about_gi_sec1_title')}</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{t('about_gi_sec1_desc')}</p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-3">
          <div className="flex items-center gap-3 text-emerald-600">
            <ShieldCheck className="w-6 h-6" />
            <h2 className="text-lg font-heritage font-bold text-slate-900">{t('about_gi_sec2_title')}</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{t('about_gi_sec2_desc')}</p>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-3">
          <div className="flex items-center gap-3 text-heritage-indigo">
            <Globe className="w-6 h-6" />
            <h2 className="text-lg font-heritage font-bold text-slate-900">{t('about_gi_sec3_title')}</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">{t('about_gi_sec3_desc')}</p>
        </div>
      </div>
    </div>
  );
};
