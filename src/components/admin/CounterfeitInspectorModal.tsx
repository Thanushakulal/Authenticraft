import React, { useState } from 'react';
import type { Report, ReportStatus } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { StatusBadge } from '../common/Badge';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { reportService } from '../../services/reportService';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';

interface CounterfeitInspectorModalProps {
  report: Report | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated?: () => void;
  onUpdateStatus?: () => void;
}

export const CounterfeitInspectorModal: React.FC<CounterfeitInspectorModalProps> = ({
  report,
  isOpen,
  onClose,
  onUpdated,
  onUpdateStatus
}) => {
  const { t } = useAuth();
  const { showToast } = useNotification();
  const [isLoading, setIsLoading] = useState(false);
  const [adminNotes, setAdminNotes] = useState(report?.adminNotes || '');

  if (!report) return null;

  const handleStatusChange = async (status: ReportStatus) => {
    setIsLoading(true);
    try {
      await reportService.updateReportStatus(report.reportId, status, adminNotes);
      showToast('Report Status Updated', `Case ${report.reportId} set to ${status}.`, 'success');
      if (onUpdated) onUpdated();
      if (onUpdateStatus) onUpdateStatus();
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('forensic_modal_title')} maxWidth="4xl">
      <div className="space-y-6 text-xs">
        {/* Report Overview Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-heritage font-bold text-slate-900">{report.productName}</h3>
              <span className="font-mono text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold">
                {report.reportId}
              </span>
            </div>
            <p className="text-slate-500 font-mono text-[11px]">{t('forensic_target_id')}: {report.productId}</p>
          </div>
          <StatusBadge status={report.status} />
        </div>

        {/* Forensic Evidence Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Buyer Uploaded Evidence Image */}
          <div className="space-y-2">
            <span className="font-semibold text-slate-700 block">{t('forensic_buyer_photo')}</span>
            <div className="aspect-video rounded-2xl overflow-hidden bg-slate-900 border border-slate-200 relative">
              <img
                src={report.reportImage || 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&q=80&w=600'}
                alt="Report Evidence"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* AI Forensic Scores & Discrepancies */}
          <div className="space-y-3">
            <span className="font-semibold text-slate-700 block">{t('forensic_findings')}</span>
            <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-600">{t('forensic_category_reason')}</span>
                <span className="font-bold text-red-600">{report.reason}</span>
              </div>

              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-600">{t('verify_qr_status')}:</span>
                <span className="font-mono font-bold text-slate-900">{report.qrStatus || 'Invalid / Copied'}</span>
              </div>

              <div className="flex justify-between items-center pb-2 border-b border-slate-200">
                <span className="text-slate-600">{t('verify_blockchain_status')}:</span>
                <span className="font-mono font-bold text-slate-900">{report.blockchainStatus || 'Unverified'}</span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-600">{t('ai_score_label')}:</span>
                <span className="font-mono font-bold text-red-700">
                  {report.aiSimilarityScore ? `${report.aiSimilarityScore}%` : 'N/A'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Complaint Statement */}
        <div className="space-y-1">
          <span className="font-semibold text-slate-700 block">{t('report_desc_label')}</span>
          <p className="p-3 bg-red-50/50 rounded-xl border border-red-200 text-slate-700 leading-relaxed">
            {report.description}
          </p>
        </div>

        {/* Admin Enforcement Notes */}
        <div className="space-y-1.5 pt-2 border-t border-slate-100">
          <label className="font-semibold text-slate-800 block">{t('admin_notes_label')}</label>
          <textarea
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
            placeholder={t('forensic_notes_placeholder')}
            rows={3}
            className="w-full p-3 rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
          />
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-slate-100">
          <Button variant="ghost" size="sm" onClick={onClose}>
            {t('btn_close')}
          </Button>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleStatusChange('Under Review')}
              isLoading={isLoading}
            >
              {t('badge_under_review')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              className="bg-red-700 hover:bg-red-800 text-white"
              onClick={() => handleStatusChange('Confirmed Suspicious')}
              isLoading={isLoading}
              icon={<AlertTriangle className="w-3.5 h-3.5" />}
            >
              {t('forensic_action_suspicious')}
            </Button>
            <Button
              variant="gold"
              size="sm"
              onClick={() => handleStatusChange('Resolved')}
              isLoading={isLoading}
              icon={<CheckCircle2 className="w-3.5 h-3.5" />}
            >
              {t('forensic_action_resolved')}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
