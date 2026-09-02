import React, { useState } from 'react';
import type { Report, ReportStatus } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { StatusBadge } from '../common/Badge';
import { ShieldCheck, AlertTriangle, CheckCircle2, XCircle, FileText, ArrowRight } from 'lucide-react';
import { reportService } from '../../services/reportService';
import { useNotification } from '../../context/NotificationContext';

interface CounterfeitInspectorModalProps {
  report: Report | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

export const CounterfeitInspectorModal: React.FC<CounterfeitInspectorModalProps> = ({
  report,
  isOpen,
  onClose,
  onUpdated
}) => {
  const { showToast } = useNotification();
  const [isLoading, setIsLoading] = useState(false);
  const [adminNotes, setAdminNotes] = useState(report?.adminNotes || '');

  if (!report) return null;

  const handleUpdateStatus = async (status: ReportStatus) => {
    setIsLoading(true);
    try {
      await reportService.updateReportStatus(report.reportId, status, adminNotes);
      showToast('Report Updated', `Report status changed to ${status}.`, 'success');
      onUpdated();
      onClose();
    } finally {
      setIsLoading(false);
    }
  };

  const regImage = 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&q=80&w=800';
  const buyerImage = report.reportImage || 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&q=80&w=800';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Counterfeit Report Forensic Inspector" maxWidth="4xl">
      <div className="space-y-6">
        {/* Header Summary Pill */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-900 text-white">
          <div>
            <div className="flex items-center gap-2">
              <StatusBadge status={report.status} size="lg" />
              <span className="font-mono text-xs text-amber-300">{report.reportId}</span>
            </div>
            <h3 className="text-base font-heritage font-bold mt-1 text-slate-100">{report.productName}</h3>
            <p className="text-xs text-slate-400 font-mono">Product ID: {report.productId} • Reported: {new Date(report.date).toLocaleDateString()}</p>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono border-l border-slate-700 pl-4">
            <div>
              <span className="text-slate-400 block text-[10px]">QR Code Status</span>
              <span className="text-emerald-400 font-bold">{report.qrStatus || 'Valid'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">Blockchain Tx</span>
              <span className="text-emerald-400 font-bold">{report.blockchainStatus || 'Verified'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">AI Score Match</span>
              <span className={`font-bold font-mono text-sm ${(report.aiSimilarityScore || 48) < 75 ? 'text-red-400' : 'text-emerald-400'}`}>
                {report.aiSimilarityScore || 48}% Match
              </span>
            </div>
          </div>
        </div>

        {/* Side-by-Side Photo Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Registered Photo */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
              Registered Artisan Reference Photo
            </span>
            <div className="rounded-2xl overflow-hidden bg-slate-900 border-2 border-emerald-300 aspect-square">
              <img src={regImage} alt="Registered Original" className="w-full h-full object-cover" />
            </div>
            <p className="text-[10px] text-emerald-700 font-semibold text-center">✓ Registered Master Artisan Weave</p>
          </div>

          {/* Buyer Reported Photo */}
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 block">
              Reported Buyer Suspicious Photo
            </span>
            <div className="rounded-2xl overflow-hidden bg-slate-900 border-2 border-red-400 aspect-square">
              <img src={buyerImage} alt="Reported Item" className="w-full h-full object-cover" />
            </div>
            <p className="text-[10px] text-red-600 font-semibold text-center">⚠️ Deviates from registered AI baseline</p>
          </div>
        </div>

        {/* Report Details */}
        <div className="p-4 bg-amber-50/70 rounded-xl border border-amber-200 text-xs space-y-2">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <strong className="text-sm">{report.reason}</strong>
          </div>
          <p className="text-slate-700 leading-relaxed pl-6">{report.description}</p>
        </div>

        {/* Admin Notes Form */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-800 block">GI Authority Investigation Notes:</label>
          <textarea
            rows={2}
            value={adminNotes}
            onChange={(e) => setAdminNotes(e.target.value)}
            placeholder="Add inspector notes, market enforcement action, or test results..."
            className="w-full p-3 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-heritage-indigo"
          />
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <Button variant="ghost" onClick={onClose}>
            Close Inspector
          </Button>

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleUpdateStatus('Under Review')}
              isLoading={isLoading}
            >
              Mark Under Review
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => handleUpdateStatus('Confirmed Suspicious')}
              isLoading={isLoading}
              icon={<XCircle className="w-4 h-4" />}
            >
              Confirm Counterfeit Flag
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleUpdateStatus('Resolved')}
              isLoading={isLoading}
              icon={<CheckCircle2 className="w-4 h-4" />}
            >
              Resolve & Close Case
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
