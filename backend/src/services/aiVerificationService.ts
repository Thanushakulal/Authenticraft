import path from 'path';
import fs from 'fs';
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@xenova/transformers';
import { Product, IProduct } from '../models/Product.js';
import { UPLOAD_ROOT_DIR } from '../config/uploads.js';

export interface ViewComparison {
  viewType: string;
  similarityScore: number;
}

export interface MatchedView {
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
  matchedReferenceViews: MatchedView[];
}

export interface CorpusSearchQueryResult {
  success: boolean;
  serviceConnected: boolean;
  qrProduct: {
    productId: string;
    productName: string;
    artisanName: string;
    giCategory: string;
    placeOfOrigin: string;
    visualScore: number;
  };
  bestVisualMatch: {
    productId: string;
    productName: string;
    artisanName: string;
    giCategory: string;
    score: number;
    qrProductIsBestMatch: boolean;
    assessment: string;
    message: string;
  };
  topMatches: RankedProductMatch[];
  disclaimer: string;
}

class AiVerificationService {
  private processor: any = null;
  private model: any = null;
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

  public isAvailable(): boolean {
    return !!(this.processor && this.model);
  }

  /**
   * Convert query image buffer into normalized 512-dimensional CLIP feature vector.
   * Note: The buyer's query image is processed strictly in-memory and NEVER saved to DB.
   */
  public async generateEmbeddingFromBuffer(imageBuffer: Buffer): Promise<number[]> {
    await this.init();

    if (!Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
      throw new Error('Invalid image buffer provided');
    }

    const pureAb = new ArrayBuffer(imageBuffer.length);
    new Uint8Array(pureAb).set(imageBuffer);
    const blob = new Blob([pureAb]);
    const rawImage = await RawImage.fromBlob(blob);
    const imageInputs = await this.processor(rawImage);
    const { image_embeds } = await this.model(imageInputs);

    const rawVector: Float32Array = image_embeds.data;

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
    const clampedScore = Math.max(0, Math.min(100, cosSim * 100));
    return Math.round(clampedScore * 10) / 10;
  }

  /**
   * Compare physical buyer query image against the APPROVED reference image corpus in MongoDB.
   * Only products with status === "approved" participate in matching.
   * Cached embeddings on Product.images[].embedding are reused to avoid redundant CLIP generation.
   */
  public async searchApprovedCorpus(
    targetProductId: string,
    queryImageBuffer: Buffer
  ): Promise<CorpusSearchQueryResult> {
    await this.init();

    // 1. Generate query embedding for buyer's captured physical product (In-memory, NOT saved to DB)
    const queryEmbedding = await this.generateEmbeddingFromBuffer(queryImageBuffer);

    // 2. Fetch ALL approved products with reference images from MongoDB
    const approvedProducts = await Product.find({ status: 'approved' }).populate('artisanId', 'fullName preferredLanguage');

    const matchedProducts: RankedProductMatch[] = [];

    for (const prod of approvedProducts) {
      if (!prod.images || prod.images.length === 0) continue;

      const viewScores: MatchedView[] = [];
      let isDbUpdated = false;

      for (const refImg of prod.images) {
        let refEmbedding = refImg.embedding;

        // If precomputed reference embedding is missing, generate & cache on Product.images[].embedding
        if (!refEmbedding || refEmbedding.length !== 512) {
          const relativePath = refImg.url.startsWith('/') ? refImg.url.slice(1) : refImg.url;
          let filePath = path.join(process.cwd(), relativePath);

          // If path starts with uploads/, check configured UPLOAD_ROOT_DIR first
          if (relativePath.startsWith('uploads/') || relativePath.startsWith('uploads\\')) {
            const strippedPath = relativePath.replace(/^uploads[\\/]/, '');
            const configuredPath = path.join(UPLOAD_ROOT_DIR, strippedPath);
            if (fs.existsSync(configuredPath)) {
              filePath = configuredPath;
            }
          }

          if (fs.existsSync(filePath)) {
            try {
              const refBuffer = fs.readFileSync(filePath);
              refEmbedding = await this.generateEmbeddingFromBuffer(refBuffer);
              refImg.embedding = refEmbedding;
              isDbUpdated = true;
            } catch (err) {
              console.warn(`⚠️ [AiVerificationService] Could not generate embedding for reference ${refImg.url}:`, err);
            }
          }
        }

        if (refEmbedding && refEmbedding.length === 512) {
          const sim = this.calculateCosineSimilarity(queryEmbedding, refEmbedding);
          viewScores.push({
            viewType: refImg.viewType,
            score: sim
          });
        }
      }

      // Save precomputed reference embeddings to MongoDB if newly cached
      if (isDbUpdated) {
        try {
          await prod.save();
        } catch (saveErr) {
          console.warn(`⚠️ Could not save cached embeddings for product ${prod._id}:`, saveErr);
        }
      }

      if (viewScores.length > 0) {
        // Product visual score is the maximum similarity across all registered views for this product
        const maxScore = Math.max(...viewScores.map(v => v.score));
        const artisanObj = prod.artisanId as any;

        matchedProducts.push({
          productId: prod._id.toString(),
          productName: prod.productName,
          artisanName: artisanObj?.fullName || 'Master Artisan',
          giCategory: prod.giCategory,
          placeOfOrigin: prod.placeOfOrigin,
          score: maxScore,
          matchedReferenceViews: viewScores.sort((a, b) => b.score - a.score)
        });
      }
    }

    // Sort all matched approved products descending by visual score
    matchedProducts.sort((a, b) => b.score - a.score);

    // Identify target product identified by QR
    const qrProductMatch = matchedProducts.find(p => p.productId === targetProductId) || {
      productId: targetProductId,
      productName: 'QR Product',
      artisanName: 'Master Artisan',
      giCategory: 'Authentic GI Handicraft',
      placeOfOrigin: 'Karnataka',
      score: 0,
      matchedReferenceViews: []
    };

    // Identify top visual match across approved reference corpus
    const bestMatch = matchedProducts.length > 0 ? matchedProducts[0] : qrProductMatch;

    const qrProductIsBestMatch = (bestMatch.productId === targetProductId) ||
      (Math.abs(bestMatch.score - qrProductMatch.score) < 0.5 && qrProductMatch.score > 0);

    let assessment: string;
    let message: string;

    if (qrProductIsBestMatch) {
      assessment = 'QR Identity and Visual Match Agree';
      message = `Physical product visually matches the registered reference images for "${qrProductMatch.productName}" (${qrProductMatch.score}% similarity).`;
    } else {
      assessment = 'Possible Product Mismatch';
      message = `QR identifies "${qrProductMatch.productName}", but physical product shows stronger visual similarity to "${bestMatch.productName}" (${bestMatch.score}% vs ${qrProductMatch.score}%).`;
    }

    return {
      success: true,
      serviceConnected: true,
      qrProduct: {
        productId: qrProductMatch.productId,
        productName: qrProductMatch.productName,
        artisanName: qrProductMatch.artisanName,
        giCategory: qrProductMatch.giCategory,
        placeOfOrigin: qrProductMatch.placeOfOrigin,
        visualScore: qrProductMatch.score
      },
      bestVisualMatch: {
        productId: bestMatch.productId,
        productName: bestMatch.productName,
        artisanName: bestMatch.artisanName,
        giCategory: bestMatch.giCategory,
        score: bestMatch.score,
        qrProductIsBestMatch,
        assessment,
        message
      },
      topMatches: matchedProducts.slice(0, 5),
      disclaimer: 'Visual similarity is supporting evidence and should be evaluated alongside GI Admin approval and blockchain verification.'
    };
  }
}

export const aiVerificationService = new AiVerificationService();
