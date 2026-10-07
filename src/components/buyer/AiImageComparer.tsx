import React, { useState } from 'react';
import { Button } from '../common/Button';
import { Camera, Upload, Sparkles, AlertTriangle, ShieldCheck, Info, RefreshCw, Cpu } from 'lucide-react';
import { aiService, type AiAnalysisDetails, type AiState } from '../../services/aiService';
import { useNotification } from '../../context/NotificationContext';
import { useAuth } from '../../context/AuthContext';

interface AiImageComparerProps {
  productId: string;
  registeredImages: string[];
  productName: string;
  onAnalysisComplete?: (details: AiAnalysisDetails, buyerImage: string) => void;
}

export const AiImageComparer: React.FC<AiImageComparerProps> = ({
  productId,
  registeredImages,
  productName,
  onAnalysisComplete
}) => {
  const { t } = useAuth();
  const { showToast } = useNotification();
  const [buyerImage, setBuyerImage] = useState<string | null>(null);
  const [aiState, setAiState] = useState<AiState>('IDLE');
  const [analysisResult, setAnalysisResult] = useState<AiAnalysisDetails | null>(null);

  const defaultRefImage = registeredImages[0] || null;

  const handleImageUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast('Invalid Image', 'Please select a valid image file.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const imgData = reader.result as string;
      setBuyerImage(imgData);
      setAiState('IMAGE_SELECTED');
      setAnalysisResult(null);
    };
    reader.readAsDataURL(file);
  };

  const handleRunAnalysis = async () => {
    if (!buyerImage) return;
    setAiState('ANALYZING');
    try {
      const res = await aiService.analyzeProductSimilarity(productId, registeredImages, buyerImage);
      setAnalysisResult(res);
      setAiState(res.state);
      if (onAnalysisComplete) onAnalysisComplete(res, buyerImage);
    } catch {
      setAiState('ERROR');
      setAnalysisResult({
        serviceConnected: false,
        state: 'ERROR',
        message: 'An error occurred while attempting to contact the AI backend.'
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Section 27: Why AI Physical Inspection is Important */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-950 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-heritage-terracotta shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <p className="font-bold text-sm text-slate-900">{t('ai_why_title')}</p>
          <p className="text-slate-700 leading-relaxed">{t('ai_why_desc')}</p>
        </div>
      </div>

      {/* Side-by-Side Comparison Container */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left: Registered Artisan Image */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              {t('ai_ref_image_label')}
            </span>
            {defaultRefImage ? (
              <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-mono">
                Artisan Uploaded
              </span>
            ) : (
              <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-mono">
                No Reference Photo
              </span>
            )}
          </div>

          <div className="relative rounded-2xl overflow-hidden bg-slate-900 border-2 border-slate-200 aspect-square flex items-center justify-center">
            {defaultRefImage ? (
              <img
                src={defaultRefImage}
                alt="Artisan Registered Reference"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="p-6 text-center text-xs text-slate-400">
                No registered reference photos uploaded by artisan for this product yet.
              </div>
            )}
          </div>
        </div>

        {/* Right: Buyer Physical Product Image */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-heritage-terracotta" />
              {t('ai_buyer_photo_label')}
            </span>
            {buyerImage && (
              <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-mono">
                Photo Captured
              </span>
            )}
          </div>

          <div className="relative rounded-2xl overflow-hidden bg-slate-900 border-2 border-dashed border-slate-300 aspect-square flex items-center justify-center">
            {buyerImage ? (
              <>
                <img
                  src={buyerImage}
                  alt="Buyer Uploaded Product"
                  className="w-full h-full object-cover"
                />

                {/* Animated Scan Line Overlay */}
                {aiState === 'ANALYZING' && (
                  <div className="absolute inset-0 bg-red-950/20 backdrop-blur-[1px] flex flex-col items-center justify-center">
                    <div className="w-full h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_15px_#f59e0b] animate-scan-line absolute top-0"></div>
                    <div className="bg-slate-900/90 text-amber-300 text-xs px-4 py-2 rounded-xl font-mono border border-amber-500/40 animate-pulse flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin" /> {t('ai_state_analyzing')}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-amber-100 text-heritage-terracotta flex items-center justify-center mx-auto">
                  <Camera className="w-6 h-6" />
                </div>
                <p className="text-xs font-medium text-slate-300">{t('ai_sec_desc')}</p>
                <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0])}
                    />
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-heritage-terracotta text-white text-xs font-semibold hover:bg-heritage-terracotta-dark">
                      <Upload className="w-3.5 h-3.5" /> {t('ai_btn_select_file')}
                    </span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Action Button */}
      {buyerImage && aiState !== 'ANALYZING' && (
        <div className="flex justify-center">
          <Button
            variant="gold"
            size="lg"
            onClick={handleRunAnalysis}
            icon={<Cpu className="w-5 h-5 text-slate-900" />}
            className="w-full sm:w-auto min-w-[260px]"
          >
            {t('ai_btn_run_analysis')}
          </Button>
        </div>
      )}

      {/* Honest AI State Output Display */}
      {aiState === 'SERVICE_NOT_AVAILABLE' && (
        <div className="p-6 rounded-2xl bg-slate-900 text-white border border-slate-700 space-y-3 animate-slide-up">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-sm font-heritage">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            {t('ai_state_not_connected')}
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            “{t('ai_state_not_connected')} The frontend sends registered product ID, reference image links, and buyer image payload to the future backend endpoint (POST /api/verification/analyze).”
          </p>
        </div>
      )}

      {aiState === 'RESULT' && analysisResult && analysisResult.similarityScore !== null && analysisResult.similarityScore !== undefined && (
        <div className="space-y-6 pt-4 border-t border-slate-200 animate-slide-up">
          <div
            className={`p-6 rounded-2xl border-2 flex flex-col md:flex-row items-center justify-between gap-6 ${
              analysisResult.similarityScore >= 80
                ? 'bg-emerald-50/80 border-emerald-300 text-emerald-950'
                : analysisResult.similarityScore >= 65
                ? 'bg-amber-50/80 border-amber-300 text-amber-950'
                : 'bg-orange-50/80 border-orange-300 text-orange-950'
            }`}
          >
            <div className="flex items-center gap-5">
              <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path className="text-slate-200" strokeWidth="3.5" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path
                    className={
                      analysisResult.similarityScore >= 80
                        ? 'text-emerald-600'
                        : analysisResult.similarityScore >= 65
                        ? 'text-amber-600'
                        : 'text-orange-600'
                    }
                    strokeDasharray={`${analysisResult.similarityScore}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-2xl font-bold font-mono">{analysisResult.similarityScore}%</span>
                  <span className="text-[9px] uppercase font-semibold tracking-wider">Similarity</span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold font-mono uppercase tracking-wide ${
                    analysisResult.similarityScore >= 80
                      ? 'bg-emerald-200 text-emerald-900'
                      : analysisResult.similarityScore >= 65
                      ? 'bg-amber-200 text-amber-900'
                      : 'bg-orange-200 text-orange-900'
                  }`}>
                    {analysisResult.assessment || 'Visual Similarity Match'}
                  </span>
                  {analysisResult.bestMatchView && (
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-800 text-[11px] font-mono">
                      Matched: {analysisResult.bestMatchView} view
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold pt-1 text-slate-900">{analysisResult.message}</p>
                <p className="text-xs text-slate-600">{productName}</p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setBuyerImage(null);
                setAiState('IDLE');
                setAnalysisResult(null);
              }}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              {t('qr_try_again_btn')}
            </Button>
          </div>

          {/* View breakdown comparisons list */}
          {analysisResult.viewComparisons && analysisResult.viewComparisons.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <h4 className="text-xs font-bold font-mono uppercase text-slate-700 tracking-wider">
                Multi-View Reference Similarity Breakdown
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {analysisResult.viewComparisons.map((v) => (
                  <div key={v.viewType} className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs space-y-1">
                    <span className="font-mono text-[11px] text-slate-500 uppercase block font-semibold">{v.viewType} view</span>
                    <span className="font-bold text-slate-900 font-mono text-sm">{v.similarityScore}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mandatory Disclaimer */}
      <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-[11px] flex items-center gap-2">
        <Info className="w-4 h-4 text-slate-400 shrink-0" />
        <span>
          <strong>Disclaimer:</strong> Visual similarity is supporting evidence and should be evaluated alongside GI Admin approval and blockchain verification.
        </span>
      </div>
    </div>
  );
};
