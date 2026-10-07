import path from 'path';
import fs from 'fs';
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@xenova/transformers';
import { IProduct } from '../models/Product.js';

export interface ViewComparison {
  viewType: string;
  similarityScore: number;
}

export interface AiComparisonResult {
  success: boolean;
  serviceConnected: boolean;
  overallSimilarityScore: number;
  averageScore: number;
  bestMatchView: string;
  viewComparisons: ViewComparison[];
  assessment: 'Strong Visual Match' | 'Moderate Visual Match' | 'Inconclusive' | 'Possible Mismatch';
  message: string;
  disclaimer: string;
}

class AiVerificationService {
  private processor: any = null;
  private model: any = null;
  private isInitializing: boolean = false;
  private initPromise: Promise<void> | null = null;

  private async init(): Promise<void> {
    if (this.processor && this.model) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      try {
        console.log('🤖 [AiVerificationService] Initializing CLIP Vision Model (Xenova/clip-vit-base-patch32)...');
        this.processor = await AutoProcessor.from_pretrained('Xenova/clip-vit-base-patch32');
        this.model = await CLIPVisionModelWithProjection.from_pretrained('Xenova/clip-vit-base-patch32');
        console.log('✅ [AiVerificationService] CLIP Vision Model loaded successfully!');
      } catch (err: any) {
        console.error('❌ [AiVerificationService] Failed to load CLIP model:', err?.message || err);
        this.processor = null;
        this.model = null;
        throw err;
      } finally {
        this.initPromise = null;
      }
    })();

    return this.initPromise;
  }

  /**
   * Check whether AI model runtime is ready or available.
   */
  public isAvailable(): boolean {
    return !!(this.processor && this.model);
  }

  /**
   * Convert image buffer/file into normalized 512-dimensional CLIP feature embedding.
   */
  public async generateEmbeddingFromBuffer(imageBuffer: Buffer): Promise<number[]> {
    await this.init();

    if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
      throw new Error('Invalid image buffer provided');
    }

    // Use RawImage.fromBlob for pure JS image parsing (supports JPG, PNG, WEBP)
    const pureAb = new ArrayBuffer(imageBuffer.length);
    new Uint8Array(pureAb).set(imageBuffer);
    const blob = new Blob([pureAb]);
    const rawImage = await RawImage.fromBlob(blob);
    const imageInputs = await this.processor(rawImage);
    const { image_embeds } = await this.model(imageInputs);

    const rawVector: Float32Array = image_embeds.data;

    // L2 Normalize Vector
    let normSq = 0;
    for (let i = 0; i < rawVector.length; i++) {
      normSq += rawVector[i] * rawVector[i];
    }
    const norm = Math.sqrt(normSq) || 1e-12;

    const normalizedEmbedding: number[] = new Array(rawVector.length);
    for (let i = 0; i < rawVector.length; i++) {
      normalizedEmbedding[i] = rawVector[i] / norm;
    }

    return normalizedEmbedding;
  }

  /**
   * Calculate Cosine Similarity percentage between two 512-float embeddings.
   */
  public calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
    if (!vecA || !vecB || vecA.length !== vecB.length) return 0;

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }

    const denominator = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominator === 0) return 0;

    const cosSim = dotProduct / denominator;
    // Map cosine similarity to 0-100 percentage
    const clampedScore = Math.max(0, Math.min(100, cosSim * 100));
    return Math.round(clampedScore * 10) / 10;
  }

  /**
   * Compare a buyer uploaded product image against ALL registered reference images of an approved product.
   */
  public async compareBuyerImageAgainstProduct(
    product: IProduct,
    buyerImageBuffer: Buffer
  ): Promise<AiComparisonResult> {
    await this.init();

    // Step 1: Generate embedding for buyer image
    const buyerEmbedding = await this.generateEmbeddingFromBuffer(buyerImageBuffer);

    // Step 2: Compare against ALL approved reference images
    const viewComparisons: ViewComparison[] = [];
    let isDbUpdated = false;

    for (const refImg of product.images) {
      let refEmbedding = refImg.embedding;

      // If pre-computed embedding is missing, generate on-the-fly from file
      if (!refEmbedding || refEmbedding.length !== 512) {
        const relativePath = refImg.url.startsWith('/') ? refImg.url.slice(1) : refImg.url;
        const filePath = path.join(process.cwd(), relativePath);

        if (fs.existsSync(filePath)) {
          try {
            const refBuffer = fs.readFileSync(filePath);
            refEmbedding = await this.generateEmbeddingFromBuffer(refBuffer);
            refImg.embedding = refEmbedding;
            isDbUpdated = true;
          } catch (err) {
            console.warn(`⚠️ Could not generate embedding for reference image ${refImg.url}:`, err);
          }
        }
      }

      if (refEmbedding && refEmbedding.length === 512) {
        const score = this.calculateCosineSimilarity(buyerEmbedding, refEmbedding);
        viewComparisons.push({
          viewType: refImg.viewType,
          similarityScore: score
        });
      }
    }

    // Save precomputed reference embeddings to DB if newly generated
    if (isDbUpdated) {
      try {
        await product.save();
      } catch (saveErr) {
        console.warn('⚠️ Non-critical: Could not save reference embeddings to product model:', saveErr);
      }
    }

    if (viewComparisons.length === 0) {
      return {
        success: false,
        serviceConnected: true,
        overallSimilarityScore: 0,
        averageScore: 0,
        bestMatchView: 'none',
        viewComparisons: [],
        assessment: 'Inconclusive',
        message: 'Could not process registered reference images for this product.',
        disclaimer: 'Visual similarity is supporting evidence and should be evaluated alongside GI Admin approval and blockchain registration.'
      };
    }

    // Step 3: Find maximum similarity across all registered views
    let maxScore = -1;
    let bestView = viewComparisons[0].viewType;
    let totalScore = 0;

    for (const comp of viewComparisons) {
      totalScore += comp.similarityScore;
      if (comp.similarityScore > maxScore) {
        maxScore = comp.similarityScore;
        bestView = comp.viewType;
      }
    }

    const averageScore = Math.round((totalScore / viewComparisons.length) * 10) / 10;

    // Cautious visual match assessment categories based on empirical CLIP similarity score bands
    let assessment: 'Strong Visual Match' | 'Moderate Visual Match' | 'Inconclusive' | 'Possible Mismatch';
    let messageStr = '';

    if (maxScore >= 80) {
      assessment = 'Strong Visual Match';
      messageStr = `Strong visual similarity detected (${maxScore}%) matching registered ${bestView} view.`;
    } else if (maxScore >= 65) {
      assessment = 'Moderate Visual Match';
      messageStr = `Moderate visual similarity detected (${maxScore}%) matching registered ${bestView} view.`;
    } else if (maxScore >= 50) {
      assessment = 'Inconclusive';
      messageStr = `Inconclusive visual similarity (${maxScore}%). Lighting, camera angle, or craft variation may affect visual match.`;
    } else {
      assessment = 'Possible Mismatch';
      messageStr = `Low visual similarity (${maxScore}%). Physical item visually deviates from registered artisan reference images.`;
    }

    return {
      success: true,
      serviceConnected: true,
      overallSimilarityScore: maxScore,
      averageScore,
      bestMatchView: bestView,
      viewComparisons,
      assessment,
      message: messageStr,
      disclaimer: 'Visual similarity is supporting evidence and should be evaluated alongside GI Admin approval and blockchain verification.'
    };
  }
}

export const aiVerificationService = new AiVerificationService();
