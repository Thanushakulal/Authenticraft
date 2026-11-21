import React, { useState } from 'react';
import { Button } from '../common/Button';
import { Radio, ShieldCheck, Cpu, RefreshCw, CheckCircle2 } from 'lucide-react';
import { iotService, type NfcScanResult } from '../../services/iotService';
import { useAuth } from '../../context/AuthContext';

interface PhysicalTagWidgetProps {
  productId?: string;
  onTagScanned?: (result: NfcScanResult) => void;
}

export const PhysicalTagWidget: React.FC<PhysicalTagWidgetProps> = ({ productId, onTagScanned }) => {
  const { t } = useAuth();
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<NfcScanResult | null>(null);

  const handleTriggerScan = async () => {
    setIsScanning(true);
    try {
      const res = await iotService.scanPhysicalTag(productId || 'AC-KA-1001');
      setScanResult(res);
      if (onTagScanned) onTagScanned(res);
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 shadow-xl relative overflow-hidden">
      {/* Background Chip Grid Graphics */}
      <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
        <Cpu className="w-36 h-36 text-indigo-400" />
      </div>

      <div className="relative z-10 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-indigo-800/60 pb-3">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
            <h3 className="text-sm font-heritage font-bold text-amber-300 uppercase tracking-wider">
              {t('iot_nfc_title')}
            </h3>
          </div>
          <span className="text-[10px] font-mono bg-indigo-900/80 text-indigo-200 border border-indigo-700 px-2 py-0.5 rounded-full">
            {t('iot_nfc_layer')}
          </span>
        </div>

        {/* Scan Trigger / Results View */}
        {!scanResult && !isScanning && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-2">
            <div>
              <p className="text-xs font-semibold text-slate-200">{t('iot_nfc_test_label')}</p>
              <p className="text-[11px] text-slate-400">{t('iot_nfc_test_desc')}</p>
            </div>
            <Button
              variant="gold"
              size="sm"
              onClick={handleTriggerScan}
              icon={<Radio className="w-4 h-4" />}
            >
              {t('iot_nfc_btn_scan')}
            </Button>
          </div>
        )}

        {isScanning && (
          <div className="py-6 flex flex-col items-center justify-center text-center space-y-2">
            <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
            <p className="text-xs font-semibold text-amber-200">{t('iot_nfc_communicating')}</p>
            <p className="text-[10px] font-mono text-slate-400">{t('iot_nfc_freq')}</p>
          </div>
        )}

        {scanResult && (
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-indigo-900/40 border border-indigo-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 block font-mono">{t('iot_nfc_status_label')}</span>
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {t('iot_nfc_detected_badge')}
                </span>
              </div>

              <div className="bg-indigo-900/40 border border-indigo-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 block font-mono">{t('iot_nfc_product_id')}</span>
                <span className="text-xs font-bold font-mono text-amber-300 mt-0.5 block">
                  {scanResult.productId}
                </span>
              </div>

              <div className="bg-indigo-900/40 border border-indigo-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 block font-mono">{t('iot_nfc_bc_status')}</span>
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> {t('iot_nfc_bc_verified')}
                </span>
              </div>

              <div className="bg-indigo-900/40 border border-indigo-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 block font-mono">{t('iot_nfc_similarity')}</span>
                <span className="text-xs font-bold text-emerald-400 mt-0.5 block">
                  94% {t('ai_compare_visual_similarity')}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between bg-emerald-950/60 border border-emerald-700/60 p-3 rounded-xl">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <div>
                  <span className="text-[10px] font-mono text-emerald-300 block uppercase tracking-wider">{t('iot_nfc_final_status')}</span>
                  <span className="text-sm font-bold text-emerald-300 font-heritage">{t('badge_likely_authentic')}</span>
                </div>
              </div>
              <button
                onClick={handleTriggerScan}
                className="text-[10px] text-slate-300 hover:text-white underline font-mono mt-2 sm:mt-0"
              >
                {t('iot_nfc_scan_another')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
