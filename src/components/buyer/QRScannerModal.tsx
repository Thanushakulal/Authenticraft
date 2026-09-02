import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { QrCode, Zap, ZapOff, Sparkles, Camera, ArrowRight, AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { productService } from '../../services/productService';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({ isOpen, onClose }) => {
  const { t } = useAuth();
  const { showToast } = useNotification();
  const navigate = useNavigate();

  const [manualId, setManualId] = useState('');
  const [scannerState, setScannerState] = useState<'IDLE' | 'STARTING' | 'SCANNING' | 'DETECTED' | 'PERMISSION_DENIED' | 'UNAVAILABLE' | 'NOT_FOUND' | 'INVALID'>('IDLE');
  const [errorMessage, setErrorMessage] = useState('');
  const [detectedProductId, setDetectedProductId] = useState('');

  const html5QrcodeRef = useRef<Html5Qrcode | null>(null);
  const isScannerRunningRef = useRef(false);

  const stopCameraScan = async () => {
    if (html5QrcodeRef.current && isScannerRunningRef.current) {
      try {
        await html5QrcodeRef.current.stop();
        isScannerRunningRef.current = false;
      } catch (err) {
        console.warn('Error stopping camera:', err);
      }
    }
  };

  const startCameraScan = async () => {
    setScannerState('STARTING');
    setErrorMessage('');

    // Ensure DOM container exists
    setTimeout(async () => {
      try {
        await stopCameraScan();

        const scannerId = 'qr-reader-container';
        const container = document.getElementById(scannerId);
        if (!container) {
          setScannerState('UNAVAILABLE');
          setErrorMessage(t('qr_camera_unavailable_msg'));
          return;
        }

        const html5Qrcode = new Html5Qrcode(scannerId);
        html5QrcodeRef.current = html5Qrcode;

        const config = { fps: 10, qrbox: { width: 220, height: 220 } };

        await html5Qrcode.start(
          { facingMode: 'environment' },
          config,
          async (decodedText) => {
            // QR Code Successfully Detected
            isScannerRunningRef.current = true;
            await handleQrDataDetected(decodedText);
          },
          () => {
            // Quiet scan loop
          }
        );

        isScannerRunningRef.current = true;
        setScannerState('SCANNING');
      } catch (err: any) {
        console.error('Camera Scanner Error:', err);
        isScannerRunningRef.current = false;
        
        const errStr = String(err).toLowerCase();
        if (errStr.includes('denied') || errStr.includes('notallowed') || errStr.includes('permission')) {
          setScannerState('PERMISSION_DENIED');
          setErrorMessage(t('qr_permission_denied_msg'));
        } else {
          setScannerState('UNAVAILABLE');
          setErrorMessage(t('qr_camera_unavailable_msg'));
        }
      }
    }, 200);
  };

  useEffect(() => {
    if (isOpen) {
      startCameraScan();
    } else {
      stopCameraScan();
      setScannerState('IDLE');
    }
    return () => {
      stopCameraScan();
    };
  }, [isOpen]);

  const extractProductIdFromQr = (qrString: string): string => {
    if (!qrString) return '';
    const trimmed = qrString.trim();
    // If QR contains full URL (e.g. https://authenticraft.org/verify/AC-KA-1001)
    if (trimmed.includes('/verify/')) {
      const parts = trimmed.split('/verify/');
      return parts[1] ? parts[1].split('?')[0] : trimmed;
    }
    // If QR contains query param e.g. ?productId=AC-KA-1001
    if (trimmed.includes('productId=')) {
      const match = trimmed.match(/productId=([^&]+)/);
      if (match && match[1]) return match[1];
    }
    return trimmed;
  };

  const handleQrDataDetected = async (rawQrString: string) => {
    const pId = extractProductIdFromQr(rawQrString);
    if (!pId) {
      setScannerState('INVALID');
      setErrorMessage(t('qr_invalid_msg'));
      return;
    }

    setScannerState('DETECTED');
    setDetectedProductId(pId);
    await stopCameraScan();

    // Query backend/database for product
    const product = await productService.getProductById(pId);

    if (!product) {
      setScannerState('NOT_FOUND');
      setErrorMessage(`${t('qr_not_found_msg')} (ID: ${pId})`);
      showToast('Product Not Found', `Product ID ${pId} was not found in registry.`, 'warning');
      return;
    }

    // Success flow
    showToast('QR Code Detected ✓', `Product ${product.productName} retrieved successfully!`, 'success');
    onClose();
    navigate(`/verify?productId=${encodeURIComponent(pId)}`);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualId.trim()) return;
    const cleanId = manualId.trim();
    onClose();
    navigate(`/verify?productId=${encodeURIComponent(cleanId)}`);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={t('qr_modal_title')} maxWidth="md">
      <div className="space-y-5">
        {/* Live Camera Container Viewfinder */}
        <div className="relative w-full aspect-square max-h-[300px] rounded-2xl bg-slate-950 overflow-hidden flex flex-col items-center justify-center border-2 border-amber-900/30 shadow-inner">
          {/* html5-qrcode target div */}
          <div id="qr-reader-container" className="w-full h-full object-cover"></div>

          {/* Scanner State Overlays */}
          {scannerState === 'STARTING' && (
            <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center text-amber-300 text-xs space-y-2 p-4 text-center">
              <RefreshCw className="w-8 h-8 animate-spin text-heritage-terracotta" />
              <p className="font-semibold">{t('qr_allow_camera_msg')}</p>
            </div>
          )}

          {scannerState === 'DETECTED' && (
            <div className="absolute inset-0 bg-emerald-950/90 backdrop-blur-sm flex flex-col items-center justify-center text-emerald-300 text-xs space-y-2 p-4 text-center z-30">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 animate-bounce" />
              <p className="font-bold text-sm">{t('qr_detected_msg')}</p>
              <p className="font-mono text-white text-xs">{detectedProductId}</p>
            </div>
          )}

          {(scannerState === 'PERMISSION_DENIED' || scannerState === 'UNAVAILABLE' || scannerState === 'NOT_FOUND' || scannerState === 'INVALID') && (
            <div className="absolute inset-0 bg-slate-950/95 p-6 flex flex-col items-center justify-center text-center space-y-3 z-30">
              <AlertTriangle className="w-10 h-10 text-amber-400" />
              <p className="text-xs text-amber-200 leading-relaxed font-medium">{errorMessage}</p>
              <Button size="sm" variant="gold" onClick={startCameraScan} icon={<RefreshCw className="w-3.5 h-3.5" />}>
                {t('qr_try_again_btn')}
              </Button>
            </div>
          )}
        </div>

        {/* Demo Quick Test IDs */}
        <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs space-y-2">
          <span className="font-bold text-amber-900 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-heritage-gold" /> Demo Test Product QRs:
          </span>
          <div className="flex flex-wrap gap-2">
            {['AC-KA-1001', 'AC-KA-1002', 'AC-JK-2004'].map((id) => (
              <button
                key={id}
                onClick={() => handleQrDataDetected(id)}
                className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-slate-800 font-mono text-[11px] hover:bg-amber-100"
              >
                Test {id}
              </button>
            ))}
          </div>
        </div>

        {/* Fallback Manual Product ID Input Form */}
        <form onSubmit={handleManualSubmit} className="pt-2 border-t border-slate-100 space-y-2">
          <label className="text-xs font-semibold text-slate-700 block">{t('qr_manual_label')}</label>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="e.g. AC-KA-1001"
              value={manualId}
              onChange={(e) => setManualId(e.target.value)}
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono focus:ring-2 focus:ring-heritage-terracotta"
            />
            <Button type="submit" variant="primary" size="sm" disabled={!manualId.trim()} icon={<QrCode className="w-4 h-4" />}>
              {t('qr_manual_btn')}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
