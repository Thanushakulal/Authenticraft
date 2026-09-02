import { API_BASE_URL, simulateNetworkDelay } from './apiConfig';
import { storageDB } from '../utils/storage';

export interface TranslationResult {
  serviceConnected: boolean;
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: string;
  message?: string;
}

export const translationService = {
  translateText: async (
    text: string,
    sourceLanguage: string,
    targetLanguage: string
  ): Promise<TranslationResult> => {
    if (!text || !text.trim()) {
      return {
        serviceConnected: true,
        translatedText: text,
        sourceLanguage,
        targetLanguage
      };
    }

    // If source and target are the same, return as is
    if (sourceLanguage.toLowerCase() === targetLanguage.toLowerCase()) {
      return {
        serviceConnected: true,
        translatedText: text,
        sourceLanguage,
        targetLanguage
      };
    }

    // Demo Mode handling for presentation preview
    if (storageDB.isDemoMode()) {
      await simulateNetworkDelay(500);
      return {
        serviceConnected: true,
        translatedText: `[Demo AI Translation to ${targetLanguage}]: ${text}`,
        sourceLanguage,
        targetLanguage
      };
    }

    // Production Flow: Send POST to backend AI translation service
    try {
      const response = await fetch(`${API_BASE_URL}/translation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          sourceLanguage,
          targetLanguage
        })
      });

      if (response.ok) {
        const data = await response.json();
        return {
          serviceConnected: true,
          translatedText: data.translatedText || text,
          sourceLanguage,
          targetLanguage
        };
      }
    } catch {
      // Backend service not connected yet
    }

    // Honest State: Return original text with warning
    return {
      serviceConnected: false,
      translatedText: text,
      sourceLanguage,
      targetLanguage,
      message: 'AI translation service is not connected yet (POST /api/translation required).'
    };
  }
};
