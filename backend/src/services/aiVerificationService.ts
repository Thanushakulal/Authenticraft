import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import sharp from 'sharp';
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage } from '@xenova/transformers';
import {
  Product,
  IProduct,
  IProductVerificationReport,
  IDuplicateCandidate,
  VerificationReportStatus
} from '../models/Product.js';
import { UPLOAD_ROOT_DIR } from '../config/uploads.js';
import { Artisan } from '../models/Artisan.js';
import { blockchainService } from './blockchainService.js';
import { giEvidenceEngine } from './giEvidenceEngine.js';
import { productApprovalService } from './productApprovalService.js';

/**
 * Configurable similarity threshold percentages.
 * Treated as evidence indicators for GI Admin review, not absolute proof of authenticity or fraud.
 */
export const SIMILARITY_THRESHOLDS = {
  CLEAR_MAX: 70.0,          // < 70%: Low visual overlap, clear for standard GI review
  FLAGGED_MIN: 70.0,        // >= 70%: Possible visual duplicate, requires admin inspection & justification
  CONFIRMED_DUPLICATE: 92.0 // >= 92%: High visual motif overlap; requires exceptional review
};

/**
 * Perceptual Hash (dHash) Hamming distance threshold.
 * A 64-bit difference hash compares adjacent pixel gradients across an 8x8 grid.
 * Distance <= 5 indicates near-identical photograph reuse (accounting for JPEG compression, re-encoding, or minor resizing).
 * Distance > 5 indicates distinct photographs even if subjects share traditional craft motifs.
 */
export const PHASH_NEAR_EXACT_DISTANCE = 5;

/**
 * Compute SHA-256 cryptographic digest of raw image bytes.
 * Conclusively identifies byte-for-byte identical photo reuse.
 */
export const calculateImageSha256 = (buffer: Buffer): string => {
  return crypto.createHash('sha256').update(buffer).digest('hex');
};

/**
 * Compute 64-bit perceptual difference hash (dHash) via sharp.
 * Returns a 16-character hexadecimal string representing the gradient directions.
 */
export const calculateImageDHash = async (buffer: Buffer): Promise<string> => {
  const { data } = await sharp(buffer)
    .resize(9, 8, { fit: 'fill' })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let hex = '';
  for (let row = 0; row < 8; row++) {
    let rowByte = 0;
    for (let col = 0; col < 8; col++) {
      const left = data[row * 9 + col];
      const right = data[row * 9 + col + 1];
      if (left < right) {
        rowByte |= (1 << (7 - col));
      }
    }
    hex += rowByte.toString(16).padStart(2, '0');
  }
  return hex;
};

/**
 * Calculate Hamming distance (number of differing bits) between two 16-hex dHash strings.
 */
export const calculateHammingDistance = (hexA: string, hexB: string): number => {
  if (!hexA || !hexB || hexA.length !== hexB.length) return 64;
  let distance = 0;
  for (let i = 0; i < hexA.length; i += 2) {
    const byteA = parseInt(hexA.substr(i, 2), 16);
    const byteB = parseInt(hexB.substr(i, 2), 16);
    let xor = byteA ^ byteB;
    while (xor > 0) {
      distance += xor & 1;
      xor >>= 1;
    }
  }
  return distance;
};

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

  /**
   * Resolve an image URL or relative path to a local filesystem path.
   * Checks configured UPLOAD_ROOT_DIR and project root.
   */
  public resolveLocalImagePath(imageUrl: string): string | null {
    if (!imageUrl) return null;
    const relativePath = imageUrl.startsWith('/') ? imageUrl.slice(1) : imageUrl;
    let filePath = path.join(process.cwd(), relativePath);

    if (relativePath.startsWith('uploads/') || relativePath.startsWith('uploads\\')) {
      const strippedPath = relativePath.replace(/^uploads[\\/]/, '');
      const configuredPath = path.join(UPLOAD_ROOT_DIR, strippedPath);
      if (fs.existsSync(configuredPath)) {
        return configuredPath;
      }
    }

    if (fs.existsSync(filePath)) {
      return filePath;
    }
    return null;
  }

  /**
   * Precompute and persist 512-dim CLIP embeddings and image hashes on product image subdocuments.
   */
  public async ensureProductEmbeddings(product: IProduct): Promise<number> {
    if (!product.images || product.images.length === 0) return 0;
    let count = 0;
    let isDirty = false;

    for (const img of product.images) {
      const hasEmbedding = img.embedding && img.embedding.length === 512;
      const localPath = this.resolveLocalImagePath(img.url);

      if (localPath && fs.existsSync(localPath)) {
        try {
          const buf = fs.readFileSync(localPath);
          if (!hasEmbedding) {
            img.embedding = await this.generateEmbeddingFromBuffer(buf);
            isDirty = true;
          }
          if (!img.sha256) {
            img.sha256 = calculateImageSha256(buf);
            isDirty = true;
          }
          if (!img.pHash) {
            try {
              img.pHash = await calculateImageDHash(buf);
              isDirty = true;
            } catch (pHashErr) {
              console.warn(`⚠️ [AiVerificationService] pHash calculation warning for ${img.url}:`, pHashErr);
            }
          }
          count++;
        } catch (err: any) {
          console.warn(`⚠️ [AiVerificationService] Image processing error for ${img.url}:`, err?.message || err);
        }
      } else if (hasEmbedding) {
        count++;
      }
    }

    if (isDirty) {
      try {
        await product.save();
      } catch (saveErr) {
        console.warn(`⚠️ [AiVerificationService] Could not save product image hashes:`, saveErr);
      }
    }

    return count;
  }

  /**
   * Automated AI-assisted duplicate verification engine.
   * Compares a newly submitted or inspected product against ALL eligible catalog products
   * (approved, pending, correction_requested, rejected), excluding the product itself.
   * Detects visual similarity and cryptographic/blockchain collisions.
   */
  public async verifyProductForDuplicates(productId: string): Promise<IProductVerificationReport> {
    const analysisStartTime = new Date();

    try {
      await this.init();

      const product = await Product.findById(productId);
      if (!product) {
        throw new Error(`Product not found: ${productId}`);
      }

      // Fetch artisan profile for authorization & identity evidence evaluation
      let artisanDoc: any = null;
      if (product.artisanId) {
        try {
          const artisanLookupId = (product.artisanId as any)?._id || product.artisanId;
          artisanDoc = await Artisan.findById(artisanLookupId);
          if (!artisanDoc && typeof product.artisanId === 'object' && (product.artisanId as any).fullName) {
            artisanDoc = product.artisanId;
          }
        } catch {
          // Non-fatal if artisan document cannot be retrieved
          if (typeof product.artisanId === 'object' && (product.artisanId as any).fullName) {
            artisanDoc = product.artisanId;
          }
        }
      }

      // Step 1: Check for deterministic blockchain hash collisions
      let isAlreadyRegisteredOnChain = false;
      let hashCollisionProduct: (IProduct & { artisanId: any }) | null = null;
      let targetHash = '';

      try {
        const artisanIdStr = (product.artisanId as any)?._id
          ? (product.artisanId as any)._id.toString()
          : product.artisanId.toString();

        targetHash = blockchainService.generateProductHash({
          productId: product._id.toString(),
          artisanId: artisanIdStr,
          giCategory: product.giCategory,
          creationDate: product.creationDate.toISOString().split('T')[0],
          placeOfOrigin: product.placeOfOrigin
        });

        // Check if product ID is already registered on-chain
        if (blockchainService.isConfigured()) {
          try {
            isAlreadyRegisteredOnChain = await blockchainService.isProductRegistered(product._id.toString());
          } catch {
            // Read-only inspection failure non-blocking
          }
        }

        // Check if another product in DB already has this exact hash
        hashCollisionProduct = (await Product.findOne({
          _id: { $ne: product._id },
          blockchainProductHash: targetHash
        }).populate('artisanId', 'fullName')) as any;
      } catch (hashErr) {
        console.warn(`⚠️ [AiVerificationService] Hash check warning:`, hashErr);
      }

      // Step 2: Ensure target product has embeddings generated for all reference views
      const embeddedCount = await this.ensureProductEmbeddings(product);

      // If ANY reference image fails to process, do NOT silently classify as clear
      if (embeddedCount < product.images.length) {
        const failureEvidenceReport = giEvidenceEngine.evaluateProductEvidence(
          product,
          artisanDoc,
          {
            photoReuseDetected: false,
            exactPhotoMatchDetected: false,
            perceptualPhotoMatchDetected: false,
            blockchainConflictDetected: isAlreadyRegisteredOnChain || !!hashCollisionProduct,
            blockchainConflictDetails: isAlreadyRegisteredOnChain
              ? 'Product ID is already registered on Ethereum Sepolia contract.'
              : hashCollisionProduct
              ? `Identical product hash conflict with "${hashCollisionProduct.productName}" (ID: ${hashCollisionProduct._id}).`
              : undefined,
            maxSimilarityScore: 0,
            duplicateStatus: 'failed'
          }
        );

        const failedReport: IProductVerificationReport = {
          status: 'failed',
          maxSimilarityScore: 0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: embeddedCount === 0
            ? 'Unable to extract image features from uploaded files. Reference images may be unreadable, corrupted, or missing from storage.'
            : `Incomplete reference image analysis: Only ${embeddedCount} of ${product.images.length} view images could be processed. All reference angles must be valid for verification.`,
          recommendation: 'Verification incomplete. Re-upload all required reference images before proceeding with GI approval.',
          rankedCandidates: [],
          blockchainConflictDetected: isAlreadyRegisteredOnChain || !!hashCollisionProduct,
          blockchainConflictDetails: isAlreadyRegisteredOnChain
            ? 'Product ID is already registered on Ethereum Sepolia contract.'
            : hashCollisionProduct
            ? `Identical product hash conflict with "${hashCollisionProduct.productName}" (ID: ${hashCollisionProduct._id}).`
            : undefined,
          evidenceReport: failureEvidenceReport
        };

        product.verificationReport = failedReport;
        await product.save();
        return failedReport;
      }

      // Valid target image representations (embeddings and hashes)
      const targetViews = product.images.map((img) => ({
        viewType: img.viewType,
        url: img.url,
        embedding: img.embedding && img.embedding.length === 512 ? img.embedding : undefined,
        sha256: img.sha256,
        pHash: img.pHash
      }));

      // Step 3: Fetch eligible candidate products
      // Scoped to the same GI category by default to prevent cross-category false positives
      const rawCategory = product.giCategory ? product.giCategory.trim() : '';
      const normalizedCat = rawCategory.toLowerCase();
      const isUnspecifiedCategory =
        !rawCategory ||
        normalizedCat === 'unknown' ||
        normalizedCat === 'unspecified' ||
        normalizedCat === 'all' ||
        normalizedCat === 'none' ||
        normalizedCat === 'n/a' ||
        normalizedCat === 'other' ||
        normalizedCat === 'general';
      const hasValidCategory = !isUnspecifiedCategory;

      let candidateFilter: any = { _id: { $ne: product._id } };

      if (hasValidCategory) {
        // Restrict candidate comparisons to the same GI category (case-insensitive exact match)
        const escapedCat = rawCategory.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        candidateFilter.giCategory = { $regex: new RegExp(`^${escapedCat}$`, 'i') };
      }

      const scopeLimitation = !hasValidCategory
        ? 'Visual-motif comparison was skipped because GI category is missing or unspecified. Exact cryptographic and perceptual photograph checks were completed across all records.'
        : undefined;

      const candidateProducts = await Product.find(candidateFilter).populate('artisanId', 'fullName email');

      const rankedCandidates: IDuplicateCandidate[] = [];

      for (const cand of candidateProducts) {
        if (!cand.images || cand.images.length === 0) continue;

        // Ensure candidate has cached embeddings and hashes
        await this.ensureProductEmbeddings(cand);

        let maxCandScore = 0;
        let bestSourceView = '';
        let bestMatchedView = '';
        let bestMatchedUrl = '';

        let exactPhotoMatchFound = false;
        let perceptualPhotoMatchFound = false;
        let minPHashDistance: number | undefined = undefined;
        let exactSourceView = '';
        let exactMatchedView = '';
        let perceptualSourceView = '';
        let perceptualMatchedView = '';

        for (const tImg of targetViews) {
          for (const cImg of cand.images) {
            // Signal A: Exact image-byte matching (SHA-256 digest)
            if (tImg.sha256 && cImg.sha256 && tImg.sha256 === cImg.sha256) {
              exactPhotoMatchFound = true;
              exactSourceView = tImg.viewType;
              exactMatchedView = cImg.viewType;
            }

            // Signal B: Perceptual image hash (dHash gradient distance)
            if (tImg.pHash && cImg.pHash) {
              const dist = calculateHammingDistance(tImg.pHash, cImg.pHash);
              if (minPHashDistance === undefined || dist < minPHashDistance) {
                minPHashDistance = dist;
              }
              if (dist <= PHASH_NEAR_EXACT_DISTANCE) {
                perceptualPhotoMatchFound = true;
                perceptualSourceView = tImg.viewType;
                perceptualMatchedView = cImg.viewType;
              }
            }

            // Signal C: CLIP visual similarity
            // Only compare visual motifs when a valid GI category is established
            // Suppressed for missing/unspecified categories to prevent cross-category false matches
            if (hasValidCategory && tImg.embedding && cImg.embedding && cImg.embedding.length === 512) {
              const score = this.calculateCosineSimilarity(tImg.embedding, cImg.embedding);
              if (score > maxCandScore) {
                maxCandScore = score;
                bestSourceView = tImg.viewType;
                bestMatchedView = cImg.viewType;
                bestMatchedUrl = cImg.url;
              }
            }
          }
        }

        const isHashMatch = cand.blockchainProductHash && targetHash && cand.blockchainProductHash === targetHash;
        const isNameExact = cand.productName.trim().toLowerCase() === product.productName.trim().toLowerCase();

        // Distinctly categorize the match nature
        let candMatchType: 'exact_photo' | 'perceptual_photo' | 'visual_motif' | 'hash_collision' = 'visual_motif';
        if (isHashMatch) {
          candMatchType = 'hash_collision';
        } else if (exactPhotoMatchFound) {
          candMatchType = 'exact_photo';
        } else if (perceptualPhotoMatchFound) {
          candMatchType = 'perceptual_photo';
        } else {
          candMatchType = 'visual_motif';
        }

        // Collect candidates with notable similarity, photo reuse, or metadata match
        if (maxCandScore >= 35.0 || isHashMatch || isNameExact || exactPhotoMatchFound || perceptualPhotoMatchFound) {
          const candArtisan = cand.artisanId as any;
          const reasons: string[] = [];

          if (exactPhotoMatchFound) {
            reasons.push(`Exact image-byte match detected on ${exactSourceView} view (identical SHA-256 cryptographic digest)`);
          } else if (perceptualPhotoMatchFound) {
            reasons.push(`Near-identical photograph detected on ${perceptualSourceView} view (perceptual hash distance ${minPHashDistance}/64)`);
          }

          if (candMatchType === 'visual_motif') {
            if (maxCandScore >= SIMILARITY_THRESHOLDS.CONFIRMED_DUPLICATE) {
              reasons.push(`High visual motif similarity (${maxCandScore}%). Shared traditional GI pattern/shape`);
            } else if (maxCandScore >= SIMILARITY_THRESHOLDS.FLAGGED_MIN) {
              reasons.push(`Significant visual pattern similarity (${maxCandScore}%) requires review`);
            } else if (maxCandScore >= 50.0) {
              reasons.push(`Moderate visual pattern overlap (${maxCandScore}%)`);
            }
          }

          if (isHashMatch) {
            reasons.push('Identical deterministic provenance hash match');
          }
          if (isNameExact) {
            reasons.push('Exact matching product title');
          }
          if (cand.blockchainStatus === 'registered') {
            reasons.push('Candidate is registered on Ethereum Sepolia');
          }

          const effectiveScore = exactPhotoMatchFound ? 100.0 : maxCandScore;
          const chosenMatchedView = exactPhotoMatchFound
            ? exactMatchedView
            : (perceptualPhotoMatchFound ? perceptualMatchedView : bestMatchedView);
          const chosenSourceView = exactPhotoMatchFound
            ? exactSourceView
            : (perceptualPhotoMatchFound ? perceptualSourceView : bestSourceView);

          rankedCandidates.push({
            productId: cand._id.toString(),
            productName: cand.productName,
            artisanName: candArtisan?.fullName || 'Master Artisan',
            giCategory: cand.giCategory,
            similarityScore: effectiveScore,
            matchedView: chosenMatchedView,
            matchedImageUrl: bestMatchedUrl,
            sourceView: chosenSourceView,
            isRegisteredOnChain: cand.blockchainStatus === 'registered',
            matchReasons: reasons,
            matchType: candMatchType,
            exactImageMatch: exactPhotoMatchFound,
            perceptualImageMatch: perceptualPhotoMatchFound,
            pHashDistance: minPHashDistance
          });
        }
      }

      // Sort descending by similarity score
      rankedCandidates.sort((a, b) => b.similarityScore - a.similarityScore);

      const highestScore = rankedCandidates.length > 0 ? rankedCandidates[0].similarityScore : 0;
      const topCandidate = rankedCandidates.length > 0 ? rankedCandidates[0] : null;

      const anyExactPhotoMatch = rankedCandidates.some((c) => c.exactImageMatch);
      const anyPerceptualPhotoMatch = rankedCandidates.some((c) => c.perceptualImageMatch);
      const photoReuseDetected = anyExactPhotoMatch || anyPerceptualPhotoMatch;

      let status: VerificationReportStatus;
      let findings: string;
      let recommendation: string;

      const hasConflict = isAlreadyRegisteredOnChain || !!hashCollisionProduct;

      if (hasConflict) {
        status = 'confirmed_duplicate';
        findings = isAlreadyRegisteredOnChain
          ? `Cryptographic collision: This Product ID is already registered on the Ethereum Sepolia smart contract.`
          : `Cryptographic collision: Identical certificate hash matches registered product "${hashCollisionProduct?.productName}" (ID: ${hashCollisionProduct?._id}).`;
        recommendation = 'Cryptographic collision detected on-chain. Standard and exceptional approvals are permanently blocked. Investigate provenance claim.';
      } else if (anyExactPhotoMatch) {
        status = 'flagged';
        findings = `Exact photograph reuse detected: Image view "${topCandidate?.sourceView || 'reference'}" exhibits byte-for-byte identical SHA-256 digest with product "${topCandidate?.productName}" (ID: ${topCandidate?.productId}). Matching photograph is evidence of image reuse, not automatic proof of physical craft duplication.`;
        recommendation = 'Photograph reuse flagged for manual review. Inspect artisan image source and workshop evidence to evaluate whether this is authorized photo reuse or unauthorized copying.';
      } else if (anyPerceptualPhotoMatch) {
        status = 'flagged';
        findings = `Near-identical photograph detected: Perceptual image hash matches existing product "${topCandidate?.productName}" (ID: ${topCandidate?.productId}) with distance ${topCandidate?.pHashDistance}/64. Indicates potential photograph reuse (e.g. re-encoded, re-compressed, or cropped image).`;
        recommendation = 'Potential photograph reuse flagged. GI Admin must inspect image origins and artisan provenance.';
      } else if (!hasValidCategory) {
        // Missing or unspecified GI category with no photographic reuse detected
        // Visual-motif screening is marked as unavailable. Must NOT be marked as clear.
        status = 'flagged';
        findings = 'GI category is missing, unspecified, or invalid. Visual-motif similarity screening is unavailable without an established GI craft category. Photographic checks detected no exact or near-identical image reuse. Product is flagged for GI category specification before verification can proceed.';
        recommendation = 'Product category must be specified. GI Admin should verify craft tradition and request category correction or update details before final review.';
      } else if (highestScore >= SIMILARITY_THRESHOLDS.CONFIRMED_DUPLICATE) {
        // High CLIP visual score (>= 92%) WITHOUT photograph reuse:
        // Must NOT be classified as confirmed_duplicate. It represents traditional GI design conformity/motif sharing.
        status = 'flagged';
        findings = `High visual similarity of ${highestScore}% detected against existing registry craft "${topCandidate?.productName}" (ID: ${topCandidate?.productId}). In GI handicrafts, traditional designs legitimately share cultural motifs, forms, and color palettes. Visual similarity alone does not constitute proof of copying.`;
        recommendation = 'High visual motif overlap. Ordinary approval requires exceptional administrative review with written justification documenting independent craft production.';
      } else if (highestScore >= SIMILARITY_THRESHOLDS.FLAGGED_MIN) {
        status = 'flagged';
        findings = `Elevated visual similarity of ${highestScore}% detected against product "${topCandidate?.productName}" (ID: ${topCandidate?.productId}) by ${topCandidate?.artisanName}. Craft features exhibit noticeable visual overlap.`;
        recommendation = 'Manual inspection required. GI Admin must review side-by-side evidence. If approved, a written override justification is mandatory.';
      } else {
        status = 'clear';
        findings = highestScore > 0
          ? `No significant duplicate patterns or photograph reuse detected across registered products in this GI category. Highest visual similarity is ${highestScore}%.`
          : 'Unique visual craft characteristics. No duplicate candidates detected in current registry.';
        recommendation = 'Product cleared automated duplicate screening. Eligible for standard GI Admin review.';
      }

      if (scopeLimitation) {
        findings = `[Category Limitation] ${scopeLimitation} ${findings}`;
      }

      // Evaluate comprehensive statutory, geographic, craft material, and provenance evidence
      const duplicateFindings = {
        photoReuseDetected,
        exactPhotoMatchDetected: anyExactPhotoMatch,
        perceptualPhotoMatchDetected: anyPerceptualPhotoMatch,
        blockchainConflictDetected: hasConflict,
        blockchainConflictDetails: isAlreadyRegisteredOnChain
          ? 'Product ID is already registered on Ethereum Sepolia contract.'
          : hashCollisionProduct
          ? `Identical product hash conflict with "${hashCollisionProduct.productName}" (ID: ${hashCollisionProduct._id}).`
          : undefined,
        maxSimilarityScore: highestScore,
        duplicateStatus: status
      };

      const evidenceReport = giEvidenceEngine.evaluateProductEvidence(
        product,
        artisanDoc,
        duplicateFindings
      );

      const report: IProductVerificationReport = {
        status,
        maxSimilarityScore: highestScore,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        matchedProductId: topCandidate?.productId,
        matchedViewType: topCandidate?.matchedView,
        findings,
        recommendation,
        rankedCandidates: rankedCandidates.slice(0, 5),
        blockchainConflictDetected: hasConflict,
        blockchainConflictDetails: isAlreadyRegisteredOnChain
          ? 'Product ID is already registered on Ethereum Sepolia contract.'
          : hashCollisionProduct
          ? `Identical product hash conflict with "${hashCollisionProduct.productName}" (ID: ${hashCollisionProduct._id}).`
          : undefined,
        photoReuseDetected,
        exactPhotoMatchDetected: anyExactPhotoMatch,
        perceptualPhotoMatchDetected: anyPerceptualPhotoMatch,
        categoryMismatchWarning: !hasValidCategory,
        scopeLimitation,
        visualMotifScreeningSkipped: !hasValidCategory,
        evidenceReport
      };

      // Stale report protection: Check if a newer analysis finished while this run was processing
      const freshProduct = await Product.findById(productId);
      if (freshProduct && freshProduct.verificationReport?.analyzedAt) {
        if (
          freshProduct.verificationReport.analyzedAt.getTime() > analysisStartTime.getTime() &&
          freshProduct.verificationReport.status !== 'pending'
        ) {
          console.log(`ℹ️ [AiVerificationService] Newer verification report detected for ${productId}, discarding stale run.`);
          return freshProduct.verificationReport;
        }
      }

      product.verificationReport = report;
      await product.save();

      // Step 4: Evaluate Automatic Approval Eligibility
      // A product is automatically approved ONLY when every mandatory verification check passes:
      // 1. All required images processed successfully (at least 4 valid views)
      // 2. Report status is 'clear' with similarity < 70%
      // 3. Zero exact photo matches and zero perceptual photo reuse
      // 4. No blockchain collision or prior registration on Sepolia
      // 5. No category mismatch or missing GI category limitation
      // 6. giEvidenceEngine returned 'auto_approved' with zero unmet requirements
      // 7. Product is currently in 'pending' or 'correction_requested' status
      const hasAllImagesProcessed = embeddedCount === product.images.length && embeddedCount >= 4;
      const isDuplicateClear =
        report.status === 'clear' &&
        report.maxSimilarityScore < SIMILARITY_THRESHOLDS.FLAGGED_MIN &&
        !report.photoReuseDetected &&
        !report.exactPhotoMatchDetected &&
        !report.perceptualPhotoMatchDetected &&
        !report.blockchainConflictDetected &&
        !report.categoryMismatchWarning &&
        !report.visualMotifScreeningSkipped;

      const isEvidenceQualified =
        evidenceReport.decision.recommendedAction === 'auto_approved' &&
        (evidenceReport.decision.unmetRequirements?.length || 0) === 0;

      // A product is eligible for automatic approval ONLY when currently in 'pending' status.
      // Products in 'correction_requested' must be corrected and resubmitted by the artisan first.
      const canAutoApprove =
        hasAllImagesProcessed &&
        isDuplicateClear &&
        isEvidenceQualified &&
        product.status === 'pending';

      if (canAutoApprove) {
        console.log(`🤖 [AiVerificationService] Product ${productId} qualified for automatic approval. Initiating automated approval & blockchain registration...`);
        try {
          const autoApprovalResult = await productApprovalService.processProductApproval({
            productId: product._id.toString(),
            reviewType: 'automated',
            decisionReason: `Automatically approved by AuthentiCraft AI Verification Engine: ${evidenceReport.decision.decisionReason}`
          });
          if (autoApprovalResult.success) {
            console.log(`✅ [AiVerificationService] Product ${productId} automatically approved successfully (Blockchain status: ${autoApprovalResult.product?.blockchainStatus}).`);
          } else {
            console.warn(`⚠️ [AiVerificationService] Automatic approval could not complete for ${productId}: ${autoApprovalResult.message}`);
          }
        } catch (autoErr: any) {
          console.error(`❌ [AiVerificationService] Error during automatic approval for ${productId}:`, autoErr?.message || autoErr);
        }
      } else {
        console.log(`ℹ️ [AiVerificationService] Product ${productId} routed to GI Admin queue (${evidenceReport.decision.decisionReason}).`);
      }

      return report;
    } catch (err: any) {
      console.error(`❌ [AiVerificationService] Verification exception for ${productId}:`, err?.message || err);

      try {
        const errProduct = await Product.findById(productId);
        if (errProduct) {
          if (!errProduct.verificationReport || errProduct.verificationReport.status === 'pending') {
            const safeError = typeof err?.message === 'string' && !err.message.includes('\\') && !err.message.includes('/')
              ? err.message
              : 'Image feature extraction or model processing encountered an unexpected error.';

            const errorReport: IProductVerificationReport = {
              status: 'failed',
              maxSimilarityScore: 0,
              analyzedAt: new Date(),
              modelVersion: 'Xenova/clip-vit-base-patch32',
              findings: `Automated analysis failed: ${safeError}`,
              recommendation: 'Verification incomplete. Please re-run analysis using the Re-scan option or inspect uploaded reference images.',
              rankedCandidates: [],
              blockchainConflictDetected: false
            };

            errProduct.verificationReport = errorReport;
            await errProduct.save();
            return errorReport;
          }
        }
      } catch (saveErr) {
        console.error(`❌ [AiVerificationService] Could not persist failed status for ${productId}:`, saveErr);
      }

      throw err;
    }
  }
}

export const aiVerificationService = new AiVerificationService();
