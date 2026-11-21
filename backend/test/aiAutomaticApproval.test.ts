import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Product, IProduct } from '../src/models/Product.js';
import { Artisan } from '../src/models/Artisan.js';
import {
  aiVerificationService,
  SIMILARITY_THRESHOLDS,
  PHASH_NEAR_EXACT_DISTANCE
} from '../src/services/aiVerificationService.js';
import { productApprovalService } from '../src/services/productApprovalService.js';
import { blockchainService } from '../src/services/blockchainService.js';
import { isProductQREligible } from '../../src/utils/qrHelper.js';

describe('AI-Based Automatic Approval Workflow & Safeguards', () => {
  let mongoServer: MongoMemoryServer;
  let verifiedArtisanId: mongoose.Types.ObjectId;
  let unverifiedArtisanId: mongoose.Types.ObjectId;

  // Generate synthetic normalized 512-dim embedding for isolated tests
  const createMockEmbedding = (seed: number): number[] => {
    const raw = new Array(512).fill(0).map((_, i) => Math.sin(seed * (i + 1)));
    let normSq = 0;
    for (let i = 0; i < raw.length; i++) normSq += raw[i] * raw[i];
    const norm = Math.sqrt(normSq) || 1;
    return raw.map((v) => v / norm);
  };

  // Helper to create 4 mock images with orthogonal/unique features
  const createFourUniqueImages = (prefix: string, seed: number) => {
    return [
      {
        viewType: 'front' as const,
        url: `/uploads/${prefix}_front.jpg`,
        originalName: `${prefix}_front.jpg`,
        mimeType: 'image/jpeg',
        embedding: createMockEmbedding(seed * 10 + 1),
        sha256: `sha256_${prefix}_front_${seed}`,
        pHash: '0000000000000001'
      },
      {
        viewType: 'back' as const,
        url: `/uploads/${prefix}_back.jpg`,
        originalName: `${prefix}_back.jpg`,
        mimeType: 'image/jpeg',
        embedding: createMockEmbedding(seed * 10 + 2),
        sha256: `sha256_${prefix}_back_${seed}`,
        pHash: '0000000000000002'
      },
      {
        viewType: 'side' as const,
        url: `/uploads/${prefix}_side.jpg`,
        originalName: `${prefix}_side.jpg`,
        mimeType: 'image/jpeg',
        embedding: createMockEmbedding(seed * 10 + 3),
        sha256: `sha256_${prefix}_side_${seed}`,
        pHash: '0000000000000004'
      },
      {
        viewType: 'detail' as const,
        url: `/uploads/${prefix}_detail.jpg`,
        originalName: `${prefix}_detail.jpg`,
        mimeType: 'image/jpeg',
        embedding: createMockEmbedding(seed * 10 + 4),
        sha256: `sha256_${prefix}_detail_${seed}`,
        pHash: '0000000000000008'
      }
    ];
  };

  before(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);

    // Artisan 1: Verified in official Part B Authorized User list
    const verifiedArtisan = await Artisan.create({
      fullName: 'Master Craftsman Channapatna Artisans Guild',
      email: 'guild@channapatna-crafts.org',
      passwordHash: '$2a$10$e84WvIbm7e.3c84.W5X9gOuG9b.R1Wq8M3p5gJk6e2z7d0h4f8v5y',
      phone: '+91 9845000001',
      role: 'artisan',
      isApproved: true
    });
    verifiedArtisanId = verifiedArtisan._id;

    // Artisan 2: Self-declared artisan NOT in official Part B Authorized User list
    const unverifiedArtisan = await Artisan.create({
      fullName: 'Independent Artisan Ramesh',
      email: 'ramesh@example.com',
      passwordHash: '$2a$10$e84WvIbm7e.3c84.W5X9gOuG9b.R1Wq8M3p5gJk6e2z7d0h4f8v5y',
      phone: '+91 9845000002',
      role: 'artisan',
      isApproved: true
    });
    unverifiedArtisanId = unverifiedArtisan._id;
  });

  after(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    await Product.deleteMany({});
  });

  // ---------------------------------------------------------------------------
  // Test 1: Automatic Approval on Legitimate Compliant Product
  // ---------------------------------------------------------------------------
  it('1. Automatically approves a product when all mandatory verification criteria pass', async () => {
    // Mock blockchain service to simulate successful registration
    const origRegisterProduct = blockchainService.registerProduct;
    const origIsConfigured = blockchainService.isConfigured;
    (blockchainService as any).isConfigured = () => true;
    (blockchainService as any).registerProduct = async (prodId: string, hash: string, onBroadcast?: any) => {
      if (onBroadcast) await onBroadcast('0xauto_broadcast_tx_hash_123');
      return {
        productId: prodId,
        productHash: hash,
        transactionHash: '0xauto_confirmed_tx_hash_123',
        contractAddress: '0x0123456789abcdef0123456789abcdef01234567',
        blockNumber: 4200001,
        alreadyRegistered: false
      };
    };

    try {
      const legitProduct = await Product.create({
        artisanId: verifiedArtisanId,
        productName: 'Authentic Traditional Channapatna Lacquer Toy',
        giCategory: 'Wooden Toys & Craft (GI-91)',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Ramanagara District, Karnataka',
        description: 'Traditional lathe-turned wooden toy crafted from Wrightia tinctoria (Aale mara) wood with non-toxic natural lac and vegetable dye finish.',
        images: createFourUniqueImages('legit_craft', 1),
        status: 'pending'
      });

      // Run AI & GI verification
      const report = await aiVerificationService.verifyProductForDuplicates(legitProduct._id.toString());

      // Assert verification outcome
      assert.strictEqual(report.status, 'clear');
      assert.strictEqual(report.photoReuseDetected, false);
      assert.strictEqual(report.exactPhotoMatchDetected, false);
      assert.strictEqual(report.perceptualPhotoMatchDetected, false);
      assert.strictEqual(report.blockchainConflictDetected, false);
      assert.strictEqual(report.evidenceReport?.decision.recommendedAction, 'auto_approved');
      assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, true);

      // Verify product state in database
      const updatedProduct = await Product.findById(legitProduct._id);
      assert.ok(updatedProduct);
      assert.strictEqual(updatedProduct.status, 'approved');
      assert.strictEqual(updatedProduct.blockchainStatus, 'registered');
      assert.strictEqual(updatedProduct.blockchainTransactionHash, '0xauto_confirmed_tx_hash_123');

      // Verify automated audit trail
      assert.ok(updatedProduct.adminReview);
      assert.strictEqual(updatedProduct.adminReview.action, 'approved');
      assert.strictEqual(updatedProduct.adminReview.reviewType, 'automated');
      assert.ok(updatedProduct.adminReview.reviewedAt instanceof Date);
      assert.ok(updatedProduct.adminReview.decisionReason.includes('Automatically approved by AuthentiCraft AI Verification Engine'));

      // Verify QR code eligibility
      assert.strictEqual(isProductQREligible(updatedProduct.status, updatedProduct.blockchainStatus), true);
    } finally {
      (blockchainService as any).registerProduct = origRegisterProduct;
      (blockchainService as any).isConfigured = origIsConfigured;
    }
  });

  // ---------------------------------------------------------------------------
  // Test 2: Unverified Artisan / Self-Declared Information Only
  // ---------------------------------------------------------------------------
  it('2. Does NOT auto-approve when artisan authorization is self-declared / unverified', async () => {
    const unverifiedArtisanProduct = await Product.create({
      artisanId: unverifiedArtisanId,
      productName: 'Channapatna Wooden Doll',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-02'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Traditional lathe-turned wooden doll with natural lac and Wrightia tinctoria wood.',
      images: createFourUniqueImages('unverified_artisan', 2),
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(unverifiedArtisanProduct._id.toString());

    // Evidence factor 2 must be inconclusive
    const auFactor = report.evidenceReport?.evidenceItems.find(e => e.evidenceType === 'authorized_user_status');
    assert.ok(auFactor);
    assert.strictEqual(auFactor.outcome, 'inconclusive');
    assert.strictEqual(auFactor.confidenceLevel, 'unverified');
    assert.strictEqual(report.evidenceReport?.decision.recommendedAction, 'manual_review_required');
    assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, false);

    // Product must remain pending
    const dbProduct = await Product.findById(unverifiedArtisanProduct._id);
    assert.ok(dbProduct);
    assert.strictEqual(dbProduct.status, 'pending');
    assert.strictEqual(dbProduct.blockchainStatus, 'not_registered');
    assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);
  });

  // ---------------------------------------------------------------------------
  // Test 3: Elevated Visual Similarity (>= 70%) Blocks Auto-Approval
  // ---------------------------------------------------------------------------
  it('3. Does NOT auto-approve when visual similarity is >= 70%', async () => {
    // Register existing craft with high similarity seed
    const seed1 = 5;
    const baseEmbed = createMockEmbedding(seed1);

    await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Existing Registered Channapatna Doll',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-09-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Traditional lac doll using Wrightia tinctoria.',
      images: [
        {
          viewType: 'front',
          url: '/uploads/existing_front.jpg',
          originalName: 'existing_front.jpg',
          mimeType: 'image/jpeg',
          embedding: baseEmbed,
          sha256: 'sha256_existing_front',
          pHash: '1111111111111111'
        },
        {
          viewType: 'back',
          url: '/uploads/existing_back.jpg',
          originalName: 'existing_back.jpg',
          mimeType: 'image/jpeg',
          embedding: baseEmbed
        },
        {
          viewType: 'side',
          url: '/uploads/existing_side.jpg',
          originalName: 'existing_side.jpg',
          mimeType: 'image/jpeg',
          embedding: baseEmbed
        },
        {
          viewType: 'detail',
          url: '/uploads/existing_detail.jpg',
          originalName: 'existing_detail.jpg',
          mimeType: 'image/jpeg',
          embedding: baseEmbed
        }
      ],
      status: 'approved',
      blockchainStatus: 'registered'
    });

    // New product has identical embedding (100% visual motif similarity) but distinct image bytes & hashes
    const targetProduct = await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'New Similar Channapatna Doll',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-03'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Traditional lac doll with natural lac and Wrightia tinctoria.',
      images: [
        {
          viewType: 'front',
          url: '/uploads/new_front.jpg',
          originalName: 'new_front.jpg',
          mimeType: 'image/jpeg',
          embedding: baseEmbed, // 100% cosine similarity
          sha256: 'sha256_new_unique_front', // Unique byte hash
          pHash: 'ffffffffffffffff' // Distance 32 from existing (no perceptual photo match)
        },
        {
          viewType: 'back',
          url: '/uploads/new_back.jpg',
          originalName: 'new_back.jpg',
          mimeType: 'image/jpeg',
          embedding: baseEmbed
        },
        {
          viewType: 'side',
          url: '/uploads/new_side.jpg',
          originalName: 'new_side.jpg',
          mimeType: 'image/jpeg',
          embedding: baseEmbed
        },
        {
          viewType: 'detail',
          url: '/uploads/new_detail.jpg',
          originalName: 'new_detail.jpg',
          mimeType: 'image/jpeg',
          embedding: baseEmbed
        }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(targetProduct._id.toString());

    assert.strictEqual(report.status, 'flagged');
    assert.strictEqual(report.photoReuseDetected, false);
    assert.ok(report.maxSimilarityScore >= 70);
    assert.strictEqual(report.evidenceReport?.decision.recommendedAction, 'manual_review_required');
    assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, false);

    // Product must remain pending in admin review queue
    const dbProduct = await Product.findById(targetProduct._id);
    assert.ok(dbProduct);
    assert.strictEqual(dbProduct.status, 'pending');
    assert.strictEqual(dbProduct.blockchainStatus, 'not_registered');
    assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);
  });

  // ---------------------------------------------------------------------------
  // Test 4: Exact Photograph Match (SHA-256) Blocks Auto-Approval
  // ---------------------------------------------------------------------------
  it('4. Does NOT auto-approve when exact photograph reuse (SHA-256) is detected', async () => {
    // Existing product
    await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Prior Channapatna Toy',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-09-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Traditional lac toy using Wrightia tinctoria.',
      images: [
        {
          viewType: 'front',
          url: '/uploads/original_front.jpg',
          originalName: 'orig.jpg',
          mimeType: 'image/jpeg',
          embedding: createMockEmbedding(11),
          sha256: 'exact_duplicate_sha256_hash_abc',
          pHash: '0000000000000000'
        },
        { viewType: 'back', url: '/uploads/b.jpg', originalName: 'b.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(12) },
        { viewType: 'side', url: '/uploads/s.jpg', originalName: 's.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(13) },
        { viewType: 'detail', url: '/uploads/d.jpg', originalName: 'd.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(14) }
      ],
      status: 'approved'
    });

    // Reused photo product
    const photoReuseProduct = await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Copied Photo Craft',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-04'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Traditional lac toy using Wrightia tinctoria.',
      images: [
        {
          viewType: 'front',
          url: '/uploads/reused_front.jpg',
          originalName: 'reused.jpg',
          mimeType: 'image/jpeg',
          embedding: createMockEmbedding(21),
          sha256: 'exact_duplicate_sha256_hash_abc', // Exact SHA-256 reuse
          pHash: '0000000000000000'
        },
        { viewType: 'back', url: '/uploads/r2.jpg', originalName: 'r2.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(22) },
        { viewType: 'side', url: '/uploads/r3.jpg', originalName: 'r3.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(23) },
        { viewType: 'detail', url: '/uploads/r4.jpg', originalName: 'r4.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(24) }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(photoReuseProduct._id.toString());

    assert.strictEqual(report.exactPhotoMatchDetected, true);
    assert.strictEqual(report.photoReuseDetected, true);
    assert.strictEqual(report.evidenceReport?.decision.recommendedAction, 'manual_review_required');
    assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, false);

    const dbProduct = await Product.findById(photoReuseProduct._id);
    assert.ok(dbProduct);
    assert.strictEqual(dbProduct.status, 'pending');
    assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);
  });

  // ---------------------------------------------------------------------------
  // Test 5: Perceptual Photograph Match (dHash <= 5) Blocks Auto-Approval
  // ---------------------------------------------------------------------------
  it('5. Does NOT auto-approve when near-identical perceptual photograph reuse (dHash <= 5) is detected', async () => {
    await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Prior Art Craft',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-09-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Traditional lac toy using Wrightia tinctoria.',
      images: [
        {
          viewType: 'front',
          url: '/uploads/art_front.jpg',
          originalName: 'art.jpg',
          mimeType: 'image/jpeg',
          embedding: createMockEmbedding(31),
          sha256: 'sha256_art_1',
          pHash: '0000000000000000'
        },
        { viewType: 'back', url: '/uploads/b.jpg', originalName: 'b.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(32) },
        { viewType: 'side', url: '/uploads/s.jpg', originalName: 's.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(33) },
        { viewType: 'detail', url: '/uploads/d.jpg', originalName: 'd.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(34) }
      ],
      status: 'approved'
    });

    // Perceptual duplicate: Hamming distance = 2 (e.g. re-compressed JPEG)
    const perceptualProduct = await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Recompressed Image Craft',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-05'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Traditional lac toy using Wrightia tinctoria.',
      images: [
        {
          viewType: 'front',
          url: '/uploads/recomp_front.jpg',
          originalName: 'recomp.jpg',
          mimeType: 'image/jpeg',
          embedding: createMockEmbedding(41),
          sha256: 'sha256_recomp_distinct',
          pHash: '0000000000000003' // Distance 2 from '0000000000000000' (<= 5)
        },
        { viewType: 'back', url: '/uploads/rc2.jpg', originalName: 'rc2.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(42) },
        { viewType: 'side', url: '/uploads/rc3.jpg', originalName: 'rc3.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(43) },
        { viewType: 'detail', url: '/uploads/rc4.jpg', originalName: 'rc4.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(44) }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(perceptualProduct._id.toString());

    assert.strictEqual(report.perceptualPhotoMatchDetected, true);
    assert.strictEqual(report.photoReuseDetected, true);
    assert.strictEqual(report.evidenceReport?.decision.recommendedAction, 'manual_review_required');
    assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, false);

    const dbProduct = await Product.findById(perceptualProduct._id);
    assert.ok(dbProduct);
    assert.strictEqual(dbProduct.status, 'pending');
    assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);
  });

  // ---------------------------------------------------------------------------
  // Test 6: Geographic Origin Outside Statutory Demarcation Blocks Auto-Approval
  // ---------------------------------------------------------------------------
  it('6. Does NOT auto-approve when declared origin is outside statutory demarcation boundary', async () => {
    const invalidOriginProduct = await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Jaipur Wooden Toy',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-06'),
      placeOfOrigin: 'Jaipur, Rajasthan', // Outside Karnataka/Channapatna boundary
      description: 'Wooden toy crafted from Wrightia tinctoria with natural lac.',
      images: createFourUniqueImages('jaipur_origin', 6),
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(invalidOriginProduct._id.toString());

    const geogFactor = report.evidenceReport?.evidenceItems.find(e => e.evidenceType === 'geographic_eligibility');
    assert.ok(geogFactor);
    assert.strictEqual(geogFactor.outcome, 'verified_invalid');
    assert.strictEqual(report.evidenceReport?.decision.recommendedAction, 'manual_review_required');
    assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, false);

    const dbProduct = await Product.findById(invalidOriginProduct._id);
    assert.ok(dbProduct);
    assert.strictEqual(dbProduct.status, 'pending');
    assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);
  });

  // ---------------------------------------------------------------------------
  // Test 7: Prohibited Materials Block Auto-Approval
  // ---------------------------------------------------------------------------
  it('7. Does NOT auto-approve when craft description contains prohibited materials', async () => {
    const prohibitedMatProduct = await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Enamel Coated Toy',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-07'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Lathe-turned toy finished with synthetic chemical enamel paints and plastic joinery.', // Prohibited materials!
      images: createFourUniqueImages('prohibited_mat', 7),
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(prohibitedMatProduct._id.toString());

    const craftSpecFactor = report.evidenceReport?.evidenceItems.find(e => e.evidenceType === 'craft_specification');
    assert.ok(craftSpecFactor);
    assert.strictEqual(craftSpecFactor.outcome, 'verified_invalid');
    assert.strictEqual(report.evidenceReport?.decision.recommendedAction, 'manual_review_required');
    assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, false);

    const dbProduct = await Product.findById(prohibitedMatProduct._id);
    assert.ok(dbProduct);
    assert.strictEqual(dbProduct.status, 'pending');
    assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);
  });

  // ---------------------------------------------------------------------------
  // Test 8: Missing Physical Images or Failed Image Extraction Blocks Auto-Approval
  // ---------------------------------------------------------------------------
  it('8. Does NOT auto-approve when image feature extraction fails on missing files', async () => {
    const missingImageProduct = await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Missing Image Craft',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-08'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Traditional lac toy using Wrightia tinctoria.',
      images: [
        {
          viewType: 'front',
          url: '/uploads/nonexistent_file_1.jpg',
          originalName: 'n1.jpg',
          mimeType: 'image/jpeg'
        },
        {
          viewType: 'back',
          url: '/uploads/nonexistent_file_2.jpg',
          originalName: 'n2.jpg',
          mimeType: 'image/jpeg'
        },
        {
          viewType: 'side',
          url: '/uploads/nonexistent_file_3.jpg',
          originalName: 'n3.jpg',
          mimeType: 'image/jpeg'
        },
        {
          viewType: 'detail',
          url: '/uploads/nonexistent_file_4.jpg',
          originalName: 'n4.jpg',
          mimeType: 'image/jpeg'
        }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(missingImageProduct._id.toString());

    assert.strictEqual(report.status, 'failed');

    // Must NOT auto approve
    const dbProduct = await Product.findById(missingImageProduct._id);
    assert.ok(dbProduct);
    assert.strictEqual(dbProduct.status, 'pending');
    assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);
  });

  // ---------------------------------------------------------------------------
  // Test 9: Cryptographic Blockchain Collision Hard Blocks Auto-Approval
  // ---------------------------------------------------------------------------
  it('9. Does NOT auto-approve when a blockchain hash collision exists', async () => {
    // Generate deterministic hash for collision test
    const dummyHash = '0xcollision_hash_99999999999999999999999999999999';

    await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Prior Registered Craft With Hash',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-09'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Traditional lac toy with Wrightia tinctoria.',
      images: createFourUniqueImages('prior_bc', 9),
      status: 'approved',
      blockchainStatus: 'registered',
      blockchainProductHash: dummyHash
    });

    // Mock blockchainService.generateProductHash to return identical collision hash
    const origGenHash = blockchainService.generateProductHash;
    (blockchainService as any).generateProductHash = () => dummyHash;

    try {
      const collisionProduct = await Product.create({
        artisanId: verifiedArtisanId,
        productName: 'New Craft With Same Hash',
        giCategory: 'Wooden Toys & Craft (GI-91)',
        creationDate: new Date('2026-10-09'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Traditional lac toy with Wrightia tinctoria.',
        images: createFourUniqueImages('new_coll', 10),
        status: 'pending'
      });

      const report = await aiVerificationService.verifyProductForDuplicates(collisionProduct._id.toString());

      assert.strictEqual(report.blockchainConflictDetected, true);
      assert.strictEqual(report.status, 'confirmed_duplicate');
      assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, false);

      const dbProduct = await Product.findById(collisionProduct._id);
      assert.ok(dbProduct);
      assert.strictEqual(dbProduct.status, 'pending');
      assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);
    } finally {
      (blockchainService as any).generateProductHash = origGenHash;
    }
  });

  // ---------------------------------------------------------------------------
  // Test 10: Unsupported or Ambiguous GI Category Does NOT Auto-Approve
  // ---------------------------------------------------------------------------
  it('10. Does NOT auto-approve when GI Category is unrecognized in official catalog', async () => {
    const unknownCatProduct = await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Craft With Unknown Category',
      giCategory: 'Unknown General Craft Tradition', // Unrecognized in catalog
      creationDate: new Date('2026-10-10'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Craft with natural lac and Wrightia tinctoria.',
      images: createFourUniqueImages('unknown_cat', 11),
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(unknownCatProduct._id.toString());

    assert.strictEqual(report.evidenceReport?.decision.recommendedAction, 'manual_review_required');
    assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, false);

    const dbProduct = await Product.findById(unknownCatProduct._id);
    assert.ok(dbProduct);
    assert.strictEqual(dbProduct.status, 'pending');
    assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);
  });

  // ---------------------------------------------------------------------------
  // Test 11: Blockchain Service Failure Marks blockchainStatus 'failed' and Denies QR Code
  // ---------------------------------------------------------------------------
  it('11. Blockchain failure during auto-approval marks blockchainStatus failed and denies QR eligibility', async () => {
    // Mock blockchain service to simulate RPC failure
    const origRegisterProduct = blockchainService.registerProduct;
    const origIsConfigured = blockchainService.isConfigured;
    (blockchainService as any).isConfigured = () => true;
    (blockchainService as any).registerProduct = async () => {
      const err: any = new Error('RPC endpoint connection refused / timeout');
      throw err;
    };

    try {
      const bcFailProduct = await Product.create({
        artisanId: verifiedArtisanId,
        productName: 'Craft Facing BC Failure',
        giCategory: 'Wooden Toys & Craft (GI-91)',
        creationDate: new Date('2026-10-11'),
        placeOfOrigin: 'Channapatna, Ramanagara District, Karnataka',
        description: 'Traditional lathe-turned wooden toy crafted from Wrightia tinctoria with natural lac finish.',
        images: createFourUniqueImages('bc_fail', 12),
        status: 'pending'
      });

      await aiVerificationService.verifyProductForDuplicates(bcFailProduct._id.toString());

      const dbProduct = await Product.findById(bcFailProduct._id);
      assert.ok(dbProduct);
      assert.strictEqual(dbProduct.status, 'approved');
      // Crucial: Blockchain must NOT be marked registered
      assert.notStrictEqual(dbProduct.blockchainStatus, 'registered');
      assert.ok(dbProduct.blockchainStatus === 'failed' || dbProduct.blockchainStatus === 'pending');
      assert.ok(dbProduct.blockchainErrorMessage);

      // Crucial: QR Code is NOT eligible because blockchainStatus !== 'registered'
      assert.strictEqual(isProductQREligible(dbProduct), false);
    } finally {
      (blockchainService as any).registerProduct = origRegisterProduct;
      (blockchainService as any).isConfigured = origIsConfigured;
    }
  });

  // ---------------------------------------------------------------------------
  // Test 12: Atomic Concurrency Protection Prevents Duplicate Approval
  // ---------------------------------------------------------------------------
  it('12. Concurrency protection: Two simultaneous approval attempts return 409 Conflict for the second', async () => {
    const concurrentProduct = await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Concurrent Test Craft',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-12'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Lathe-turned toy with natural lac.',
      images: createFourUniqueImages('concurrent', 13),
      status: 'pending',
      verificationReport: {
        status: 'clear',
        maxSimilarityScore: 20,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'Clean',
        recommendation: 'Clean',
        rankedCandidates: [],
        evidenceReport: {
          catalogVersion: '1.0.0',
          giCategoryQueried: 'Wooden Toys & Craft (GI-91)',
          matchedCraftOfficialName: 'Channapatna Toys & Dolls',
          giApplicationNumber: 23,
          evidenceItems: [],
          decision: {
            recommendedAction: 'auto_approved',
            decisionReason: 'Verified valid',
            unmetRequirements: [],
            missingEvidencePrompts: [],
            canAutoApprove: true
          },
          evaluationLimitations: 'None'
        }
      }
    });

    // Mock blockchain service so first call succeeds
    const origRegisterProduct = blockchainService.registerProduct;
    const origIsConfigured = blockchainService.isConfigured;
    (blockchainService as any).isConfigured = () => true;
    (blockchainService as any).registerProduct = async (prodId: string, hash: string) => {
      return {
        productId: prodId,
        productHash: hash,
        transactionHash: '0xconcurrent_tx_hash',
        contractAddress: '0x0123456789abcdef0123456789abcdef01234567',
        blockNumber: 4200002,
        alreadyRegistered: false
      };
    };

    try {
      // Run two parallel approval requests on the same product
      const [res1, res2] = await Promise.all([
        productApprovalService.processProductApproval({
          productId: concurrentProduct._id.toString(),
          reviewType: 'automated'
        }),
        productApprovalService.processProductApproval({
          productId: concurrentProduct._id.toString(),
          reviewType: 'automated'
        })
      ]);

      // Exactly one succeeds, the other is rejected with 409 or 400
      const successes = [res1, res2].filter(r => r.success);
      const conflicts = [res1, res2].filter(r => !r.success && (r.statusCode === 409 || r.statusCode === 400));

      assert.strictEqual(successes.length, 1);
      assert.strictEqual(conflicts.length, 1);
    } finally {
      (blockchainService as any).registerProduct = origRegisterProduct;
      (blockchainService as any).isConfigured = origIsConfigured;
    }
  });

  // ---------------------------------------------------------------------------
  // Test 13: Product in correction_requested CANNOT be auto-approved by reanalysis
  // ---------------------------------------------------------------------------
  it('13. A product in correction_requested cannot be automatically approved by reanalysis before artisan resubmission', async () => {
    // Product flagged for correction (e.g. by GI Admin)
    const correctionProduct = await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Channapatna Craft Awaiting Artisan Correction',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-13'),
      placeOfOrigin: 'Channapatna, Ramanagara District, Karnataka',
      description: 'Lathe-turned toy with Wrightia tinctoria wood and natural lac.',
      images: createFourUniqueImages('correction_reanalysis', 14),
      status: 'correction_requested',
      rejectionReason: 'Please confirm workshop registration address.'
    });

    // Mock blockchain service
    const origRegisterProduct = blockchainService.registerProduct;
    const origIsConfigured = blockchainService.isConfigured;
    (blockchainService as any).isConfigured = () => true;
    (blockchainService as any).registerProduct = async (prodId: string, hash: string) => {
      return {
        productId: prodId,
        productHash: hash,
        transactionHash: '0xcorrection_tx_hash',
        contractAddress: '0x0123456789abcdef0123456789abcdef01234567',
        blockNumber: 4200003,
        alreadyRegistered: false
      };
    };

    try {
      // Trigger AI re-analysis on product currently in correction_requested
      const report = await aiVerificationService.verifyProductForDuplicates(correctionProduct._id.toString());

      // Product must strictly remain in correction_requested
      const dbProduct = await Product.findById(correctionProduct._id);
      assert.ok(dbProduct);
      assert.strictEqual(dbProduct.status, 'correction_requested');
      assert.strictEqual(dbProduct.blockchainStatus, 'not_registered');
      assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);

      // Direct automated approval call must be strictly rejected
      const autoRes = await productApprovalService.processProductApproval({
        productId: correctionProduct._id.toString(),
        reviewType: 'automated'
      });
      assert.strictEqual(autoRes.success, false);
      assert.strictEqual(autoRes.statusCode, 400);
      assert.ok(autoRes.message.includes("Automated approval is strictly eligible only for products in 'pending' status"));

      // However, manual admin approval for correction_requested products is preserved
      const manualRes = await productApprovalService.processProductApproval({
        productId: correctionProduct._id.toString(),
        adminId: new mongoose.Types.ObjectId().toString(),
        reviewType: 'standard',
        decisionReason: 'Admin manually confirmed workshop offline'
      });
      assert.strictEqual(manualRes.success, true);
      assert.strictEqual(manualRes.statusCode, 200);
      assert.strictEqual(manualRes.product?.status, 'approved');
      assert.strictEqual(manualRes.product?.blockchainStatus, 'registered');
    } finally {
      (blockchainService as any).registerProduct = origRegisterProduct;
      (blockchainService as any).isConfigured = origIsConfigured;
    }
  });

  // ---------------------------------------------------------------------------
  // Test 14: Correctly named but unapproved artisan account (isApproved: false) fails auto-approval
  // ---------------------------------------------------------------------------
  it('14. A correctly named but unapproved artisan account (isApproved: false) cannot qualify for automatic approval', async () => {
    // Unapproved artisan whose name happens to match the curated AU list
    const unapprovedAuArtisan = await Artisan.create({
      fullName: 'Master Craftsman Channapatna Artisans Guild',
      email: 'unapproved_imposter@example.com',
      passwordHash: '$2a$10$e84WvIbm7e.3c84.W5X9gOuG9b.R1Wq8M3p5gJk6e2z7d0h4f8v5y',
      phone: '+91 9845000099',
      role: 'artisan',
      isApproved: false // NOT approved by GI authority!
    });

    const targetProduct = await Product.create({
      artisanId: unapprovedAuArtisan._id,
      productName: 'Channapatna Toy by Unapproved Account',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-14'),
      placeOfOrigin: 'Channapatna, Ramanagara District, Karnataka',
      description: 'Lathe-turned toy crafted from Wrightia tinctoria with natural lac dye.',
      images: createFourUniqueImages('unapproved_au_acct', 15),
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(targetProduct._id.toString());

    // Factor 2 must be inconclusive because artisan account is unapproved
    const auFactor = report.evidenceReport?.evidenceItems.find(e => e.evidenceType === 'authorized_user_status');
    assert.ok(auFactor);
    assert.strictEqual(auFactor.outcome, 'inconclusive');
    assert.strictEqual(auFactor.confidenceLevel, 'unverified');
    assert.strictEqual(auFactor.details.accountApproved, false);
    assert.ok(report.evidenceReport?.decision.unmetRequirements.some(r => r.includes('not yet approved by GI Admin')));
    assert.strictEqual(report.evidenceReport?.decision.recommendedAction, 'manual_review_required');
    assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, false);

    // Product must remain pending
    const dbProduct = await Product.findById(targetProduct._id);
    assert.ok(dbProduct);
    assert.strictEqual(dbProduct.status, 'pending');
    assert.strictEqual(dbProduct.blockchainStatus, 'not_registered');
    assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);
  });

  // ---------------------------------------------------------------------------
  // Test 15: Account approval by itself does NOT prove GI authorization
  // ---------------------------------------------------------------------------
  it('15. Account approval alone (isApproved: true) does NOT qualify an artisan without AU roll match', async () => {
    // Approved artisan account whose name is NOT on the curated AU list
    const approvedNonAuArtisan = await Artisan.create({
      fullName: 'Craftsman Anand Rao',
      email: 'anand@example.com',
      passwordHash: '$2a$10$e84WvIbm7e.3c84.W5X9gOuG9b.R1Wq8M3p5gJk6e2z7d0h4f8v5y',
      phone: '+91 9845000088',
      role: 'artisan',
      isApproved: true // Account is approved, but not in AU list!
    });

    const targetProduct = await Product.create({
      artisanId: approvedNonAuArtisan._id,
      productName: 'Channapatna Toy by Non-AU Artisan',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-15'),
      placeOfOrigin: 'Channapatna, Ramanagara District, Karnataka',
      description: 'Lathe-turned toy crafted from Wrightia tinctoria with natural lac dye.',
      images: createFourUniqueImages('approved_non_au', 16),
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(targetProduct._id.toString());

    // Factor 2 must remain inconclusive despite isApproved: true
    const auFactor = report.evidenceReport?.evidenceItems.find(e => e.evidenceType === 'authorized_user_status');
    assert.ok(auFactor);
    assert.strictEqual(auFactor.outcome, 'inconclusive');
    assert.strictEqual(auFactor.confidenceLevel, 'unverified');
    assert.strictEqual(report.evidenceReport?.decision.recommendedAction, 'manual_review_required');
    assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, false);

    const dbProduct = await Product.findById(targetProduct._id);
    assert.ok(dbProduct);
    assert.strictEqual(dbProduct.status, 'pending');
    assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), false);
  });

  // ---------------------------------------------------------------------------
  // Test 16: Legitimate corrected resubmission resets status to pending and can auto-approve
  // ---------------------------------------------------------------------------
  it('16. A legitimate corrected resubmission resets status to pending, runs fresh verification, and can be auto-approved', async () => {
    // Step 1: Product was initially in correction_requested because of missing wood description
    const resubmissionProduct = await Product.create({
      artisanId: verifiedArtisanId,
      productName: 'Corrected Channapatna Toy',
      giCategory: 'Wooden Toys & Craft (GI-91)',
      creationDate: new Date('2026-10-16'),
      placeOfOrigin: 'Channapatna, Ramanagara District, Karnataka',
      description: 'Initial vague description without wood species.', // Missing materials
      images: createFourUniqueImages('resubmit_craft', 17),
      status: 'correction_requested',
      rejectionReason: 'Please declare wood species (Wrightia tinctoria) and natural lac.'
    });

    // Mock blockchain service
    const origRegisterProduct = blockchainService.registerProduct;
    const origIsConfigured = blockchainService.isConfigured;
    (blockchainService as any).isConfigured = () => true;
    (blockchainService as any).registerProduct = async (prodId: string, hash: string, onBroadcast?: any) => {
      if (onBroadcast) await onBroadcast('0xresubmit_broadcast_tx');
      return {
        productId: prodId,
        productHash: hash,
        transactionHash: '0xresubmit_confirmed_tx',
        contractAddress: '0x0123456789abcdef0123456789abcdef01234567',
        blockNumber: 4200004,
        alreadyRegistered: false
      };
    };

    try {
      // Step 2: Artisan updates description with compliant materials and resubmits
      // The resubmission handler resets status to 'pending'
      resubmissionProduct.description = 'Handcrafted traditional lathe-turned toy from Wrightia tinctoria (Aale mara) wood with non-toxic natural lac and vegetable dye finish.';
      resubmissionProduct.status = 'pending';
      resubmissionProduct.rejectionReason = undefined;
      await resubmissionProduct.save();

      // Step 3: Trigger fresh verification on resubmitted product
      const report = await aiVerificationService.verifyProductForDuplicates(resubmissionProduct._id.toString());

      // Should now qualify and automatically approve
      assert.strictEqual(report.status, 'clear');
      assert.strictEqual(report.evidenceReport?.decision.recommendedAction, 'auto_approved');
      assert.strictEqual(report.evidenceReport?.decision.canAutoApprove, true);

      const dbProduct = await Product.findById(resubmissionProduct._id);
      assert.ok(dbProduct);
      assert.strictEqual(dbProduct.status, 'approved');
      assert.strictEqual(dbProduct.blockchainStatus, 'registered');
      assert.strictEqual(dbProduct.adminReview?.reviewType, 'automated');
      assert.strictEqual(isProductQREligible(dbProduct.status, dbProduct.blockchainStatus), true);
    } finally {
      (blockchainService as any).registerProduct = origRegisterProduct;
      (blockchainService as any).isConfigured = origIsConfigured;
    }
  });
});
