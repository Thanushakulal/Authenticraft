import type { FinalVerificationResult } from '../types';
import { API_BASE_URL, simulateNetworkDelay } from './apiConfig';
import { storageDB } from '../utils/storage';

export type AiState = 'IDLE' | 'IMAGE_SELECTED' | 'ANALYZING' | 'RESULT' | 'ERROR' | 'SERVICE_NOT_AVAILABLE';

export interface ViewComparisonDetail {
  viewType: string;
  similarityScore: number;
}

export interface AiAnalysisDetails {
  serviceConnected: boolean;
  state: AiState;
  similarityScore?: number | null;
  averageScore?: number | null;
  bestMatchView?: string | null;
  assessment?: 'Strong Visual Match' | 'Moderate Visual Match' | 'Inconclusive' | 'Possible Mismatch' | string | null;
  viewComparisons?: ViewComparisonDetail[];
  finalResult?: FinalVerificationResult | null;
  message: string;
  reasons?: string[];
  disclaimer?: string;
}

export const aiService = {
  analyzeProductSimilarity: async (
    productId: string,
    _registeredImages: string[],
    buyerImage: string | File
  ): Promise<AiAnalysisDetails> => {
    // Check if DEMO MODE is explicitly active for presentation testing
    if (storageDB.isDemoMode()) {
      await simulateNetworkDelay(1200);
      const isMismatchTest = typeof buyerImage === 'string' && (buyerImage.includes('mismatch') || buyerImage.includes('fake'));
      const score = isMismatchTest ? 45.2 : 91.8;
      return {
        serviceConnected: true,
        state: 'RESULT',
        similarityScore: score,
        averageScore: score - 5,
        bestMatchView: 'front',
        assessment: score >= 75 ? 'Strong Visual Match' : 'Possible Mismatch',
        finalResult: score >= 75 ? 'Likely Authentic' : 'Possible Mismatch',
        message: 'Demo Mode: Visual feature match processed.',
        reasons: score >= 75
          ? ['Structural correlation matches master artisan reference baseline.']
          : ['Texture density deviates from registered reference photo.']
      };
    }

    // Production Flow: Send request to Backend AI service endpoint
    try {
      let response: Response;

      if (buyerImage instanceof File) {
        const formData = new FormData();
        formData.append('productId', productId);
        formData.append('buyerImage', buyerImage);

        response = await fetch(`${API_BASE_URL}/verification/analyze`, {
          method: 'POST',
          body: formData
        });
      } else {
        response = await fetch(`${API_BASE_URL}/verification/analyze`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productId,
            buyerImage
          })
        });
      }

      const data = await response.json();

      if (response.ok && data.success) {
        const score = typeof data.similarityScore === 'number' ? data.similarityScore : null;
        let finalRes: FinalVerificationResult = 'Unverified Product';
        if (score !== null) {
          finalRes = score >= 75 ? 'Likely Authentic' : score >= 50 ? 'Possible Mismatch' : 'Possible Mismatch';
        }

        return {
          serviceConnected: true,
          state: 'RESULT',
          similarityScore: score,
          averageScore: data.averageScore || null,
          bestMatchView: data.bestMatchView || null,
          assessment: data.assessment || null,
          viewComparisons: data.viewComparisons || [],
          finalResult: finalRes,
          message: data.message || 'AI visual feature comparison completed.',
          disclaimer: data.disclaimer || 'Visual similarity is supporting evidence and should be evaluated alongside GI Admin approval and blockchain verification.'
        };
      } else {
        return {
          serviceConnected: true,
          state: 'ERROR',
          similarityScore: null,
          message: data.message || 'Failed to complete AI visual analysis.'
        };
      }
    } catch {
      // Backend not running / endpoint error
    }

    return {
      serviceConnected: false,
      state: 'SERVICE_NOT_AVAILABLE',
      similarityScore: null,
      message: 'AI verification service is not available. Please ensure backend is running.'
    };
  }
};
