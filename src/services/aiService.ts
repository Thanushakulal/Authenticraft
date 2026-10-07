import type { FinalVerificationResult } from '../types';
import { API_BASE_URL, simulateNetworkDelay } from './apiConfig';
import { storageDB } from '../utils/storage';

export type AiState = 'IDLE' | 'IMAGE_SELECTED' | 'ANALYZING' | 'RESULT' | 'ERROR' | 'SERVICE_NOT_AVAILABLE';

export interface ViewComparisonDetail {
  viewType: string;
  similarityScore: number;
}

export interface MatchedReferenceView {
  viewType: string;
  score: number;
}

export interface RankedProductMatch {
  productId: string;
  productName: string;
  artisanName: string;
  giCategory: string;
  placeOfOrigin: string;
  score: number;
  matchedReferenceViews: MatchedReferenceView[];
}

export interface QrProductInfo {
  productId: string;
  productName: string;
  artisanName: string;
  giCategory: string;
  placeOfOrigin: string;
  visualScore: number;
}

export interface BestVisualMatchInfo {
  productId: string;
  productName: string;
  artisanName: string;
  giCategory: string;
  score: number;
  qrProductIsBestMatch: boolean;
  assessment: string;
  message: string;
}

export interface AiAnalysisDetails {
  serviceConnected: boolean;
  state: AiState;
  similarityScore?: number | null;
  averageScore?: number | null;
  bestMatchView?: string | null;
  assessment?: string | null;
  message: string;
  disclaimer?: string;
  qrProduct?: QrProductInfo | null;
  bestVisualMatch?: BestVisualMatchInfo | null;
  topMatches?: RankedProductMatch[];
  viewComparisons?: ViewComparisonDetail[];
  finalResult?: FinalVerificationResult | null;
}

export const aiService = {
  analyzeProductSimilarity: async (
    productId: string,
    _registeredImages: string[],
    buyerImage: string | File
  ): Promise<AiAnalysisDetails> => {
    if (storageDB.isDemoMode()) {
      await simulateNetworkDelay(1200);
      const isMismatchTest = typeof buyerImage === 'string' && (buyerImage.includes('mismatch') || buyerImage.includes('fake'));
      const score = isMismatchTest ? 45.2 : 91.8;
      const isMatch = score >= 75;

      return {
        serviceConnected: true,
        state: 'RESULT',
        similarityScore: score,
        assessment: isMatch ? 'QR Identity and Visual Match Agree' : 'Possible Product Mismatch',
        finalResult: isMatch ? 'Likely Authentic' : 'Possible Mismatch',
        message: isMatch
          ? 'Physical product visually matches the registered reference images.'
          : 'QR identifies Product A, but physical product shows stronger visual similarity to Product B.',
        qrProduct: {
          productId,
          productName: 'Channapatna Royal Lacware Rocking Horse',
          artisanName: 'GI Authority Chief Inspector',
          giCategory: 'Wooden Toys & Craft',
          placeOfOrigin: 'Channapatna, Karnataka',
          visualScore: score
        },
        bestVisualMatch: {
          productId: isMatch ? productId : 'alt-prod-99',
          productName: isMatch ? 'Channapatna Royal Lacware Rocking Horse' : 'Channapatna Decorative Wooden Toy',
          artisanName: 'Master Artisan',
          giCategory: 'Wooden Toys & Craft',
          score: isMatch ? score : score + 10,
          qrProductIsBestMatch: isMatch,
          assessment: isMatch ? 'QR Identity and Visual Match Agree' : 'Possible Product Mismatch',
          message: isMatch
            ? 'Physical product visually matches the registered reference images.'
            : 'QR identifies one product, but physical product shows stronger visual similarity to another registered product.'
        },
        topMatches: [
          {
            productId,
            productName: 'Channapatna Royal Lacware Rocking Horse',
            artisanName: 'GI Authority Chief Inspector',
            giCategory: 'Wooden Toys & Craft',
            placeOfOrigin: 'Channapatna, Karnataka',
            score: score,
            matchedReferenceViews: [
              { viewType: 'front', score: score },
              { viewType: 'side', score: score - 3 }
            ]
          }
        ]
      };
    }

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

        return {
          serviceConnected: true,
          state: 'RESULT',
          similarityScore: score,
          assessment: data.assessment || data.bestVisualMatch?.assessment || 'Visual Search Completed',
          qrProduct: data.qrProduct || null,
          bestVisualMatch: data.bestVisualMatch || null,
          topMatches: Array.isArray(data.topMatches) ? data.topMatches : [],
          message: data.message || data.bestVisualMatch?.message || 'AI visual search across approved product corpus completed.',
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
      // Endpoint error / connection failure
    }

    return {
      serviceConnected: false,
      state: 'SERVICE_NOT_AVAILABLE',
      similarityScore: null,
      message: 'AI verification service is not available. Please ensure backend is running.'
    };
  }
};
