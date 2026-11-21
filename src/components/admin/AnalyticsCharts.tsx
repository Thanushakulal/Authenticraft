import React from 'react';
import type { AnalyticsSummary } from '../../types';
import { useAuth } from '../../context/AuthContext';

interface AnalyticsChartsProps {
  data: AnalyticsSummary;
}

export const AnalyticsCharts: React.FC<AnalyticsChartsProps> = ({ data }) => {
  const { t } = useAuth();
  // Defensive fallbacks for arrays
  const giCategories = data?.productsByGiCategory || [];
  const regions = data?.artisanRegistrationsByRegion || [];
  const verifications = data?.verificationActivity || [];

  const maxGiCount = Math.max(...giCategories.map((c) => c.count || 0), 1);
  const maxRegionCount = Math.max(...regions.map((r) => r.count || 0), 1);
  const maxVerifyCount = Math.max(...verifications.map((v) => v.count || 0), 1);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* 1. Products by GI Category Bar Chart */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-heritage font-bold text-slate-900">
            {t('chart_gi_category_title')}
          </h3>
          <span className="text-xs text-slate-400 font-mono">{t('chart_live_db')}</span>
        </div>

        <div className="space-y-3">
          {giCategories.length === 0 ? (
            <p className="text-xs text-slate-400 font-mono text-center py-4">{t('chart_no_gi_data')}</p>
          ) : (
            giCategories.map((cat, i) => {
              const percentage = Math.round(((cat.count || 0) / maxGiCount) * 100);
              const colors = ['bg-heritage-terracotta', 'bg-heritage-gold', 'bg-heritage-indigo', 'bg-emerald-600', 'bg-purple-600'];
              const barColor = colors[i % colors.length];

              return (
                <div key={cat.category || i} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-slate-700">
                    <span>{cat.category}</span>
                    <span className="font-mono font-bold text-slate-900">{cat.count || 0} {t('chart_items_suffix')}</span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                      style={{ width: `${Math.max(percentage, 5)}%` }}
                    ></div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 2. Artisan Registrations by Region */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-heritage font-bold text-slate-900">
            {t('chart_region_title')}
          </h3>
          <span className="text-xs text-slate-400 font-mono">{t('chart_geo_hubs')}</span>
        </div>

        <div className="space-y-3">
          {regions.length === 0 ? (
            <p className="text-xs text-slate-400 font-mono text-center py-4">{t('chart_no_region_data')}</p>
          ) : (
            regions.map((region, i) => {
              const pct = Math.round(((region.count || 0) / maxRegionCount) * 100);

              return (
                <div key={region.region || i} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-slate-700">
                    <span>{region.region}</span>
                    <span className="font-mono font-bold text-heritage-terracotta">{region.count || 0} {t('chart_artisans_suffix')}</span>
                  </div>
                  <div className="w-full h-3 bg-amber-50 rounded-full overflow-hidden border border-amber-200">
                    <div
                      className="h-full bg-gradient-to-r from-heritage-terracotta to-heritage-gold rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(pct, 5)}%` }}
                    ></div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 3. Monthly Verification Activity Trend */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4 lg:col-span-2">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-heritage font-bold text-slate-900">
              {t('chart_monthly_trend_title')}
            </h3>
            <p className="text-xs text-slate-500">{t('chart_monthly_trend_desc')}</p>
          </div>
          <span className="text-xs bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full font-mono font-bold">
            +38% vs Last Month
          </span>
        </div>

        <div className="h-44 flex items-end justify-between gap-4 pt-6 px-2">
          {verifications.map((act, i) => {
            const heightPct = Math.round(((act.count || 0) / maxVerifyCount) * 100);

            return (
              <div key={act.date || i} className="flex-1 flex flex-col items-center gap-2 group">
                <span className="text-[10px] font-mono text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
                  {act.count || 0} scans
                </span>
                <div className="w-full max-w-[40px] bg-slate-100 rounded-t-lg h-32 flex items-end p-1">
                  <div
                    className="w-full bg-heritage-indigo group-hover:bg-heritage-terracotta rounded-t transition-all duration-300"
                    style={{ height: `${Math.max(heightPct, 10)}%` }}
                  ></div>
                </div>
                <span className="text-[10px] font-medium text-slate-600">{act.date}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
