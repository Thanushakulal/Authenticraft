import React, { useState, useEffect } from 'react';
import { reportService } from '../../services/reportService';
import type { Report } from '../../types';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { CounterfeitInspectorModal } from '../../components/admin/CounterfeitInspectorModal';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import { AlertTriangle, ShieldCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AdminReportsPageContent: React.FC = () => {
  const { t } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const fetchReports = async () => {
    setIsLoading(true);
    setIsError(false);
    try {
      const list = await reportService.getReports();
      setReports(list || []);
    } catch (err) {
      console.error('Error fetching reports:', err);
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-heritage-indigo border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 font-mono">{t('admin_loading_reports')}</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />
        <h2 className="text-lg font-heritage font-bold text-slate-900">{t('admin_error_reports')}</h2>
        <Button variant="primary" onClick={fetchReports} icon={<RefreshCw className="w-4 h-4" />}>
          {t('btn_retry')}
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heritage font-bold text-slate-900">{t('admin_reports_title')}</h1>
          <p className="text-xs text-slate-500">{t('admin_reports_subtitle')}</p>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {reports.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 font-mono">
            {t('admin_no_reports')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-mono border-b border-slate-200 uppercase">
                <tr>
                  <th className="p-4">{t('history_col_product')}</th>
                  <th className="p-4">{t('report_reason_label')}</th>
                  <th className="p-4">{t('history_col_date')}</th>
                  <th className="p-4">{t('history_col_result')}</th>
                  <th className="p-4 text-right">{t('history_col_action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {reports.map((r) => (
                  <tr key={r.reportId} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img src={r.reportImage} alt={r.productName} className="w-10 h-10 rounded-xl object-cover bg-slate-900" />
                        <div>
                          <p className="font-heritage font-bold text-slate-900">{r.productName}</p>
                          <p className="font-mono text-[10px] text-slate-400">ID: {r.productId} • Report: {r.reportId}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 font-semibold text-slate-800">{r.reason}</td>
                    <td className="p-4 font-mono text-slate-500">{new Date(r.date).toLocaleDateString()}</td>
                    <td className="p-4">
                      <StatusBadge status={r.status} size="sm" />
                    </td>
                    <td className="p-4 text-right">
                      <Button variant="gold" size="sm" onClick={() => setSelectedReport(r)} icon={<ShieldCheck className="w-3.5 h-3.5" />}>
                        {t('btn_inspect_forensic')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedReport && (
        <CounterfeitInspectorModal
          report={selectedReport}
          isOpen={!!selectedReport}
          onClose={() => setSelectedReport(null)}
          onUpdateStatus={() => {
            setSelectedReport(null);
            fetchReports();
          }}
        />
      )}
    </div>
  );
};

export const AdminReportsPage: React.FC = () => (
  <ErrorBoundary fallbackTitle="Admin Counterfeit Reports Error">
    <AdminReportsPageContent />
  </ErrorBoundary>
);
