import { storageDB } from '../utils/storage';
import type { Verification, FinalVerificationResult } from '../types';
import { API_BASE_URL, simulateNetworkDelay } from './apiConfig';
import { productService } from './productService';
import { aiService } from './aiService';

export interface SubmitVerificationPayload {
  productId: string;
  buyerUploadedImage: string;
  nfcTagDetected?: boolean;
}

export interface BuyerVerificationResponse {
  success: boolean;
  status: 'authentic' | 'suspicious' | 'not_found' | 'not_verified' | 'not_registered' | 'unavailable';
  message: string;
  product?: {
    id: string;
    productId: string;
    productName: string;
    giCategory: string;
    placeOfOrigin: string;
    creationDate: string;
    description: string;
    artisanName: string;
    images: string[];
    status: string;
  };
  blockchain?: {
    registered: boolean;
    hashMatch: boolean;
    expectedHash?: string;
    onChainHash?: string;
    transactionHash?: string | null;
    contractAddress?: string;
    blockNumber?: number | null;
    registeredAt?: string;
  };
}

export const verificationService = {
  verifyProductById: async (productId: string): Promise<BuyerVerificationResponse> => {
    try {
      const response = await fetch(`${API_BASE_URL}/verification/${encodeURIComponent(productId)}`);
      const data = await response.json();
      return data;
    } catch (err: any) {
      return {
        success: false,
        status: 'unavailable',
        message: 'We could not connect to the blockchain verification service. Please try again later.'
      };
    }
  },
  getVerificationHistory: async (): Promise<Verification[]> => {
    await simulateNetworkDelay(300);
    return storageDB.getVerifications();
  },

  getVerificationById: async (verificationId: string): Promise<Verification | null> => {
    await simulateNetworkDelay(200);
    const verifications = storageDB.getVerifications();
    return verifications.find((v) => v.verificationId === verificationId) || null;
  },

  verifyProduct: async (payload: SubmitVerificationPayload): Promise<Verification> => {
    const product = await productService.getProductById(payload.productId);

    // Run AI analysis against registered product images
    const refImages = product?.productImages && product.productImages.length > 0 
      ? product.productImages 
      : ['https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=800'];

    // Pass all 3 required arguments (productId, registeredImages, buyerImage)
    const aiResult = await aiService.analyzeProductSimilarity(
      payload.productId,
      refImages,
      payload.buyerUploadedImage
    );

    const isQrValid = !!product;
    const isBlockchainVerified = !!product && product.verificationStatus === 'Approved';
    const score = (aiResult && typeof aiResult.similarityScore === 'number') ? aiResult.similarityScore : 0;

    let finalResult: FinalVerificationResult;
    if (!isQrValid) {
      finalResult = 'Unverified Product';
    } else if (aiResult.serviceConnected && score >= 75 && isBlockchainVerified) {
      finalResult = 'Likely Authentic';
    } else if (aiResult.serviceConnected && score < 75) {
      finalResult = 'Possible Mismatch';
    } else {
      finalResult = 'Unverified Product';
    }

    const newVerification: Verification = {
      verificationId: `VER-${Math.floor(1000 + Math.random() * 9000)}`,
      productId: payload.productId,
      productName: product?.productName || 'Unknown Handicraft Product',
      date: new Date().toISOString(),
      qrVerificationStatus: isQrValid ? 'Valid' : 'Invalid',
      blockchainVerificationStatus: isBlockchainVerified ? 'Verified' : 'Not Verified',
      aiSimilarityScore: score,
      finalResult,
      buyerUploadedImage: payload.buyerUploadedImage,
      nfcTagDetected: payload.nfcTagDetected ?? true
    };

    const verifications = storageDB.getVerifications();
    verifications.unshift(newVerification);
    storageDB.saveVerifications(verifications);

    return newVerification;
  }
};
