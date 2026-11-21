import React, { useState, useEffect } from 'react';
import { analyticsService } from '../../services/analyticsService';
import type { AnalyticsSummary } from '../../types';
import { AnalyticsCharts } from '../../components/admin/AnalyticsCharts';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';

export const AdminAnalyticsPageContent: React.FC = () => {
  const { t } = useAuth();
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const fetchStats = async () => {
    setIsLoading(true);
    setIsError(false);
    try {
      const data = await analyticsService.getAnalyticsSummary();
      setSummary(data);
    } catch (err) {
      console.error('Error fetching analytics:', err);
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-heritage-indigo border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 font-mono">{t('admin_loading_analytics')}</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />
        <h2 className="text-lg font-heritage font-bold text-slate-900">{t('admin_error_analytics')}</h2>
        <Button variant="primary" onClick={fetchStats} icon={<RefreshCw className="w-4 h-4" />}>
          {t('btn_retry')}
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heritage font-bold text-slate-900">{t('admin_analytics_title')}</h1>
          <p className="text-xs text-slate-500">{t('admin_analytics_subtitle')}</p>
        </div>
      </div>

      {summary && <AnalyticsCharts data={summary} />}
    </div>
  );
};

export const AdminAnalyticsPage: React.FC = () => (
  <ErrorBoundary fallbackTitle="Admin Analytics Page Error">
    <AdminAnalyticsPageContent />
  </ErrorBoundary>
);
