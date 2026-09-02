import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { verificationService } from '../../services/verificationService';
import type { Verification } from '../../types';
import { StatusBadge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { QRScannerModal } from '../../components/buyer/QRScannerModal';
import { useAuth } from '../../context/AuthContext';
import { FileText, QrCode, ArrowRight } from 'lucide-react';

export const BuyerHistoryPage: React.FC = () => {
  const { t } = useAuth();
  const navigate = useNavigate();
  const [verifications, setVerifications] = useState<Verification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    const fetchHistory = async () => {
      setIsLoading(true);
      try {
        const list = await verificationService.getVerificationHistory();
        setVerifications(list);
      } finally {
        setIsLoading(false);
      }
    };
    fetchHistory();
  }, []);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-heritage-terracotta border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 font-mono">Loading History...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-heritage font-bold text-slate-900">{t('history_title')}</h1>
          <p className="text-xs text-slate-500">{t('history_subtitle')}</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setScannerOpen(false)} icon={<QrCode className="w-4 h-4" />}>
          {t('buyer_btn_scan_qr')}
        </Button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {verifications.length === 0 ? (
          <div className="p-12 text-center space-y-4">
            <FileText className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="text-lg font-heritage font-bold text-slate-900">{t('history_empty_title')}</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">{t('history_empty_desc')}</p>
            <Button variant="gold" size="sm" onClick={() => setScannerOpen(true)} icon={<QrCode className="w-4 h-4" />}>
              {t('buyer_btn_scan_qr')}
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-mono border-b border-slate-200 uppercase">
                <tr>
                  <th className="p-4">{t('history_col_product')}</th>
                  <th className="p-4">{t('history_col_date')}</th>
                  <th className="p-4">{t('history_col_qr')}</th>
                  <th className="p-4">{t('history_col_blockchain')}</th>
                  <th className="p-4">{t('history_col_ai')}</th>
                  <th className="p-4">{t('history_col_result')}</th>
                  <th className="p-4 text-right">{t('history_col_action')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {verifications.map((v) => (
                  <tr key={v.verificationId} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-900 shrink-0">
                          <img src={v.buyerUploadedImage} alt={v.productName} className="w-full h-full object-cover" />
                        </div>
                        <div>
                          <p className="font-heritage font-bold text-slate-900 text-xs">{v.productName}</p>
                          <p className="font-mono text-[10px] text-slate-400">ID: {v.productId}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 font-mono text-slate-600">{new Date(v.date).toLocaleDateString()}</td>
                    <td className="p-4">
                      <StatusBadge status={v.qrVerificationStatus} size="sm" />
                    </td>
                    <td className="p-4">
                      <StatusBadge status={v.blockchainVerificationStatus} size="sm" />
                    </td>
                    <td className="p-4 font-mono font-bold text-slate-900">
                      {v.aiSimilarityScore ? `${v.aiSimilarityScore}%` : 'N/A'}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={v.finalResult} size="sm" />
                    </td>
                    <td className="p-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/verify?productId=${v.productId}`)}
                        icon={<ArrowRight className="w-3.5 h-3.5" />}
                      >
                        {t('btn_view')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <QRScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
};
