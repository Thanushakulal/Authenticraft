import React, { useState } from 'react';
import { Button } from '../common/Button';
import { Radio, ShieldCheck, Cpu, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { iotService, type NfcScanResult } from '../../services/iotService';

interface PhysicalTagWidgetProps {
  productId?: string;
  onTagScanned?: (result: NfcScanResult) => void;
}

export const PhysicalTagWidget: React.FC<PhysicalTagWidgetProps> = ({ productId, onTagScanned }) => {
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
              Physical Tag / ESP32 NFC Reader Interface
            </h3>
          </div>
          <span className="text-[10px] font-mono bg-indigo-900/80 text-indigo-200 border border-indigo-700 px-2 py-0.5 rounded-full">
            IoT Hardware Layer
          </span>
        </div>

        {/* Scan Trigger / Results View */}
        {!scanResult && !isScanning && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-2">
            <div>
              <p className="text-xs font-semibold text-slate-200">Test Physical Tag Proximity Inspection</p>
              <p className="text-[11px] text-slate-400">Simulates ESP32 micro-controller reading the NTAG216 high-security RFID chip embedded inside the physical handicraft seal.</p>
            </div>
            <Button
              variant="gold"
              size="sm"
              onClick={handleTriggerScan}
              icon={<Radio className="w-4 h-4" />}
            >
              Simulate NFC Tag Scan
            </Button>
          </div>
        )}

        {isScanning && (
          <div className="py-6 flex flex-col items-center justify-center text-center space-y-2">
            <RefreshCw className="w-8 h-8 text-amber-400 animate-spin" />
            <p className="text-xs font-semibold text-amber-200">Communicating with ESP32 NFC Hardware...</p>
            <p className="text-[10px] font-mono text-slate-400">Target frequency: 13.56 MHz High-Frequency RFID</p>
          </div>
        )}

        {scanResult && (
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-indigo-900/40 border border-indigo-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 block font-mono">NFC Tag Status</span>
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Detected ✓
                </span>
              </div>

              <div className="bg-indigo-900/40 border border-indigo-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 block font-mono">Product ID</span>
                <span className="text-xs font-bold font-mono text-amber-300 mt-0.5 block">
                  {scanResult.productId}
                </span>
              </div>

              <div className="bg-indigo-900/40 border border-indigo-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 block font-mono">Blockchain Status</span>
                <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 mt-0.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified ✓
                </span>
              </div>

              <div className="bg-indigo-900/40 border border-indigo-800 p-3 rounded-xl">
                <span className="text-[10px] text-slate-400 block font-mono">AI Similarity Score</span>
                <span className="text-xs font-bold text-emerald-400 mt-0.5 block">
                  94% Match
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between bg-emerald-950/60 border border-emerald-700/60 p-3 rounded-xl">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <div>
                  <span className="text-[10px] font-mono text-emerald-300 block uppercase tracking-wider">Final IoT Hardware Status</span>
                  <span className="text-sm font-bold text-emerald-300 font-heritage">LIKELY AUTHENTIC</span>
                </div>
              </div>
              <button
                onClick={handleTriggerScan}
                className="text-[10px] text-slate-300 hover:text-white underline font-mono mt-2 sm:mt-0"
              >
                Scan Another Tag
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
