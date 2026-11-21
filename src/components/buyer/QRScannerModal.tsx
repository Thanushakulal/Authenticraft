import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode, Html5QrcodeSupportedFormats, type Html5QrcodeCameraScanConfig, Html5QrcodeScannerState } from 'html5-qrcode';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { QrCode, Sparkles, AlertTriangle, CheckCircle2, RefreshCw, Upload, Camera } from 'lucide-react';
import { productService } from '../../services/productService';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

export interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Extracts Product ID from various AuthentiCraft QR formats:
 * - Full verification URL: https://authenticraft-seven.vercel.app/verify?productId=6ae1c8d1e11c3748831b0dad
 * - URL query parameter: ?productId=... or ?id=...
 * - Route paths: /verify/:productId or /certificate/:productId
 * - JSON payload: {"productId":"..."}
 * - Raw Product ID string: 6ae1c8d1e11c3748831b0dad or AC-KA-1001
 */
export const extractProductIdFromQr = (qrString: string): string => {
  if (!qrString) return '';
  const trimmed = qrString.trim();

  // Try parsing as standard URL first
  try {
    const url = new URL(trimmed);
    const pParam = url.searchParams.get('productId') || url.searchParams.get('id');
    if (pParam) return decodeURIComponent(pParam).trim();

    // Check pathname: e.g. /verify/68f1807d... or /certificate/68f1807d...
    const pathSegments = url.pathname.split('/').filter(Boolean);
    if (pathSegments.length > 0) {
      const last = pathSegments[pathSegments.length - 1];
      if (last && !['verify', 'certificate', 'products'].includes(last.toLowerCase())) {
        return decodeURIComponent(last).trim();
      }
    }
  } catch {
    // Not a full URL string, continue with fallback parsers
  }

  // Regex fallback for productId query param in relative or malformed URLs
  const queryMatch = trimmed.match(/[?&]productId=([^&#]+)/i);
  if (queryMatch && queryMatch[1]) {
    return decodeURIComponent(queryMatch[1]).trim();
  }

  // Regex fallback for path: /verify/<id>
  const pathMatch = trimmed.match(/\/verify\/([^/?#]+)/i);
  if (pathMatch && pathMatch[1]) {
    return decodeURIComponent(pathMatch[1]).trim();
  }

  // JSON format fallback
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed.productId) return String(parsed.productId).trim();
      if (parsed.id) return String(parsed.id).trim();
    } catch {
      // Ignore JSON parse errors
    }
  }

  // Plain Product ID string (strip surrounding quotes if present)
  return trimmed.replace(/^["']|["']$/g, '');
};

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
  const isProcessingQrRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCameraScan = async () => {
    const scanner = html5QrcodeRef.current;
    if (scanner) {
      try {
        const state = scanner.getState();
        if (state === Html5QrcodeScannerState.SCANNING || state === Html5QrcodeScannerState.PAUSED) {
          await scanner.stop();
        }
      } catch (err) {
        console.warn('Error stopping camera:', err);
      } finally {
        isScannerRunningRef.current = false;
        try {
          scanner.clear();
        } catch {
          // Ignore DOM cleanup error
        }
      }
    }
  };

  const startCameraScan = async () => {
    setScannerState('STARTING');
    setErrorMessage('');
    isProcessingQrRef.current = false;

    // Small delay to ensure the container is mounted in DOM
    setTimeout(async () => {
      try {
        await stopCameraScan();

        const scannerId = 'qr-reader-container';
        const container = document.getElementById(scannerId);
        if (!container) {
          setScannerState('UNAVAILABLE');
          setErrorMessage(t('qr_camera_unavailable_msg') || 'Camera container element not found.');
          return;
        }

        // Initialize with format restriction and native BarcodeDetector acceleration
        const html5Qrcode = new Html5Qrcode(scannerId, {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          verbose: false,
          useBarCodeDetectorIfSupported: true,
          experimentalFeatures: {
            useBarCodeDetectorIfSupported: true
          }
        });
        html5QrcodeRef.current = html5Qrcode;

        const config: Html5QrcodeCameraScanConfig = {
          fps: 15,
          qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
            const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
            // Dynamic proportional qrbox to avoid clipping or aspect distortion
            const size = Math.max(Math.min(Math.floor(minEdge * 0.75), 300), 160);
            return { width: size, height: size };
          },
          videoConstraints: {
            facingMode: { ideal: 'environment' },
            width: { min: 640, ideal: 1280, max: 1920 },
            height: { min: 480, ideal: 720, max: 1080 }
          }
        };

        // Determine camera device ID or fallback to facingMode
        let cameraIdOrConfig: string | { facingMode: string } = { facingMode: 'environment' };
        try {
          const cameras = await Html5Qrcode.getCameras();
          if (cameras && cameras.length > 0) {
            const backCam = cameras.find((c) =>
              c.label.toLowerCase().includes('back') ||
              c.label.toLowerCase().includes('rear') ||
              c.label.toLowerCase().includes('environment')
            );
            cameraIdOrConfig = backCam ? backCam.id : cameras[0].id;
          }
        } catch {
          // Keep default facingMode
        }

        await html5Qrcode.start(
          cameraIdOrConfig,
          config,
          async (decodedText) => {
            // Guard against concurrent execution on multiple fast frames
            if (isProcessingQrRef.current) return;
            isProcessingQrRef.current = true;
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
        isProcessingQrRef.current = false;

        const errStr = String(err).toLowerCase();
        if (errStr.includes('denied') || errStr.includes('notallowed') || errStr.includes('permission')) {
          setScannerState('PERMISSION_DENIED');
          setErrorMessage(t('qr_permission_denied_msg') || 'Camera access was denied. Please allow camera permissions or upload a QR image.');
        } else {
          setScannerState('UNAVAILABLE');
          setErrorMessage(t('qr_camera_unavailable_msg') || 'Camera is unavailable. Please check your camera connection or upload a QR image.');
        }
      }
    }, 150);
  };

  useEffect(() => {
    if (isOpen) {
      startCameraScan();
    } else {
      stopCameraScan();
      setScannerState('IDLE');
      isProcessingQrRef.current = false;
    }
    return () => {
      stopCameraScan();
      isProcessingQrRef.current = false;
    };
  }, [isOpen]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setScannerState('STARTING');
      setErrorMessage('');
      await stopCameraScan();

      let scanner = html5QrcodeRef.current;
      if (!scanner) {
        scanner = new Html5Qrcode('qr-reader-container', {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          verbose: false,
          useBarCodeDetectorIfSupported: true
        });
        html5QrcodeRef.current = scanner;
      }

      const decodedText = await scanner.scanFile(file, false);
      if (decodedText) {
        await handleQrDataDetected(decodedText);
      } else {
        throw new Error('No QR code detected');
      }
    } catch (err) {
      console.warn('File QR Scan Error:', err);
      setScannerState('INVALID');
      setErrorMessage(t('qr_invalid_msg') || 'Could not detect a valid AuthentiCraft QR code in the selected image. Please try another image.');
      isProcessingQrRef.current = false;
    } finally {
      e.target.value = '';
    }
  };

  const handleQrDataDetected = async (rawQrString: string) => {
    const pId = extractProductIdFromQr(rawQrString);
    if (!pId) {
      setScannerState('INVALID');
      setErrorMessage(t('qr_invalid_msg') || 'Invalid QR code content. Could not extract a Product ID.');
      isProcessingQrRef.current = false;
      return;
    }

    setScannerState('DETECTED');
    setDetectedProductId(pId);
    await stopCameraScan();

    // Query backend/database for product
    const product = await productService.getProductById(pId);

    if (!product) {
      setScannerState('NOT_FOUND');
      setErrorMessage(`${t('qr_not_found_msg') || 'Product not found in registry'} (ID: ${pId})`);
      showToast(t('verify_not_found_title') || 'Product Not Found', `${t('cert_product_id') || 'Product ID'}: ${pId}`, 'warning');
      isProcessingQrRef.current = false;
      return;
    }

    // Success flow
    showToast(t('qr_detected_msg') || 'QR Code Detected ✓', `${product.productName}`, 'success');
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
      <div className="space-y-4">
        {/* Style injection to ensure video preserves aspect ratio inside Html5Qrcode */}
        <style>{`
          #qr-reader-container video {
            max-width: 100% !important;
            height: auto !important;
            object-fit: contain !important;
            margin: 0 auto;
            border-radius: 0.75rem;
          }
          #qr-shaded-region {
            border-radius: 0.75rem;
          }
        `}</style>

        {/* Live Camera Viewfinder */}
        <div className="relative w-full min-h-[300px] max-h-[380px] rounded-2xl bg-slate-950 overflow-hidden flex flex-col items-center justify-center border-2 border-amber-900/30 shadow-inner">
          {/* html5-qrcode target div */}
          <div id="qr-reader-container" className="w-full flex items-center justify-center"></div>

          {/* Scanner State Overlays */}
          {scannerState === 'STARTING' && (
            <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center text-amber-300 text-xs space-y-2 p-4 text-center z-20">
              <RefreshCw className="w-8 h-8 animate-spin text-heritage-terracotta" />
              <p className="font-semibold">{t('qr_allow_camera_msg') || 'Initializing camera...'}</p>
            </div>
          )}

          {scannerState === 'SCANNING' && (
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-between p-4 z-10">
              <div className="w-full flex justify-between items-center text-[11px] text-white/70 font-mono">
                <span className="flex items-center gap-1.5 bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  Camera Active
                </span>
                <span className="bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-xs">
                  Align QR in box
                </span>
              </div>
            </div>
          )}

          {scannerState === 'DETECTED' && (
            <div className="absolute inset-0 bg-emerald-950/90 backdrop-blur-sm flex flex-col items-center justify-center text-emerald-300 text-xs space-y-2 p-4 text-center z-30">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 animate-bounce" />
              <p className="font-bold text-sm">{t('qr_detected_msg') || 'QR Code Detected ✓'}</p>
              <p className="font-mono text-white text-xs">{detectedProductId}</p>
            </div>
          )}

          {(scannerState === 'PERMISSION_DENIED' || scannerState === 'UNAVAILABLE' || scannerState === 'NOT_FOUND' || scannerState === 'INVALID') && (
            <div className="absolute inset-0 bg-slate-950/95 p-6 flex flex-col items-center justify-center text-center space-y-3 z-30">
              <AlertTriangle className="w-10 h-10 text-amber-400" />
              <p className="text-xs text-amber-200 leading-relaxed font-medium">{errorMessage}</p>
              <div className="flex gap-2">
                <Button size="sm" variant="gold" onClick={startCameraScan} icon={<RefreshCw className="w-3.5 h-3.5" />}>
                  {t('qr_try_again_btn')}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => fileInputRef.current?.click()} icon={<Upload className="w-3.5 h-3.5" />}>
                  Upload QR Image
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Scan Actions: File Upload & Camera Reconnect */}
        <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium cursor-pointer transition-colors shadow-2xs">
            <Upload className="w-3.5 h-3.5 text-heritage-terracotta" />
            <span>Upload QR Image</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          </label>

          <Button
            size="sm"
            variant="ghost"
            onClick={startCameraScan}
            icon={<Camera className="w-3.5 h-3.5" />}
          >
            Reset Camera
          </Button>
        </div>

        {/* Quick Test Demo IDs */}
        <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs space-y-2">
          <span className="font-bold text-amber-900 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-heritage-gold" /> {t('qr_demo_test_title')}
          </span>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Channapatna Toy Horse', id: '6ae1c8d1e11c3748831b0dad' },
              { label: 'Rocking Horse', id: '68f1807d92f9b1c70e2815a1' },
              { label: 'Demo ID', id: 'AC-KA-1001' }
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => handleQrDataDetected(item.id)}
                className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-slate-800 font-mono text-[11px] hover:bg-amber-100 transition-colors"
                title={`Test product ${item.id}`}
              >
                {item.label}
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
              placeholder="e.g. 6ae1c8d1e11c3748831b0dad or AC-KA-1001"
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
