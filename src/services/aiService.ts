import type { FinalVerificationResult } from '../types';
import { API_BASE_URL, simulateNetworkDelay } from './apiConfig';
import { storageDB } from '../utils/storage';

export type AiState = 'IDLE' | 'IMAGE_SELECTED' | 'ANALYZING' | 'RESULT' | 'ERROR' | 'SERVICE_NOT_AVAILABLE';

export interface AiAnalysisDetails {
  serviceConnected: boolean;
  state: AiState;
  similarityScore?: number | null;
  structuralGeometryMatch?: number | null;
  colorPaletteHistogram?: number | null;
  craftsmanshipTextureScore?: number | null;
  giMotifAlignment?: number | null;
  finalResult?: FinalVerificationResult | null;
  message: string;
  reasons?: string[];
}

export const aiService = {
  analyzeProductSimilarity: async (
    productId: string,
    registeredImages: string[],
    buyerImage: string
  ): Promise<AiAnalysisDetails> => {
    // Check if DEMO MODE is explicitly active for presentation testing
    if (storageDB.isDemoMode()) {
      await simulateNetworkDelay(1200);
      const isMismatchTest = buyerImage.includes('mismatch') || buyerImage.includes('fake');
      const score = isMismatchTest ? 45 : 94;
      return {
        serviceConnected: true,
        state: 'RESULT',
        similarityScore: score,
        structuralGeometryMatch: score - 2,
        colorPaletteHistogram: score + 1,
        craftsmanshipTextureScore: score - 3,
        giMotifAlignment: score,
        finalResult: score >= 75 ? 'Likely Authentic' : 'Possible Mismatch',
        message: 'Demo Mode: Visual feature match processed.',
        reasons: score >= 75 
          ? ['Structural correlation matches master artisan reference baseline.']
          : ['Texture density deviates from registered reference photo.']
      };
    }

    // Production Flow: Send POST request to Backend AI service endpoint
    try {
      const response = await fetch(`${API_BASE_URL}/verification/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId,
          registeredImages,
          buyerImage
        })
      });

      if (response.ok) {
        const data = await response.json();
        return {
          serviceConnected: true,
          state: 'RESULT',
          similarityScore: data.similarityScore,
          structuralGeometryMatch: data.structuralGeometryMatch,
          colorPaletteHistogram: data.colorPaletteHistogram,
          craftsmanshipTextureScore: data.craftsmanshipTextureScore,
          giMotifAlignment: data.giMotifAlignment,
          finalResult: data.similarityScore >= 75 ? 'Likely Authentic' : 'Possible Mismatch',
          message: data.message || 'AI visual feature comparison completed.',
          reasons: data.reasons || []
        };
      }
    } catch {
      // Backend not running / endpoint not connected
    }

    // Honest State: AI Service is not connected yet
    return {
      serviceConnected: false,
      state: 'SERVICE_NOT_AVAILABLE',
      similarityScore: null,
      message: 'AI verification service is not connected yet. Waiting for backend AI integration (POST /api/verification/analyze).'
    };
  }
};
