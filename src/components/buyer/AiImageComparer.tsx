import React, { useState } from 'react';
import { Button } from '../common/Button';
import { Camera, Upload, Sparkles, AlertTriangle, ShieldCheck, Info, RefreshCw, Cpu, CheckCircle2, Award, Layers } from 'lucide-react';
import { aiService, type AiAnalysisDetails, type AiState, type RankedProductMatch } from '../../services/aiService';
import { useNotification } from '../../context/NotificationContext';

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
  const { showToast } = useNotification();
  const [buyerImage, setBuyerImage] = useState<string | null>(null);
  const [aiState, setAiState] = useState<AiState>('IDLE');
  const [analysisResult, setAnalysisResult] = useState<AiAnalysisDetails | null>(null);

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
        message: 'An error occurred while contacting the AI backend.'
      });
    }
  };

  const bestMatch = analysisResult?.bestVisualMatch;
  const topMatches: RankedProductMatch[] = analysisResult?.topMatches || [];
  const isMatch = bestMatch?.qrProductIsBestMatch ?? true;
  const simScore = bestMatch?.score ?? analysisResult?.similarityScore ?? null;

  return (
    <div className="space-y-6">
      {/* Purpose Banner */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-950 flex items-start gap-3">
        <Sparkles className="w-5 h-5 text-heritage-terracotta shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <p className="font-bold text-sm text-slate-900">AI Visual Verification</p>
          <p className="text-slate-700 leading-relaxed">
            Scan or capture a photo of the physical product in front of you. The AI model extracts feature vectors from your photo and compares them against approved artisan reference images in the AuthentiCraft registry.
          </p>
        </div>
      </div>

      {/* Query Image Capture & Upload Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Physical Product Photo (Query Image) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-heritage-terracotta" />
              Physical Product Photo (Query Image)
            </span>
            {buyerImage && (
              <span className="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-mono font-semibold">
                Photo Captured
              </span>
            )}
          </div>

          <div className="relative rounded-2xl overflow-hidden bg-slate-900 border-2 border-dashed border-slate-300 aspect-square flex items-center justify-center">
            {buyerImage ? (
              <>
                <img
                  src={buyerImage}
                  alt="Captured Physical Product"
                  className="w-full h-full object-cover"
                />

                {aiState === 'ANALYZING' && (
                  <div className="absolute inset-0 bg-red-950/20 backdrop-blur-[1px] flex flex-col items-center justify-center">
                    <div className="w-full h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_15px_#f59e0b] animate-scan-line absolute top-0"></div>
                    <div className="bg-slate-900/90 text-amber-300 text-xs px-4 py-2 rounded-xl font-mono border border-amber-500/40 animate-pulse flex items-center gap-2">
                      <RefreshCw className="w-4 h-4 animate-spin" /> Searching approved reference corpus...
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-amber-100 text-heritage-terracotta flex items-center justify-center mx-auto">
                  <Camera className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-200">Scan the Physical Product</p>
                  <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                    Capture or upload a photo of the physical item you want to verify against registered reference photos.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleImageUpload(e.target.files[0])}
                    />
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-heritage-terracotta text-white text-xs font-semibold hover:bg-heritage-terracotta-dark shadow-sm">
                      <Upload className="w-3.5 h-3.5" /> Upload Product Image
                    </span>
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Registered Product Context */}
        <div className="space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              QR Registered Reference Baseline
            </span>
            <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-mono text-[11px]">Product Name:</span>
                <span className="font-bold text-slate-900">{productName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-mono text-[11px]">Product ID:</span>
                <span className="font-mono text-slate-700 text-[11px]">{productId}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500 font-mono text-[11px]">Reference Photos:</span>
                <span className="font-semibold text-emerald-700">{registeredImages.length} Approved Views</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-slate-800">
              <Layers className="w-4 h-4 text-heritage-terracotta" />
              <span>Multi-View Reference Database</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Your photo is matched against all multi-view reference photos (front, back, side, craftsmanship detail) of approved products in the database.
            </p>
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
            className="w-full sm:w-auto min-w-[280px]"
          >
            Run AI Visual Search
          </Button>
        </div>
      )}

      {/* Unavailable Service State */}
      {aiState === 'SERVICE_NOT_AVAILABLE' && (
        <div className="p-6 rounded-2xl bg-slate-900 text-white border border-slate-700 space-y-3">
          <div className="flex items-center gap-2 text-amber-400 font-bold text-sm font-heritage">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            AI Service Connection Unavailable
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Could not connect to the backend AI analysis service. Please verify that the Express backend is running.
          </p>
        </div>
      )}

      {/* Result Display */}
      {aiState === 'RESULT' && simScore !== null && simScore !== undefined && (
        <div className="space-y-6 pt-4 border-t border-slate-200 animate-slide-up">
          {/* Main Assessment Card */}
          <div
            className={`p-6 rounded-3xl border-2 flex flex-col md:flex-row items-center justify-between gap-6 ${
              isMatch
                ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
                : 'bg-amber-50/90 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex items-center gap-5">
              <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path className="text-slate-200" strokeWidth="3.5" stroke="currentColor" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                  <path
                    className={isMatch ? 'text-emerald-600' : 'text-amber-600'}
                    strokeDasharray={`${simScore}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute flex flex-col items-center">
                  <span className="text-2xl font-bold font-mono">{simScore}%</span>
                  <span className="text-[8px] uppercase font-semibold tracking-wider text-slate-600">Visual Similarity</span>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold font-mono uppercase tracking-wide flex items-center gap-1 ${
                    isMatch ? 'bg-emerald-200 text-emerald-900' : 'bg-amber-200 text-amber-950'
                  }`}>
                    {isMatch ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> : <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />}
                    {bestMatch?.assessment || analysisResult?.assessment || 'Visual Similarity Match'}
                  </span>
                </div>

                <p className="text-sm font-semibold pt-1 text-slate-900">
                  {bestMatch?.message || analysisResult?.message}
                </p>

                {!isMatch && bestMatch && (
                  <p className="text-xs text-amber-900 font-semibold">
                    Strongest Visual Match: <strong className="underline">{bestMatch.productName}</strong> ({bestMatch.score}% visual similarity)
                  </p>
                )}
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
              Scan Another Photo
            </Button>
          </div>

          {/* Ranked Approved Reference Corpus Match Table */}
          {topMatches.length > 0 && (
            <div className="p-5 rounded-3xl bg-slate-50 border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold font-mono uppercase text-slate-800 tracking-wider flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-heritage-terracotta" />
                  Approved Reference Corpus Match Rankings
                </h4>
                <span className="text-[10px] font-mono text-slate-500 font-semibold">
                  {topMatches.length} Products Evaluated
                </span>
              </div>

              <div className="space-y-2.5">
                {topMatches.map((m, idx) => {
                  const isCurrentQrProd = m.productId === productId;
                  return (
                    <div
                      key={m.productId}
                      className={`p-3.5 rounded-2xl border transition-all ${
                        isCurrentQrProd
                          ? 'bg-amber-50/70 border-amber-300'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full bg-slate-900 text-white font-mono text-xs flex items-center justify-center font-bold shrink-0">
                            #{idx + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <h5 className="text-xs font-bold text-slate-900">{m.productName}</h5>
                              {isCurrentQrProd && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[9px] font-mono font-bold">
                                  QR Identified Product
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              Artisan: <span className="font-semibold text-slate-700">{m.artisanName}</span> | {m.giCategory}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-sm font-bold font-mono text-slate-900 block">
                            {m.score}%
                          </span>
                          <span className="text-[9px] uppercase font-mono text-slate-500">Visual Similarity</span>
                        </div>
                      </div>

                      {/* Matched reference views detail */}
                      {m.matchedReferenceViews && m.matchedReferenceViews.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-200/60 flex flex-wrap gap-2 text-[10px] font-mono">
                          <span className="text-slate-400 font-semibold">Matched Views:</span>
                          {m.matchedReferenceViews.map((v) => (
                            <span key={v.viewType} className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                              {v.viewType}: <strong>{v.score}%</strong>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mandatory Disclaimer */}
      <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-slate-600 text-[11px] flex items-center gap-2">
        <Info className="w-4 h-4 text-slate-400 shrink-0" />
        <span>
          <strong>Disclaimer:</strong> Visual similarity is supporting evidence and should be evaluated alongside GI Admin approval and Ethereum Sepolia blockchain verification.
        </span>
      </div>
    </div>
  );
};
