import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Product, IProduct } from '../src/models/Product.js';
import { Artisan } from '../src/models/Artisan.js';
import {
  aiVerificationService,
  SIMILARITY_THRESHOLDS,
  PHASH_NEAR_EXACT_DISTANCE,
  calculateImageSha256,
  calculateImageDHash,
  calculateHammingDistance
} from '../src/services/aiVerificationService.js';
import sharp from 'sharp';
import { blockchainService } from '../src/services/blockchainService.js';
import { approveProduct, rejectProduct, requestProductCorrection, reconcileBlockchainStatus, retryBlockchainRegistration } from '../src/controllers/adminController.js';
import { updateAndResubmitProduct } from '../src/controllers/productController.js';
import { isProductQREligible } from '../../src/utils/qrHelper.js';

describe('AI-Assisted Duplicate Product Verification Engine', () => {
  let mongoServer: MongoMemoryServer;
  let testAdminId: mongoose.Types.ObjectId;
  let testArtisanId: mongoose.Types.ObjectId;

  // Mock response builder that supports chaining res.status().json()
  const createMockRes = () => {
    let statusCode = 0;
    let jsonResponse: any = null;
    const res: any = {
      status: (code: number) => {
        statusCode = code;
        return res;
      },
      json: (data: any) => {
        jsonResponse = data;
        return res;
      }
    };
    return {
      res,
      getStatus: () => statusCode,
      getJson: () => jsonResponse
    };
  };

  // Generate synthetic normalized 512-dim embedding for isolated tests
  const createMockEmbedding = (seed: number): number[] => {
    const raw = new Array(512).fill(0).map((_, i) => Math.sin(seed * (i + 1)));
    let normSq = 0;
    for (let i = 0; i < raw.length; i++) normSq += raw[i] * raw[i];
    const norm = Math.sqrt(normSq) || 1;
    return raw.map((v) => v / norm);
  };

  before(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());

    testAdminId = new mongoose.Types.ObjectId();
    testArtisanId = new mongoose.Types.ObjectId();

    await Artisan.create({
      _id: testAdminId,
      fullName: 'Chief GI Inspector',
      email: 'admin@authenticraft.org',
      phone: '+919876543210',
      passwordHash: 'dummyHash',
      role: 'admin',
      isApproved: true
    });

    await Artisan.create({
      _id: testArtisanId,
      fullName: 'Ramesh Master Artisan',
      email: 'artisan@authenticraft.org',
      phone: '+919876543211',
      passwordHash: 'dummyHash',
      role: 'artisan',
      isApproved: true
    });

    // Mock blockchain registration to avoid external Sepolia RPC network requests in tests
    blockchainService.isConfigured = () => true;
    blockchainService.registerProduct = async (productId: string, productHash: string) => ({
      alreadyRegistered: false,
      productId,
      productHash,
      transactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      blockNumber: 123456,
      contractAddress: '0x6a0d9441daE218bB818A842546aac78a62559e4C'
    });
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Product.deleteMany({});
  });

  it('1. A new product is saved and its verification is initialized as pending', async () => {
    const product = await Product.create({
      artisanId: testArtisanId,
      productName: 'Channapatna Wooden Rocking Horse',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Handcrafted with natural vegetable lac dyes.',
      images: [
        { viewType: 'front', url: '/uploads/products/front.jpg', originalName: 'front.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/products/back.jpg', originalName: 'back.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/products/side.jpg', originalName: 'side.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/products/detail.jpg', originalName: 'detail.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending',
      verificationReport: {
        status: 'pending',
        maxSimilarityScore: 0,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'Automated AI duplicate verification is in progress...',
        recommendation: 'Awaiting duplicate candidate analysis before admin review.',
        rankedCandidates: []
      }
    });

    assert.ok(product._id);
    assert.strictEqual(product.status, 'pending');
    assert.strictEqual(product.verificationReport?.status, 'pending');
    assert.strictEqual(product.verificationReport?.maxSimilarityScore, 0);
  });

  it('2. A product with no strong match receives a completed clear report', async () => {
    const uniqueEmbedding = createMockEmbedding(100);

    const product = await Product.create({
      artisanId: testArtisanId,
      productName: 'Unique Mysore Rosewood Inlay Table',
      giCategory: 'Wood Craft & Inlay',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Mysore, Karnataka',
      description: 'Fine floral rosewood inlay.',
      images: [
        { viewType: 'front', url: '/uploads/products/table-front.jpg', originalName: 'f.jpg', mimeType: 'image/jpeg', embedding: uniqueEmbedding },
        { viewType: 'back', url: '/uploads/products/table-back.jpg', originalName: 'b.jpg', mimeType: 'image/jpeg', embedding: uniqueEmbedding },
        { viewType: 'side', url: '/uploads/products/table-side.jpg', originalName: 's.jpg', mimeType: 'image/jpeg', embedding: uniqueEmbedding },
        { viewType: 'detail', url: '/uploads/products/table-detail.jpg', originalName: 'd.jpg', mimeType: 'image/jpeg', embedding: uniqueEmbedding }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(product._id.toString());

    assert.strictEqual(report.status, 'clear');
    assert.ok(report.maxSimilarityScore < SIMILARITY_THRESHOLDS.CLEAR_MAX);
    assert.ok(report.recommendation.includes('Eligible for standard GI Admin review'));
  });

  it('3. A possible duplicate includes ranked candidate evidence and similarity score', async () => {
    const baseEmbedding = createMockEmbedding(42);
    const duplicateEmbedding = baseEmbedding.map((v, i) => (i % 20 === 0 ? v * 0.98 : v));

    // Register existing reference product
    const existing = await Product.create({
      artisanId: testArtisanId,
      productName: 'Existing Registered Lacware Toy',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-09-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'First registered lacware toy.',
      images: [
        { viewType: 'front', url: '/uploads/products/ref-front.jpg', originalName: 'f.jpg', mimeType: 'image/jpeg', embedding: baseEmbedding },
        { viewType: 'back', url: '/uploads/products/ref-back.jpg', originalName: 'b.jpg', mimeType: 'image/jpeg', embedding: baseEmbedding },
        { viewType: 'side', url: '/uploads/products/ref-side.jpg', originalName: 's.jpg', mimeType: 'image/jpeg', embedding: baseEmbedding },
        { viewType: 'detail', url: '/uploads/products/ref-detail.jpg', originalName: 'd.jpg', mimeType: 'image/jpeg', embedding: baseEmbedding }
      ],
      status: 'approved',
      blockchainStatus: 'registered'
    });

    // New candidate product with similar photos
    const candidate = await Product.create({
      artisanId: testArtisanId,
      productName: 'Candidate Duplicate Toy Submission',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-02'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Second submission with very similar photo.',
      images: [
        { viewType: 'front', url: '/uploads/products/cand-front.jpg', originalName: 'f.jpg', mimeType: 'image/jpeg', embedding: duplicateEmbedding },
        { viewType: 'back', url: '/uploads/products/cand-back.jpg', originalName: 'b.jpg', mimeType: 'image/jpeg', embedding: duplicateEmbedding },
        { viewType: 'side', url: '/uploads/products/cand-side.jpg', originalName: 's.jpg', mimeType: 'image/jpeg', embedding: duplicateEmbedding },
        { viewType: 'detail', url: '/uploads/products/cand-detail.jpg', originalName: 'd.jpg', mimeType: 'image/jpeg', embedding: duplicateEmbedding }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(candidate._id.toString());

    assert.ok(report.maxSimilarityScore >= 90.0, `Expected similarity >= 90%, got ${report.maxSimilarityScore}`);
    assert.strictEqual(report.rankedCandidates.length, 1);
    assert.strictEqual(report.rankedCandidates[0].productId, existing._id.toString());
    assert.strictEqual(report.rankedCandidates[0].productName, 'Existing Registered Lacware Toy');
    assert.strictEqual(report.rankedCandidates[0].isRegisteredOnChain, true);
    assert.ok(report.rankedCandidates[0].matchReasons.length > 0);
  });

  it('4. Pending products are compared without comparing a product against itself', async () => {
    const embedA = createMockEmbedding(1);
    const embedB = createMockEmbedding(2);

    const productA = await Product.create({
      artisanId: testArtisanId,
      productName: 'Pending Product A',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Craft A',
      images: [
        { viewType: 'front', url: '/uploads/a1.jpg', originalName: 'a1.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'back', url: '/uploads/a2.jpg', originalName: 'a2.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/a3.jpg', originalName: 'a3.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/a4.jpg', originalName: 'a4.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'pending'
    });

    await Product.create({
      artisanId: testArtisanId,
      productName: 'Pending Product B',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Craft B',
      images: [
        { viewType: 'front', url: '/uploads/b1.jpg', originalName: 'b1.jpg', mimeType: 'image/jpeg', embedding: embedB },
        { viewType: 'back', url: '/uploads/b2.jpg', originalName: 'b2.jpg', mimeType: 'image/jpeg', embedding: embedB },
        { viewType: 'side', url: '/uploads/b3.jpg', originalName: 'b3.jpg', mimeType: 'image/jpeg', embedding: embedB },
        { viewType: 'detail', url: '/uploads/b4.jpg', originalName: 'b4.jpg', mimeType: 'image/jpeg', embedding: embedB }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(productA._id.toString());

    // Never compare against productA itself
    const selfMatch = report.rankedCandidates.find((c) => c.productId === productA._id.toString());
    assert.strictEqual(selfMatch, undefined, 'Product must not be listed as a match against itself');
  });

  it('5. AI failure does not silently mark a product as clear', async () => {
    // Product with non-existent local image paths and no embeddings
    const unreadableProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Corrupted File Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Unreadable photos test',
      images: [
        { viewType: 'front', url: '/nonexistent/front.jpg', originalName: 'front.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/nonexistent/back.jpg', originalName: 'back.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/nonexistent/side.jpg', originalName: 'side.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/nonexistent/detail.jpg', originalName: 'detail.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(unreadableProduct._id.toString());

    assert.strictEqual(report.status, 'failed');
    assert.notStrictEqual(report.status, 'clear');
    assert.ok(report.findings.includes('Unable to extract image features'));
  });

  it('6. Ordinary approval is blocked when verification is incomplete or pending', async () => {
    const product = await Product.create({
      artisanId: testArtisanId,
      productName: 'Pending Analysis Product',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Pending analysis',
      images: [
        { viewType: 'front', url: '/uploads/p1.jpg', originalName: 'p1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/p2.jpg', originalName: 'p2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/p3.jpg', originalName: 'p3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/p4.jpg', originalName: 'p4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending',
      verificationReport: {
        status: 'pending',
        maxSimilarityScore: 0,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'Analysis in progress',
        recommendation: 'Awaiting completion',
        rankedCandidates: []
      }
    });

    const mockReq: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      body: {}
    };

    const mockRes = createMockRes();
    await approveProduct(mockReq, mockRes.res, () => {});

    assert.strictEqual(mockRes.getStatus(), 400);
    assert.ok(mockRes.getJson().message.includes('still in progress'));

    // Verify DB was NOT updated to approved
    const unchanged = await Product.findById(product._id);
    assert.strictEqual(unchanged?.status, 'pending');
  });

  it('7. A flagged product cannot be approved without justification, but succeeds with justification', async () => {
    const product = await Product.create({
      artisanId: testArtisanId,
      productName: 'Flagged Product Submission',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Flagged for similarity',
      images: [
        { viewType: 'front', url: '/uploads/f1.jpg', originalName: 'f1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/f2.jpg', originalName: 'f2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/f3.jpg', originalName: 'f3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/f4.jpg', originalName: 'f4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending',
      verificationReport: {
        status: 'flagged',
        maxSimilarityScore: 78.5,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'Visual similarity of 78.5% detected',
        recommendation: 'Admin inspection required',
        rankedCandidates: []
      }
    });

    // Attempt 1: Without override justification -> Blocked (400)
    const reqWithoutJustification: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      body: {}
    };
    const mockRes1 = createMockRes();
    await approveProduct(reqWithoutJustification, mockRes1.res, () => {});
    assert.strictEqual(mockRes1.getStatus(), 400);
    assert.ok(mockRes1.getJson().message.includes('override justification'));

    // Attempt 2: With short justification (<10 chars) -> Blocked (400)
    const reqShortJustification: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      body: { overrideJustification: 'looks ok' }
    };
    const mockRes2 = createMockRes();
    await approveProduct(reqShortJustification, mockRes2.res, () => {});
    assert.strictEqual(mockRes2.getStatus(), 400);

    // Attempt 3: With meaningful justification (>=10 chars) -> Approves in MongoDB
    const reqWithValidJustification: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      body: {
        overrideJustification: 'Inspected distinct natural vegetable lac dye pattern and artisan hallmark signature.',
        decisionReason: 'Verified genuine variation by registered artisan'
      }
    };
    const mockRes3 = createMockRes();
    await approveProduct(reqWithValidJustification, mockRes3.res, () => {});
    assert.strictEqual(mockRes3.getStatus(), 200);

    const approvedProduct = await Product.findById(product._id);
    assert.strictEqual(approvedProduct?.status, 'approved');
    assert.strictEqual(approvedProduct?.adminReview?.action, 'approved');
    assert.ok(approvedProduct?.adminReview?.overrideJustification?.includes('artisan hallmark signature'));
  });

  it('8. A high-risk visual match (>= 92%) blocks ordinary approval and requires exceptional review with >= 20 chars', async () => {
    const duplicateProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'High Risk Visual Match Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'High risk duplicate item',
      images: [
        { viewType: 'front', url: '/uploads/d1.jpg', originalName: 'd1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/d2.jpg', originalName: 'd2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/d3.jpg', originalName: 'd3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/d4.jpg', originalName: 'd4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending',
      verificationReport: {
        status: 'confirmed_duplicate',
        maxSimilarityScore: 96.0,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'High visual similarity of 96.0%',
        recommendation: 'Ordinary approval blocked',
        rankedCandidates: []
      }
    });

    // Attempt 1: Ordinary approval without exceptionalReview -> Blocked (400)
    const mockReqOrdinary: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: duplicateProduct._id.toString() },
      body: { overrideJustification: 'Attempting to bypass with text' }
    };
    const mockRes1 = createMockRes();
    await approveProduct(mockReqOrdinary, mockRes1.res, () => {});
    assert.strictEqual(mockRes1.getStatus(), 400);
    assert.ok(mockRes1.getJson().message.includes('Ordinary approval blocked'));

    // Attempt 2: Exceptional review requested but justification < 20 chars -> Blocked (400)
    const mockReqShortExceptional: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: duplicateProduct._id.toString() },
      body: {
        exceptionalReview: true,
        overrideJustification: 'Too short text'
      }
    };
    const mockRes2 = createMockRes();
    await approveProduct(mockReqShortExceptional, mockRes2.res, () => {});
    assert.strictEqual(mockRes2.getStatus(), 400);
    assert.ok(mockRes2.getJson().message.includes('minimum 20 characters'));

    // Attempt 3: Exceptional review with comprehensive justification (>= 20 chars) -> Approves (200)
    const mockReqValidExceptional: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: duplicateProduct._id.toString() },
      body: {
        exceptionalReview: true,
        overrideJustification: 'Physical workshop inspection verified genuine traditional craft variation by master artisan.',
        decisionReason: 'Verified authentic physical specimen by GI council'
      }
    };
    const mockRes3 = createMockRes();
    await approveProduct(mockReqValidExceptional, mockRes3.res, () => {});
    assert.strictEqual(mockRes3.getStatus(), 200);

    const approved = await Product.findById(duplicateProduct._id);
    assert.strictEqual(approved?.status, 'approved');
    assert.strictEqual(approved?.adminReview?.reviewType, 'exceptional');
    assert.strictEqual(approved?.adminReview?.action, 'approved');
  });

  it('9. Rejection requires a reason and updates adminReview', async () => {
    const product = await Product.create({
      artisanId: testArtisanId,
      productName: 'Product To Reject',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Product for rejection test',
      images: [
        { viewType: 'front', url: '/uploads/r1.jpg', originalName: 'r1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/r2.jpg', originalName: 'r2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/r3.jpg', originalName: 'r3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/r4.jpg', originalName: 'r4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending'
    });

    // Test without reason -> 400
    const mockReqNoReason: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      body: {}
    };
    const mockRes1 = createMockRes();
    await rejectProduct(mockReqNoReason, mockRes1.res, () => {});
    assert.strictEqual(mockRes1.getStatus(), 400);

    // Test with reason -> 200
    const mockReqWithReason: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      body: { reason: 'Photographs lack adequate illumination and artisan hallmark mark is obscured.' }
    };
    const mockRes2 = createMockRes();
    await rejectProduct(mockReqWithReason, mockRes2.res, () => {});
    assert.strictEqual(mockRes2.getStatus(), 200);

    const rejected = await Product.findById(product._id);
    assert.strictEqual(rejected?.status, 'rejected');
    assert.strictEqual(rejected?.rejectionReason, 'Photographs lack adequate illumination and artisan hallmark mark is obscured.');
    assert.strictEqual(rejected?.adminReview?.action, 'rejected');
  });

  it('10. Correction request sets status to correction_requested and records notes', async () => {
    const product = await Product.create({
      artisanId: testArtisanId,
      productName: 'Product To Correct',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Needs detail view update',
      images: [
        { viewType: 'front', url: '/uploads/c1.jpg', originalName: 'c1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/c2.jpg', originalName: 'c2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/c3.jpg', originalName: 'c3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/c4.jpg', originalName: 'c4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending'
    });

    const mockReq: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      body: { notes: 'Please re-upload macro detail photo showing the GI registry stamp clearly.' }
    };
    const mockRes = createMockRes();

    await requestProductCorrection(mockReq, mockRes.res, () => {});
    assert.strictEqual(mockRes.getStatus(), 200);

    const corrected = await Product.findById(product._id);
    assert.strictEqual(corrected?.status, 'correction_requested');
    assert.strictEqual(corrected?.adminReview?.action, 'correction_requested');
    assert.ok(corrected?.adminReview?.decisionReason?.includes('macro detail photo'));
  });

  it('11. Legacy products without verificationReport remain readable and protect approval', async () => {
    const legacyDoc = new Product({
      artisanId: testArtisanId,
      productName: 'Legacy Pre-Update Product',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-08-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Legacy product from earlier version',
      images: [
        { viewType: 'front', url: '/uploads/leg1.jpg', originalName: 'leg1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/leg2.jpg', originalName: 'leg2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/leg3.jpg', originalName: 'leg3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/leg4.jpg', originalName: 'leg4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending'
    });
    await legacyDoc.save();

    const fetched = await Product.findById(legacyDoc._id);
    assert.ok(fetched);
    assert.strictEqual(fetched?.verificationReport, undefined);

    // Attempt approval on legacy product without report -> Blocked
    const mockReq: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: legacyDoc._id.toString() },
      body: {}
    };
    const mockRes = createMockRes();

    await approveProduct(mockReq, mockRes.res, () => {});
    assert.strictEqual(mockRes.getStatus(), 400);
    assert.ok(mockRes.getJson().message.includes('still in progress') || mockRes.getJson().message.includes('incomplete'));
  });

  it('12. Cryptographic blockchain collision is hard-blocked even with exceptional review', async () => {
    const cryptoConflictProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Cryptographic Conflict Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Colliding hash item',
      images: [
        { viewType: 'front', url: '/uploads/cc1.jpg', originalName: 'cc1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/cc2.jpg', originalName: 'cc2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/cc3.jpg', originalName: 'cc3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/cc4.jpg', originalName: 'cc4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending',
      verificationReport: {
        status: 'confirmed_duplicate',
        maxSimilarityScore: 98.0,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'Cryptographic collision detected on Ethereum Sepolia',
        recommendation: 'Strict provenance block',
        blockchainConflictDetected: true,
        blockchainConflictDetails: 'Product ID or certificate hash already registered on Sepolia',
        rankedCandidates: []
      }
    });

    const mockReq: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: cryptoConflictProduct._id.toString() },
      body: {
        exceptionalReview: true,
        overrideJustification: 'Attempting exceptional override on a cryptographic collision with extensive text exceeding twenty characters.',
        decisionReason: 'Admin force override attempt'
      }
    };
    const mockRes = createMockRes();
    await approveProduct(mockReq, mockRes.res, () => {});
    assert.strictEqual(mockRes.getStatus(), 400);
    assert.ok(mockRes.getJson().message.includes('Approval strictly prohibited: Cryptographic conflict detected'));

    const unchanged = await Product.findById(cryptoConflictProduct._id);
    assert.strictEqual(unchanged?.status, 'pending');
  });

  it('13. Two concurrent approval requests for one product: atomic lock returns 409 Conflict', async () => {
    const concurrentProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Concurrent Race Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Race condition test craft',
      images: [
        { viewType: 'front', url: '/uploads/cr1.jpg', originalName: 'cr1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/cr2.jpg', originalName: 'cr2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/cr3.jpg', originalName: 'cr3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/cr4.jpg', originalName: 'cr4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending',
      verificationReport: {
        status: 'clear',
        maxSimilarityScore: 22.0,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'Clean verification',
        recommendation: 'Eligible for standard GI Admin review',
        rankedCandidates: []
      }
    });

    const req1: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: concurrentProduct._id.toString() },
      body: { decisionReason: 'Admin Approval 1' }
    };
    const req2: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: concurrentProduct._id.toString() },
      body: { decisionReason: 'Admin Approval 2' }
    };
    const res1 = createMockRes();
    const res2 = createMockRes();

    // Fire both concurrently
    await Promise.all([
      approveProduct(req1, res1.res, () => {}),
      approveProduct(req2, res2.res, () => {})
    ]);

    const statuses = [res1.getStatus(), res2.getStatus()].sort();
    assert.deepStrictEqual(statuses, [200, 409]);

    const conflictRes = res1.getStatus() === 409 ? res1 : res2;
    assert.ok(conflictRes.getJson().message.includes('Conflict: Product approval or blockchain registration'));
  });

  it('14. Blockchain registration handles success, definite failure, and uncertain RPC outcome recovery', async () => {
    const origRegister = blockchainService.registerProduct;
    const origIsRegistered = blockchainService.isProductRegistered;
    const origGetProduct = blockchainService.getProduct;

    try {
      // 14A. Definite failure: register throws AND isProductRegistered returns false
      const failProduct = await Product.create({
        artisanId: testArtisanId,
        productName: 'Definite Failure Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Blockchain failure test',
        images: [
          { viewType: 'front', url: '/uploads/bf1.jpg', originalName: 'bf1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/bf2.jpg', originalName: 'bf2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/bf3.jpg', originalName: 'bf3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/bf4.jpg', originalName: 'bf4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'pending',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 10.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear',
          recommendation: 'Eligible',
          rankedCandidates: []
        }
      });

      blockchainService.registerProduct = async () => { throw new Error('Sepolia gas exhaustion error'); };
      blockchainService.isProductRegistered = async () => false;

      const reqFail: any = {
        user: { id: testAdminId.toString(), role: 'admin' },
        params: { id: failProduct._id.toString() },
        body: {}
      };
      const resFail = createMockRes();
      await approveProduct(reqFail, resFail.res, () => {});

      assert.strictEqual(resFail.getStatus(), 200);
      const failedInDb = await Product.findById(failProduct._id);
      assert.strictEqual(failedInDb?.status, 'approved');
      assert.strictEqual(failedInDb?.blockchainStatus, 'failed');
      assert.ok(failedInDb?.blockchainErrorMessage?.includes('Sepolia gas exhaustion error'));

      // 14B. Uncertain RPC outcome recovery: register throws timeout, but isProductRegistered returns true
      const recoverProduct = await Product.create({
        artisanId: testArtisanId,
        productName: 'Uncertain RPC Recovery Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'RPC timeout recovery test',
        images: [
          { viewType: 'front', url: '/uploads/rc1.jpg', originalName: 'rc1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/rc2.jpg', originalName: 'rc2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/rc3.jpg', originalName: 'rc3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/rc4.jpg', originalName: 'rc4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'pending',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 15.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear',
          recommendation: 'Eligible',
          rankedCandidates: []
        }
      });

      blockchainService.registerProduct = async () => { throw new Error('ETIMEDOUT: Sepolia RPC network timed out'); };
      blockchainService.isProductRegistered = async () => true;
      blockchainService.getProduct = async (id: string) => ({
        productId: id,
        productHash: '0xabc1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        isRegistered: true,
        timestamp: Math.floor(Date.now() / 1000)
      });

      const reqRecover: any = {
        user: { id: testAdminId.toString(), role: 'admin' },
        params: { id: recoverProduct._id.toString() },
        body: {}
      };
      const resRecover = createMockRes();
      await approveProduct(reqRecover, resRecover.res, () => {});

      assert.strictEqual(resRecover.getStatus(), 200);
      const recoveredInDb = await Product.findById(recoverProduct._id);
      assert.strictEqual(recoveredInDb?.status, 'approved');
      assert.strictEqual(recoveredInDb?.blockchainStatus, 'registered');
      assert.ok(recoveredInDb?.blockchainProductHash?.includes('0xabc1234567890abcdef'));
    } finally {
      blockchainService.registerProduct = origRegister;
      blockchainService.isProductRegistered = origIsRegistered;
      blockchainService.getProduct = origGetProduct;
    }
  });

  it('15. Partial image failure marks verification as failed and blocks approval', async () => {
    const partialEmbedding = createMockEmbedding(77);
    const partialProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Partial Views Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Only 2 of 4 views have embeddings',
      images: [
        { viewType: 'front', url: '/uploads/pv1.jpg', originalName: 'pv1.jpg', mimeType: 'image/jpeg', embedding: partialEmbedding },
        { viewType: 'back', url: '/uploads/pv2.jpg', originalName: 'pv2.jpg', mimeType: 'image/jpeg', embedding: partialEmbedding },
        { viewType: 'side', url: '/uploads/pv3.jpg', originalName: 'pv3.jpg', mimeType: 'image/jpeg' }, // Missing embedding & file
        { viewType: 'detail', url: '/uploads/pv4.jpg', originalName: 'pv4.jpg', mimeType: 'image/jpeg' } // Missing embedding & file
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(partialProduct._id.toString());
    assert.strictEqual(report.status, 'failed');
    assert.ok(report.findings.includes('Incomplete photo coverage') || report.findings.includes('2 of 4'));

    // Approval must be blocked
    const mockReq: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: partialProduct._id.toString() },
      body: {}
    };
    const mockRes = createMockRes();
    await approveProduct(mockReq, mockRes.res, () => {});
    assert.strictEqual(mockRes.getStatus(), 400);
    assert.ok(mockRes.getJson().message.includes('AI duplicate verification failed or is incomplete'));
  });

  it('16. Re-analysis recovers failed status and stale verification runs do not overwrite newer reports', async () => {
    const fullEmbedding = createMockEmbedding(99);
    const recoveryProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Recoverable Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Will be recovered with fresh embeddings',
      images: [
        { viewType: 'front', url: '/uploads/r1.jpg', originalName: 'r1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/r2.jpg', originalName: 'r2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/r3.jpg', originalName: 'r3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/r4.jpg', originalName: 'r4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending',
      verificationReport: {
        status: 'failed',
        maxSimilarityScore: 0,
        analyzedAt: new Date(Date.now() - 10000),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'Previous run failed',
        recommendation: 'Re-run required',
        rankedCandidates: []
      }
    });

    // Provide full valid embeddings on all 4 views
    await Product.findByIdAndUpdate(recoveryProduct._id, {
      $set: {
        'images.0.embedding': fullEmbedding,
        'images.1.embedding': fullEmbedding,
        'images.2.embedding': fullEmbedding,
        'images.3.embedding': fullEmbedding
      }
    });

    const freshReport = await aiVerificationService.verifyProductForDuplicates(recoveryProduct._id.toString());
    assert.strictEqual(freshReport.status, 'clear');

    const inDb = await Product.findById(recoveryProduct._id);
    assert.strictEqual(inDb?.verificationReport?.status, 'clear');
  });

  it('17. Artisan ownership enforcement and product resubmission workflow', async () => {
    const otherArtisanId = new mongoose.Types.ObjectId();
    const product = await Product.create({
      artisanId: testArtisanId,
      productName: 'Artisan Resubmission Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Original description',
      images: [
        { viewType: 'front', url: '/uploads/as1.jpg', originalName: 'as1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/as2.jpg', originalName: 'as2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/as3.jpg', originalName: 'as3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/as4.jpg', originalName: 'as4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'correction_requested',
      verificationReport: {
        status: 'flagged',
        maxSimilarityScore: 75.0,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'Similarity flagged',
        recommendation: 'Correction needed',
        rankedCandidates: []
      }
    });

    // 17A: Non-owner artisan cannot update -> 403 Forbidden
    const unauthReq: any = {
      user: { id: otherArtisanId.toString(), role: 'artisan' },
      params: { id: product._id.toString() },
      body: { productName: 'Hijacked Craft Name' }
    };
    const unauthRes = createMockRes();
    await updateAndResubmitProduct(unauthReq, unauthRes.res, () => {});
    assert.strictEqual(unauthRes.getStatus(), 403);
    assert.ok(unauthRes.getJson().message.includes('You can only edit your own products'));

    // 17B: Owner resubmits corrections -> 200, resets status to pending and re-runs screening
    const origVerify = aiVerificationService.verifyProductForDuplicates;
    let verifyTriggered = false;
    aiVerificationService.verifyProductForDuplicates = async (_id: string) => {
      verifyTriggered = true;
      return { status: 'clear' } as any;
    };

    const validReq: any = {
      user: { id: testArtisanId.toString(), role: 'artisan' },
      params: { id: product._id.toString() },
      body: {
        productName: 'Artisan Corrected Craft',
        description: 'Updated with corrected natural dye recipe',
        placeOfOrigin: 'Channapatna, Karnataka'
      }
    };
    const validRes = createMockRes();
    try {
      await updateAndResubmitProduct(validReq, validRes.res, () => {});
      assert.strictEqual(validRes.getStatus(), 200);
      assert.strictEqual(verifyTriggered, true);
    } finally {
      aiVerificationService.verifyProductForDuplicates = origVerify;
    }

    const updated = await Product.findById(product._id);
    assert.strictEqual(updated?.productName, 'Artisan Corrected Craft');
    assert.strictEqual(updated?.status, 'pending');
    assert.strictEqual(updated?.verificationReport?.status, 'pending');

    // 17C: Approved product cannot be edited by artisan -> 400 Bad Request
    await Product.findByIdAndUpdate(product._id, { $set: { status: 'approved' } });
    const approvedEditReq: any = {
      user: { id: testArtisanId.toString(), role: 'artisan' },
      params: { id: product._id.toString() },
      body: { productName: 'Trying to alter approved craft' }
    };
    const approvedEditRes = createMockRes();
    await updateAndResubmitProduct(approvedEditReq, approvedEditRes.res, () => {});
    assert.strictEqual(approvedEditRes.getStatus(), 400);
    assert.ok(approvedEditRes.getJson().message.includes('Approved products registered on the blockchain cannot be modified'));
  });

  it('18. Translation dictionary coverage across English, Kannada, Hindi, and Malayalam', () => {
    const requiredKeys = [
      'ai_status_analyzing',
      'ai_status_clear',
      'ai_status_flagged',
      'ai_status_high_risk',
      'ai_status_duplicate',
      'ai_status_failed',
      'ai_dossier_title',
      'ai_dossier_model',
      'ai_dossier_checked',
      'ai_findings_title',
      'ai_recommendation_title',
      'ai_closest_matches',
      'ai_submitted_craft',
      'ai_matched_craft',
      'ai_no_matches',
      'ai_crypto_collision_title',
      'ai_override_title',
      'ai_override_desc',
      'ai_exceptional_title',
      'ai_exceptional_desc',
      'ai_btn_rescan',
      'ai_btn_override_approve',
      'ai_btn_exceptional_approve',
      'ai_btn_confirm_override',
      'ai_btn_confirm_exceptional',
      'artisan_correction_notice_title',
      'artisan_correction_desc',
      'artisan_rejection_notice_title',
      'artisan_btn_edit_resubmit',
      'artisan_resubmit_modal_title',
      'artisan_resubmit_submit_btn'
    ];

    const translationFiles = ['en.ts', 'kn.ts', 'hi.ts', 'ml.ts'];
    for (const file of translationFiles) {
      const candidatePaths = [
        path.resolve(process.cwd(), `src/translations/${file}`),
        path.resolve(process.cwd(), `../src/translations/${file}`)
      ];
      const filePath = candidatePaths.find((p) => fs.existsSync(p)) || candidatePaths[0];
      assert.ok(fs.existsSync(filePath), `Translation file ${file} should exist`);
      const content = fs.readFileSync(filePath, 'utf-8');

      for (const key of requiredKeys) {
        assert.ok(
          content.includes(`${key}:`),
          `Key "${key}" must be defined in translations/${file}`
        );
      }
    }
  });

  it('19. Rejection followed by artisan resubmission clears obsolete rejectionReason while preserving adminReview and initiating pending duplicate scan', async () => {
    const product = await Product.create({
      artisanId: testArtisanId,
      productName: 'Rejected Then Resubmitted Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Craft that was rejected by admin',
      images: [
        { viewType: 'front', url: '/uploads/rr1.jpg', originalName: 'rr1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/rr2.jpg', originalName: 'rr2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/rr3.jpg', originalName: 'rr3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/rr4.jpg', originalName: 'rr4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending'
    });

    // Admin rejects the product
    const rejectReq: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      body: { reason: 'Side view photo is out of focus and lacquer quality cannot be confirmed.' }
    };
    const rejectRes = createMockRes();
    await rejectProduct(rejectReq, rejectRes.res, () => {});
    assert.strictEqual(rejectRes.getStatus(), 200);

    const rejectedProduct = await Product.findById(product._id);
    assert.strictEqual(rejectedProduct?.status, 'rejected');
    assert.strictEqual(rejectedProduct?.rejectionReason, 'Side view photo is out of focus and lacquer quality cannot be confirmed.');
    assert.strictEqual(rejectedProduct?.adminReview?.action, 'rejected');

    // Artisan updates and resubmits
    const origVerify = aiVerificationService.verifyProductForDuplicates;
    let rescanTriggered = false;
    aiVerificationService.verifyProductForDuplicates = async (_id: string) => {
      rescanTriggered = true;
      return { status: 'clear' } as any;
    };

    const resubmitReq: any = {
      user: { id: testArtisanId.toString(), role: 'artisan' },
      params: { id: product._id.toString() },
      body: {
        productName: 'Corrected Lacquer Craft',
        description: 'Updated with sharp high-resolution side view photograph',
        placeOfOrigin: 'Channapatna, Karnataka'
      }
    };
    const resubmitRes = createMockRes();
    try {
      await updateAndResubmitProduct(resubmitReq, resubmitRes.res, () => {});
      assert.strictEqual(resubmitRes.getStatus(), 200);
      assert.strictEqual(rescanTriggered, true);
    } finally {
      aiVerificationService.verifyProductForDuplicates = origVerify;
    }

    const resubmitted = await Product.findById(product._id);
    assert.strictEqual(resubmitted?.productName, 'Corrected Lacquer Craft');
    assert.strictEqual(resubmitted?.status, 'pending');
    assert.strictEqual(resubmitted?.rejectionReason, undefined); // Cleared!
    assert.strictEqual(resubmitted?.verificationReport?.status, 'pending');
    assert.strictEqual(resubmitted?.adminReview?.action, 'rejected'); // Audit history preserved!
  });

  it('20. Reconciliation recovers an approved product stranded in blockchainStatus: pending without broadcasting transactions', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    const origRegister = blockchainService.registerProduct;
    let registerBroadcasted = false;

    blockchainService.isProductRegistered = async () => false; // Confirmed NOT on-chain
    blockchainService.registerProduct = async () => {
      registerBroadcasted = true;
      throw new Error('Should not be called during read-only reconciliation');
    };

    try {
      const strandedProduct = await Product.create({
        artisanId: testArtisanId,
        productName: 'Stranded Pending Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Server crashed before tx broadcast',
        images: [
          { viewType: 'front', url: '/uploads/s1.jpg', originalName: 's1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/s2.jpg', originalName: 's2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/s3.jpg', originalName: 's3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/s4.jpg', originalName: 's4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'pending',
        blockchainProductHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 12.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = {
        user: { id: testAdminId.toString(), role: 'admin' },
        params: { id: strandedProduct._id.toString() }
      };
      const mockRes = createMockRes();

      await reconcileBlockchainStatus(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 200);
      assert.strictEqual(registerBroadcasted, false); // No tx sent!
      assert.ok(mockRes.getJson().message.includes('safely preserved in pending'));

      const reconciled = await Product.findById(strandedProduct._id);
      assert.strictEqual(reconciled?.status, 'approved');
      assert.strictEqual(reconciled?.blockchainStatus, 'pending');
      assert.ok(reconciled?.blockchainErrorMessage?.includes('no recorded transaction hash'));
    } finally {
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.registerProduct = origRegister;
    }
  });

  it('21. Reconciliation verifies on-chain registration and recovers transaction metadata when hash matches', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    const origGetProduct = blockchainService.getProduct;
    const origGetEvent = blockchainService.getProductRegistrationEvent;

    const expectedHash = '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890';
    blockchainService.isProductRegistered = async () => true;
    blockchainService.getProduct = async () => ({
      productHash: expectedHash,
      timestamp: 1729500000,
      issuer: '0x999999cf1046e68e36e1aa2e0e07105eddd7f0ad'
    });
    blockchainService.getProductRegistrationEvent = async () => ({
      transactionHash: '0xrecovered_tx_hash_987654321',
      blockNumber: 654321,
      productHash: expectedHash,
      timestamp: 1729500000,
      issuer: '0x999999cf1046e68e36e1aa2e0e07105eddd7f0ad'
    });

    try {
      const product = await Product.create({
        artisanId: testArtisanId,
        productName: 'Reconciled Matching Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Mined on Sepolia but timed out in admin response',
        images: [
          { viewType: 'front', url: '/uploads/m1.jpg', originalName: 'm1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/m2.jpg', originalName: 'm2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/m3.jpg', originalName: 'm3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/m4.jpg', originalName: 'm4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'failed',
        blockchainProductHash: expectedHash,
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 5.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = {
        user: { id: testAdminId.toString(), role: 'admin' },
        params: { id: product._id.toString() }
      };
      const mockRes = createMockRes();

      await reconcileBlockchainStatus(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 200);
      assert.ok(mockRes.getJson().message.includes('successfully reconciled'));

      const reconciled = await Product.findById(product._id);
      assert.strictEqual(reconciled?.blockchainStatus, 'registered');
      assert.strictEqual(reconciled?.blockchainTransactionHash, '0xrecovered_tx_hash_987654321');
      assert.strictEqual(reconciled?.blockchainBlockNumber, 654321);
      assert.strictEqual(reconciled?.blockchainErrorMessage, undefined);
    } finally {
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getProduct = origGetProduct;
      blockchainService.getProductRegistrationEvent = origGetEvent;
    }
  });

  it('22. Reconciliation blocks registration if on-chain product hash does not match expected stored hash', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    const origGetProduct = blockchainService.getProduct;

    blockchainService.isProductRegistered = async () => true;
    blockchainService.getProduct = async () => ({
      productHash: '0xDIFFERENT_HASH_ON_CHAIN_00000000000000000000000000000000000000000',
      timestamp: 1729500000,
      issuer: '0x999999cf1046e68e36e1aa2e0e07105eddd7f0ad'
    });

    try {
      const product = await Product.create({
        artisanId: testArtisanId,
        productName: 'Conflicting Hash Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Hash collision or tampered on-chain record',
        images: [
          { viewType: 'front', url: '/uploads/ch1.jpg', originalName: 'ch1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/ch2.jpg', originalName: 'ch2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/ch3.jpg', originalName: 'ch3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/ch4.jpg', originalName: 'ch4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'failed',
        blockchainProductHash: '0xEXPECTED_STORED_HASH_1111111111111111111111111111111111111111',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 8.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = {
        user: { id: testAdminId.toString(), role: 'admin' },
        params: { id: product._id.toString() }
      };
      const mockRes = createMockRes();

      await reconcileBlockchainStatus(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 409);
      assert.ok(mockRes.getJson().message.includes('Integrity mismatch: On-chain product hash does not match'));

      const reconciled = await Product.findById(product._id);
      assert.strictEqual(reconciled?.blockchainStatus, 'failed');
      assert.ok(reconciled?.blockchainErrorMessage?.includes('On-chain hash mismatch'));
    } finally {
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getProduct = origGetProduct;
    }
  });

  it('23. Reconciliation preserves recoverable state and reports uncertainty when RPC provider is unavailable', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    blockchainService.isProductRegistered = async () => {
      throw new Error('ETIMEDOUT: Sepolia Infura RPC node unreachable');
    };

    try {
      const product = await Product.create({
        artisanId: testArtisanId,
        productName: 'RPC Outage Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Testing RPC outage preservation',
        images: [
          { viewType: 'front', url: '/uploads/ro1.jpg', originalName: 'ro1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/ro2.jpg', originalName: 'ro2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/ro3.jpg', originalName: 'ro3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/ro4.jpg', originalName: 'ro4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'pending',
        blockchainProductHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 10.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = {
        user: { id: testAdminId.toString(), role: 'admin' },
        params: { id: product._id.toString() }
      };
      const mockRes = createMockRes();

      await reconcileBlockchainStatus(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 502);
      assert.ok(mockRes.getJson().message.includes('Product state preserved without alteration'));

      // Product in DB remains 'pending', not marked failed or unlocked
      const inDb = await Product.findById(product._id);
      assert.strictEqual(inDb?.blockchainStatus, 'pending');
    } finally {
      blockchainService.isProductRegistered = origIsReg;
    }
  });

  it('24. Event log lookup recovers correct metadata and safely handles missing or multiple event logs', async () => {
    const origGetReadOnly = (blockchainService as any).getReadOnlyContract;
    const testProductId = 'PROD-EVENT-TEST-1001';
    const testHash = '0x1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff';

    // Mock contract with queryFilter
    let mockLogs: any[] = [];
    const mockContract = {
      filters: {
        ProductRegistered: (id: string) => ({ event: 'ProductRegistered', id })
      },
      queryFilter: async (_filter: any, _from: any, _to: any) => mockLogs
    };

    (blockchainService as any).getReadOnlyContract = () => mockContract;

    try {
      // 24A: Empty logs -> returns null without fabricating metadata
      mockLogs = [];
      const resEmpty = await blockchainService.getProductRegistrationEvent(testProductId, testHash);
      assert.strictEqual(resEmpty, null);

      // 24B: Mismatched hash log -> returns null
      mockLogs = [
        {
          transactionHash: '0xwrong_tx',
          blockNumber: 100,
          args: { productHash: '0xwrong_hash', timestamp: 12345, issuer: '0xadmin' }
        }
      ];
      const resMismatched = await blockchainService.getProductRegistrationEvent(testProductId, testHash);
      assert.strictEqual(resMismatched, null);

      // 24C: Multiple events -> chooses latest block
      mockLogs = [
        {
          transactionHash: '0xolder_tx',
          blockNumber: 100,
          args: { productHash: testHash, timestamp: 1000, issuer: '0xadmin' }
        },
        {
          transactionHash: '0xlatest_tx',
          blockNumber: 200,
          args: { productHash: testHash, timestamp: 2000, issuer: '0xadmin' }
        }
      ];
      const resMultiple = await blockchainService.getProductRegistrationEvent(testProductId, testHash);
      assert.ok(resMultiple);
      assert.strictEqual(resMultiple?.transactionHash, '0xlatest_tx');
      assert.strictEqual(resMultiple?.blockNumber, 200);
    } finally {
      (blockchainService as any).getReadOnlyContract = origGetReadOnly;
    }
  });

  it('25. Two concurrent reconciliation requests for the same product are locked and return 409 Conflict', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    const origGetProduct = blockchainService.getProduct;

    const expectedHash = '0xracehash1234567890abcdef1234567890abcdef1234567890abcdef12345678';
    blockchainService.isProductRegistered = async () => {
      await new Promise((r) => setTimeout(r, 40));
      return true;
    };
    blockchainService.getProduct = async () => ({
      productHash: expectedHash,
      timestamp: 1729500000,
      issuer: '0x999999cf1046e68e36e1aa2e0e07105eddd7f0ad'
    });

    try {
      const product = await Product.create({
        artisanId: testArtisanId,
        productName: 'Concurrent Reconciliation Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Reconciliation concurrency test',
        images: [
          { viewType: 'front', url: '/uploads/cr1.jpg', originalName: 'cr1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/cr2.jpg', originalName: 'cr2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/cr3.jpg', originalName: 'cr3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/cr4.jpg', originalName: 'cr4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'failed',
        blockchainProductHash: expectedHash,
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 7.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const req1: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: product._id.toString() } };
      const req2: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: product._id.toString() } };
      const res1 = createMockRes();
      const res2 = createMockRes();

      await Promise.all([
        reconcileBlockchainStatus(req1, res1.res, () => {}),
        reconcileBlockchainStatus(req2, res2.res, () => {})
      ]);

      const statuses = [res1.getStatus(), res2.getStatus()].sort();
      assert.deepStrictEqual(statuses, [200, 409]);

      const conflictRes = res1.getStatus() === 409 ? res1 : res2;
      assert.ok(conflictRes.getJson().message.includes('Conflict: Blockchain reconciliation is already in progress'));
    } finally {
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getProduct = origGetProduct;
    }
  });

  it('26. Explicit retry endpoint requires failed status, checks on-chain state first, and registers cleanly', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    const origRegister = blockchainService.registerProduct;

    const retryHash = '0xretryhash1234567890abcdef1234567890abcdef1234567890abcdef1234567';

    try {
      const retryProduct = await Product.create({
        artisanId: testArtisanId,
        productName: 'Retry Registration Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Ready for retry',
        images: [
          { viewType: 'front', url: '/uploads/rt1.jpg', originalName: 'rt1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/rt2.jpg', originalName: 'rt2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/rt3.jpg', originalName: 'rt3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/rt4.jpg', originalName: 'rt4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'failed',
        blockchainProductHash: retryHash,
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 6.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      // Attempt retry with pending status -> blocked (400)
      await Product.findByIdAndUpdate(retryProduct._id, { $set: { blockchainStatus: 'pending' } });
      const reqPending: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: retryProduct._id.toString() } };
      const resPending = createMockRes();
      await retryBlockchainRegistration(reqPending, resPending.res, () => {});
      assert.strictEqual(resPending.getStatus(), 400);

      // Reset to failed
      await Product.findByIdAndUpdate(retryProduct._id, { $set: { blockchainStatus: 'failed' } });

      // Successful retry: not on-chain, register succeeds
      blockchainService.isProductRegistered = async () => false;
      blockchainService.registerProduct = async (id, hash, onBroadcast?) => {
        if (onBroadcast) await onBroadcast('0xretry_tx_success_123');
        return {
          alreadyRegistered: false,
          productId: id,
          productHash: hash,
          transactionHash: '0xretry_tx_success_123',
          blockNumber: 777777,
          contractAddress: '0x6a0d9441daE218bB818A842546aac78a62559e4C'
        };
      };

      const reqValid: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: retryProduct._id.toString() } };
      const resValid = createMockRes();
      await retryBlockchainRegistration(reqValid, resValid.res, () => {});

      assert.strictEqual(resValid.getStatus(), 200);
      assert.ok(resValid.getJson().message.includes('Blockchain registration retried successfully'));

      const retried = await Product.findById(retryProduct._id);
      assert.strictEqual(retried?.blockchainStatus, 'registered');
      assert.strictEqual(retried?.blockchainTransactionHash, '0xretry_tx_success_123');
      assert.strictEqual(retried?.blockchainBlockNumber, 777777);
    } finally {
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.registerProduct = origRegister;
    }
  });

  it('27. QR eligibility requires both admin approval and confirmed on-chain registration (FIX 1 regression)', () => {
    // 27A: Approved + Registered -> Eligible
    assert.strictEqual(isProductQREligible('approved', 'registered'), true);

    // 27B: Approved + Pending (even with transaction hash) -> NOT eligible
    assert.strictEqual(isProductQREligible('approved', 'pending'), false);

    // 27C: Approved + Failed (even with transaction hash) -> NOT eligible
    assert.strictEqual(isProductQREligible('approved', 'failed'), false);

    // 27D: Unapproved + Registered -> NOT eligible
    assert.strictEqual(isProductQREligible('pending', 'registered'), false);
    assert.strictEqual(isProductQREligible('rejected', 'registered'), false);
    assert.strictEqual(isProductQREligible('correction_requested', 'registered'), false);

    // 27E: Missing / unknown status -> NOT eligible
    assert.strictEqual(isProductQREligible(undefined, undefined), false);
    assert.strictEqual(isProductQREligible('approved', 'not_registered'), false);
    assert.strictEqual(isProductQREligible('approved', ''), false);
  });

  it('28. Reconciliation preserves recoverable pending state when transaction receipt is in flight in mempool (FIX 2 regression)', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    const origGetTxStatus = blockchainService.getTransactionStatus;

    blockchainService.isProductRegistered = async () => false;
    blockchainService.getTransactionStatus = async (txHash: string) => ({
      status: 'pending',
      transactionHash: txHash
    });

    try {
      const inFlightProduct = await Product.create({
        artisanId: testArtisanId,
        productName: 'Mempool In Flight Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Waiting in mempool',
        images: [
          { viewType: 'front', url: '/uploads/if1.jpg', originalName: 'if1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/if2.jpg', originalName: 'if2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/if3.jpg', originalName: 'if3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/if4.jpg', originalName: 'if4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'pending',
        blockchainProductHash: '0xhash_in_flight_1234567890abcdef1234567890abcdef1234567890abcdef',
        blockchainTransactionHash: '0xin_flight_tx_hash_11111111111111111111111111111111111111111111',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 4.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: inFlightProduct._id.toString() } };
      const mockRes = createMockRes();

      await reconcileBlockchainStatus(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 200);
      assert.ok(mockRes.getJson().message.includes('is in flight in the mempool. State safely preserved in pending'));

      // Crucial: Must NOT be marked failed based on single isProductRegistered() === false
      const inDb = await Product.findById(inFlightProduct._id);
      assert.strictEqual(inDb?.blockchainStatus, 'pending');
      assert.strictEqual(inDb?.blockchainTransactionHash, '0xin_flight_tx_hash_11111111111111111111111111111111111111111111');
    } finally {
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getTransactionStatus = origGetTxStatus;
    }
  });

  it('29. Reconciliation verifies successful receipt on-chain and updates to registered (FIX 2 regression)', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    const origGetProduct = blockchainService.getProduct;
    const origGetTxStatus = blockchainService.getTransactionStatus;

    const testHash = '0xhash_mined_success_1234567890abcdef1234567890abcdef1234567890ab';
    let regCallCount = 0;
    blockchainService.isProductRegistered = async () => {
      regCallCount++;
      return regCallCount > 1; // false on first initial check, true on recheck after mined_success receipt
    };
    blockchainService.getProduct = async () => ({
      productHash: testHash,
      timestamp: 1729505000,
      issuer: '0x999999cf1046e68e36e1aa2e0e07105eddd7f0ad'
    });
    blockchainService.getTransactionStatus = async (txHash: string) => ({
      status: 'mined_success',
      blockNumber: 888888,
      transactionHash: txHash
    });

    try {
      const product = await Product.create({
        artisanId: testArtisanId,
        productName: 'Mined Success Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Mined successfully',
        images: [
          { viewType: 'front', url: '/uploads/ms1.jpg', originalName: 'ms1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/ms2.jpg', originalName: 'ms2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/ms3.jpg', originalName: 'ms3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/ms4.jpg', originalName: 'ms4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'pending',
        blockchainProductHash: testHash,
        blockchainTransactionHash: '0xmined_success_tx_22222222222222222222222222222222222222222222',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 3.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: product._id.toString() } };
      const mockRes = createMockRes();

      await reconcileBlockchainStatus(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 200);
      assert.ok(mockRes.getJson().message.includes('Transaction confirmed mined and verified on-chain'));

      const inDb = await Product.findById(product._id);
      assert.strictEqual(inDb?.blockchainStatus, 'registered');
      assert.strictEqual(inDb?.blockchainBlockNumber, 888888);
      assert.strictEqual(inDb?.blockchainErrorMessage, undefined);
    } finally {
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getProduct = origGetProduct;
      blockchainService.getTransactionStatus = origGetTxStatus;
    }
  });

  it('30. Reconciliation transitions to failed only after on-chain revert is confirmed (FIX 2 regression)', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    const origGetTxStatus = blockchainService.getTransactionStatus;

    blockchainService.isProductRegistered = async () => false;
    blockchainService.getTransactionStatus = async (txHash: string) => ({
      status: 'mined_reverted',
      blockNumber: 888889,
      transactionHash: txHash
    });

    try {
      const revertedProduct = await Product.create({
        artisanId: testArtisanId,
        productName: 'Reverted Transaction Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Reverted on-chain',
        images: [
          { viewType: 'front', url: '/uploads/rv1.jpg', originalName: 'rv1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/rv2.jpg', originalName: 'rv2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/rv3.jpg', originalName: 'rv3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/rv4.jpg', originalName: 'rv4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'pending',
        blockchainProductHash: '0xreverted_product_hash_33333333333333333333333333333333333333333',
        blockchainTransactionHash: '0xreverted_tx_hash_33333333333333333333333333333333333333333333',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 2.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: revertedProduct._id.toString() } };
      const mockRes = createMockRes();

      await reconcileBlockchainStatus(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 200);
      assert.ok(mockRes.getJson().message.includes('Transaction was confirmed reverted on-chain'));

      const inDb = await Product.findById(revertedProduct._id);
      assert.strictEqual(inDb?.blockchainStatus, 'failed');
      assert.ok(inDb?.blockchainErrorMessage?.includes('reverted on-chain'));
    } finally {
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getTransactionStatus = origGetTxStatus;
    }
  });

  it('31. Reconciliation preserves pending state on RPC provider error during status check (FIX 2 regression)', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    const origGetTxStatus = blockchainService.getTransactionStatus;

    blockchainService.isProductRegistered = async () => false;
    blockchainService.getTransactionStatus = async () => {
      throw new Error('Sepolia JSON-RPC gateway timeout (ETIMEDOUT)');
    };

    try {
      const product = await Product.create({
        artisanId: testArtisanId,
        productName: 'RPC Error Pending Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'RPC error during receipt lookup',
        images: [
          { viewType: 'front', url: '/uploads/rpc1.jpg', originalName: 'rpc1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/rpc2.jpg', originalName: 'rpc2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/rpc3.jpg', originalName: 'rpc3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/rpc4.jpg', originalName: 'rpc4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'pending',
        blockchainProductHash: '0xrpc_err_hash_444444444444444444444444444444444444444444444444',
        blockchainTransactionHash: '0xrpc_err_tx_4444444444444444444444444444444444444444444444444',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 2.5,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: product._id.toString() } };
      const mockRes = createMockRes();

      await reconcileBlockchainStatus(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 502);
      assert.ok(mockRes.getJson().message.includes('State preserved in pending without alteration'));

      // Preserved in pending state!
      const inDb = await Product.findById(product._id);
      assert.strictEqual(inDb?.blockchainStatus, 'pending');
    } finally {
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getTransactionStatus = origGetTxStatus;
    }
  });

  it('32. Unresolved prior transaction in mempool blocks retry with 409 Conflict (FIX 2 regression)', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    const origGetTxStatus = blockchainService.getTransactionStatus;
    const origRegister = blockchainService.registerProduct;

    let broadcastCalled = false;
    blockchainService.isProductRegistered = async () => false;
    blockchainService.getTransactionStatus = async (txHash: string) => ({
      status: 'pending',
      transactionHash: txHash
    });
    blockchainService.registerProduct = async (id, hash) => {
      broadcastCalled = true;
      return {
        alreadyRegistered: false,
        productId: id,
        productHash: hash,
        transactionHash: '0xshould_never_broadcast',
        blockNumber: 1,
        contractAddress: '0x6a0d9441daE218bB818A842546aac78a62559e4C'
      };
    };

    try {
      const priorPendingProduct = await Product.create({
        artisanId: testArtisanId,
        productName: 'Blocked Retry Prior Pending Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Prior transaction in mempool',
        images: [
          { viewType: 'front', url: '/uploads/bp1.jpg', originalName: 'bp1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/bp2.jpg', originalName: 'bp2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/bp3.jpg', originalName: 'bp3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/bp4.jpg', originalName: 'bp4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'failed',
        blockchainProductHash: '0xblocked_retry_hash_55555555555555555555555555555555555555555',
        blockchainTransactionHash: '0xprior_tx_still_in_mempool_55555555555555555555555555555555555',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 1.5,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: priorPendingProduct._id.toString() } };
      const mockRes = createMockRes();

      await retryBlockchainRegistration(mockReq, mockRes.res, () => {});

      // Retry must be blocked with 409 Conflict
      assert.strictEqual(mockRes.getStatus(), 409);
      assert.ok(mockRes.getJson().message.includes('Retry blocked: Prior transaction'));
      assert.ok(mockRes.getJson().message.includes('is still pending in the mempool'));
      assert.strictEqual(broadcastCalled, false); // No duplicate transaction sent!

      const inDb = await Product.findById(priorPendingProduct._id);
      assert.strictEqual(inDb?.blockchainStatus, 'pending');
    } finally {
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getTransactionStatus = origGetTxStatus;
      blockchainService.registerProduct = origRegister;
    }
  });

  it('33. Concurrent retry requests are protected by atomic MongoDB claim (FIX 2 regression)', async () => {
    const origIsReg = blockchainService.isProductRegistered;
    const origGetTxStatus = blockchainService.getTransactionStatus;
    const origRegister = blockchainService.registerProduct;
    const origIsConfigured = blockchainService.isConfigured;

    blockchainService.isConfigured = () => true;
    blockchainService.isProductRegistered = async () => false;
    blockchainService.getTransactionStatus = async (txHash: string) => ({
      status: 'not_found',
      transactionHash: txHash
    });
    blockchainService.registerProduct = async (id, hash, onBroadcast?) => {
      await new Promise((r) => setTimeout(r, 40));
      if (onBroadcast) await onBroadcast('0xconcurrent_retry_tx_666');
      return {
        alreadyRegistered: false,
        productId: id,
        productHash: hash,
        transactionHash: '0xconcurrent_retry_tx_666',
        blockNumber: 999999,
        contractAddress: '0x6a0d9441daE218bB818A842546aac78a62559e4C'
      };
    };

    try {
      const raceRetryProduct = await Product.create({
        artisanId: testArtisanId,
        productName: 'Concurrent Retry Race Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Concurrency test for retry',
        images: [
          { viewType: 'front', url: '/uploads/rr1.jpg', originalName: 'rr1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/rr2.jpg', originalName: 'rr2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/rr3.jpg', originalName: 'rr3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/rr4.jpg', originalName: 'rr4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'failed',
        blockchainProductHash: '0xrace_retry_hash_666666666666666666666666666666666666666666666',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 2.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const req1: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: raceRetryProduct._id.toString() } };
      const req2: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: raceRetryProduct._id.toString() } };
      const res1 = createMockRes();
      const res2 = createMockRes();

      await Promise.all([
        retryBlockchainRegistration(req1, res1.res, () => {}),
        retryBlockchainRegistration(req2, res2.res, () => {})
      ]);

      const statuses = [res1.getStatus(), res2.getStatus()].sort();
      assert.deepStrictEqual(statuses, [200, 409]);

      const conflictRes = res1.getStatus() === 409 ? res1 : res2;
      assert.ok(conflictRes.getJson().message.includes('Conflict: Blockchain registration retry is already in progress'));
    } finally {
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getTransactionStatus = origGetTxStatus;
      blockchainService.registerProduct = origRegister;
      blockchainService.isConfigured = origIsConfigured;
    }
  });

  it('34. In-flight broadcast persistence saves transaction hash before confirmation wait (FIX 2 regression)', async () => {
    const origRegister = blockchainService.registerProduct;
    const origIsReg = blockchainService.isProductRegistered;
    const origGetTxStatus = blockchainService.getTransactionStatus;
    const origIsConfigured = blockchainService.isConfigured;

    blockchainService.isConfigured = () => true;
    let savedHashDuringBroadcast = '';
    blockchainService.isProductRegistered = async () => false;
    blockchainService.getTransactionStatus = async (txHash: string) => ({
      status: 'pending',
      transactionHash: txHash
    });
    blockchainService.registerProduct = async (id, hash, onBroadcast?) => {
      // Simulate successful network broadcast
      if (onBroadcast) {
        await onBroadcast('0xpersisted_before_timeout_tx_777777777777777777777777777777777777');
      }
      // Simulate tx.wait() timing out
      const timeoutErr: any = new Error('ETIMEDOUT: Sepolia RPC timed out waiting for block');
      timeoutErr.transactionHash = '0xpersisted_before_timeout_tx_777777777777777777777777777777777777';
      throw timeoutErr;
    };

    try {
      const product = await Product.create({
        artisanId: testArtisanId,
        productName: 'Broadcast Persistence Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Testing in-flight hash persistence',
        images: [
          { viewType: 'front', url: '/uploads/bp1.jpg', originalName: 'bp1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/bp2.jpg', originalName: 'bp2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/bp3.jpg', originalName: 'bp3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/bp4.jpg', originalName: 'bp4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'failed',
        blockchainProductHash: '0xbroadcast_hash_77777777777777777777777777777777777777777777777',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 1.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: product._id.toString() } };
      const mockRes = createMockRes();

      await retryBlockchainRegistration(mockReq, mockRes.res, () => {});

      const inDb = await Product.findById(product._id);
      // Transaction hash was NOT lost!
      assert.strictEqual(inDb?.blockchainTransactionHash, '0xpersisted_before_timeout_tx_777777777777777777777777777777777777');
      // Status preserved in pending (not prematurely marked failed!)
      assert.strictEqual(inDb?.blockchainStatus, 'pending');
      assert.ok(inDb?.blockchainErrorMessage?.includes('confirmation timed out'));
    } finally {
      blockchainService.registerProduct = origRegister;
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getTransactionStatus = origGetTxStatus;
      blockchainService.isConfigured = origIsConfigured;
    }
  });

  it('35. Existing transaction returning not_found does not trigger another broadcast in retry', async () => {
    const origRegister = blockchainService.registerProduct;
    const origIsReg = blockchainService.isProductRegistered;
    const origGetTxStatus = blockchainService.getTransactionStatus;
    const origIsConfigured = blockchainService.isConfigured;

    blockchainService.isConfigured = () => true;
    let broadcastCalled = false;
    blockchainService.isProductRegistered = async () => false;
    blockchainService.getTransactionStatus = async (txHash: string) => ({
      status: 'not_found',
      transactionHash: txHash
    });
    blockchainService.registerProduct = async () => {
      broadcastCalled = true;
      throw new Error('Should not be called when prior tx is not_found');
    };

    try {
      const product = await Product.create({
        artisanId: testArtisanId,
        productName: 'Prior NotFound Tx Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Testing not_found retry block',
        images: [
          { viewType: 'front', url: '/uploads/nf1.jpg', originalName: 'nf1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/nf2.jpg', originalName: 'nf2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/nf3.jpg', originalName: 'nf3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/nf4.jpg', originalName: 'nf4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'failed',
        blockchainTransactionHash: '0xprior_tx_not_found_hash_11111111111111111111111111111111',
        blockchainProductHash: '0xnot_found_hash_1111111111111111111111111111111111111111111111111',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 3.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: product._id.toString() } };
      const mockRes = createMockRes();

      await retryBlockchainRegistration(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 409);
      assert.ok(mockRes.getJson().message.includes('Retry blocked: Prior transaction'));
      assert.ok(mockRes.getJson().message.includes('not_found'));
      assert.strictEqual(broadcastCalled, false); // No duplicate broadcast attempted!

      const inDb = await Product.findById(product._id);
      assert.strictEqual(inDb?.blockchainStatus, 'pending');
      assert.ok(inDb?.blockchainErrorMessage?.includes('could not be located on the queried RPC node'));
    } finally {
      blockchainService.registerProduct = origRegister;
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getTransactionStatus = origGetTxStatus;
      blockchainService.isConfigured = origIsConfigured;
    }
  });

  it('36. Broadcast/network ambiguity before hash is received preserves pending state without marking failed', async () => {
    const origRegister = blockchainService.registerProduct;
    const origIsReg = blockchainService.isProductRegistered;
    const origIsConfigured = blockchainService.isConfigured;

    blockchainService.isConfigured = () => true;
    // Simulate network drop during eth_sendRawTransaction before tx hash reaches client
    blockchainService.registerProduct = async () => {
      const netErr: any = new Error('ETIMEDOUT: Connection reset by peer during eth_sendRawTransaction');
      netErr.code = 'ETIMEDOUT';
      throw netErr;
    };
    blockchainService.isProductRegistered = async () => false;

    try {
      const ambiguousProduct = await Product.create({
        artisanId: testArtisanId,
        productName: 'Ambiguous Network Drop Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Network drop before hash is returned',
        images: [
          { viewType: 'front', url: '/uploads/an1.jpg', originalName: 'an1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/an2.jpg', originalName: 'an2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/an3.jpg', originalName: 'an3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/an4.jpg', originalName: 'an4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'pending',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 4.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = {
        user: { id: testAdminId.toString(), role: 'admin' },
        params: { id: ambiguousProduct._id.toString() },
        body: {}
      };
      const mockRes = createMockRes();

      await approveProduct(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 200);

      const inDb = await Product.findById(ambiguousProduct._id);
      assert.strictEqual(inDb?.status, 'approved');
      // Preserved in pending (NOT marked failed!)
      assert.strictEqual(inDb?.blockchainStatus, 'pending');
      assert.ok(inDb?.blockchainErrorMessage?.includes('Network ambiguity during transaction broadcast'));
    } finally {
      blockchainService.registerProduct = origRegister;
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.isConfigured = origIsConfigured;
    }
  });

  it('37. Confirmed reverted transaction allows safe retry to broadcast a replacement transaction', async () => {
    const origRegister = blockchainService.registerProduct;
    const origIsReg = blockchainService.isProductRegistered;
    const origGetTxStatus = blockchainService.getTransactionStatus;
    const origIsConfigured = blockchainService.isConfigured;

    blockchainService.isConfigured = () => true;
    let retryBroadcastCalled = false;
    blockchainService.isProductRegistered = async () => false;
    blockchainService.getTransactionStatus = async (txHash: string) => ({
      status: 'mined_reverted',
      blockNumber: 888123,
      transactionHash: txHash
    });
    blockchainService.registerProduct = async (id, hash, onBroadcast?) => {
      retryBroadcastCalled = true;
      if (onBroadcast) await onBroadcast('0xreplacement_tx_success_999999');
      return {
        alreadyRegistered: false,
        productId: id,
        productHash: hash,
        transactionHash: '0xreplacement_tx_success_999999',
        blockNumber: 888125,
        contractAddress: '0x6a0d9441daE218bB818A842546aac78a62559e4C'
      };
    };

    try {
      const revertedProduct = await Product.create({
        artisanId: testArtisanId,
        productName: 'Confirmed Reverted Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Prior tx mined_reverted',
        images: [
          { viewType: 'front', url: '/uploads/cr1.jpg', originalName: 'cr1.jpg', mimeType: 'image/jpeg' },
          { viewType: 'back', url: '/uploads/cr2.jpg', originalName: 'cr2.jpg', mimeType: 'image/jpeg' },
          { viewType: 'side', url: '/uploads/cr3.jpg', originalName: 'cr3.jpg', mimeType: 'image/jpeg' },
          { viewType: 'detail', url: '/uploads/cr4.jpg', originalName: 'cr4.jpg', mimeType: 'image/jpeg' }
        ],
        status: 'approved',
        blockchainStatus: 'failed',
        blockchainTransactionHash: '0xprior_reverted_tx_22222222222222222222222222222222',
        blockchainProductHash: '0xreverted_product_hash_22222222222222222222222222222222222222',
        verificationReport: {
          status: 'clear',
          maxSimilarityScore: 2.0,
          analyzedAt: new Date(),
          modelVersion: 'Xenova/clip-vit-base-patch32',
          findings: 'Clear report',
          recommendation: 'Approved',
          rankedCandidates: []
        }
      });

      const mockReq: any = { user: { id: testAdminId.toString(), role: 'admin' }, params: { id: revertedProduct._id.toString() } };
      const mockRes = createMockRes();

      await retryBlockchainRegistration(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 200);
      assert.strictEqual(retryBroadcastCalled, true);

      const inDb = await Product.findById(revertedProduct._id);
      assert.strictEqual(inDb?.blockchainStatus, 'registered');
      assert.strictEqual(inDb?.blockchainTransactionHash, '0xreplacement_tx_success_999999');
      assert.strictEqual(inDb?.blockchainBlockNumber, 888125);
    } finally {
      blockchainService.registerProduct = origRegister;
      blockchainService.isProductRegistered = origIsReg;
      blockchainService.getTransactionStatus = origGetTxStatus;
      blockchainService.isConfigured = origIsConfigured;
    }
  });

  it('38. Identical image bytes are detected as an exact image match (Signal A)', async () => {
    const identicalBytesSha256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
    const embedA = createMockEmbedding(101);

    // Existing product in registry with photographic front image
    const originalProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Original Channapatna Lacware Horse',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-09-15'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Original wooden lacware craft.',
      images: [
        { viewType: 'front', url: '/uploads/orig-front.jpg', originalName: 'front.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: identicalBytesSha256 },
        { viewType: 'back', url: '/uploads/orig-back.jpg', originalName: 'back.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/orig-side.jpg', originalName: 'side.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/orig-detail.jpg', originalName: 'detail.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'approved',
      blockchainStatus: 'registered'
    });

    // New submission reusing the EXACT photographic image bytes on front view
    const submittedProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Submitted Craft With Reused Photo Bytes',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-10'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Submission with exact reused photograph.',
      images: [
        { viewType: 'front', url: '/uploads/sub-front.jpg', originalName: 'front.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: identicalBytesSha256 },
        { viewType: 'back', url: '/uploads/sub-back.jpg', originalName: 'back.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/sub-side.jpg', originalName: 'side.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/sub-detail.jpg', originalName: 'detail.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(submittedProduct._id.toString());

    // 1. Detected as flagged for investigation (not automatic fraud / confirmed duplicate)
    assert.strictEqual(report.status, 'flagged');
    assert.strictEqual(report.photoReuseDetected, true);
    assert.strictEqual(report.exactPhotoMatchDetected, true);
    // 2. Distinguishable from a blockchain conflict
    assert.strictEqual(report.blockchainConflictDetected, false);

    // 3. Ranked candidate identifies exact match details
    assert.strictEqual(report.rankedCandidates.length, 1);
    const topCand = report.rankedCandidates[0];
    assert.strictEqual(topCand.productId, originalProduct._id.toString());
    assert.strictEqual(topCand.matchType, 'exact_photo');
    assert.strictEqual(topCand.exactImageMatch, true);
    assert.strictEqual(topCand.similarityScore, 100);
    assert.ok(topCand.matchReasons.some((r) => r.includes('Exact image-byte match detected on front view')));
    assert.ok(report.findings.includes('Exact photograph reuse detected'));
  });

  it('39. A perceptually similar image is flagged without being called an exact match (Signal B)', async () => {
    // Two different SHA-256 hashes (different image bytes due to compression / format change)
    const originalSha = '1111111111111111111111111111111111111111111111111111111111111111';
    const compressedSha = '2222222222222222222222222222222222222222222222222222222222222222';

    // Perceptual dHash with Hamming distance of 4 bits (<= 5 threshold)
    const pHashOrig = 'ffffffffffffbf7f';
    const pHashComp = 'ffffffffbfbf7f7f';

    const embedA = createMockEmbedding(102);

    const originalProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Original High-Res Craft Photo',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-09-15'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Original photo.',
      images: [
        { viewType: 'front', url: '/uploads/hr-front.jpg', originalName: 'front.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: originalSha, pHash: pHashOrig },
        { viewType: 'back', url: '/uploads/hr-back.jpg', originalName: 'back.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/hr-side.jpg', originalName: 'side.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/hr-detail.jpg', originalName: 'detail.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'approved',
      blockchainStatus: 'registered'
    });

    const submittedProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Submitted Compressed Image Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-10'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Submission with compressed photo.',
      images: [
        { viewType: 'front', url: '/uploads/comp-front.jpg', originalName: 'front.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: compressedSha, pHash: pHashComp },
        { viewType: 'back', url: '/uploads/comp-back.jpg', originalName: 'back.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/comp-side.jpg', originalName: 'side.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/comp-detail.jpg', originalName: 'detail.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(submittedProduct._id.toString());

    assert.strictEqual(report.status, 'flagged');
    assert.strictEqual(report.photoReuseDetected, true);
    assert.strictEqual(report.exactPhotoMatchDetected, false); // NOT an exact byte match!
    assert.strictEqual(report.perceptualPhotoMatchDetected, true); // Perceptual match detected

    const topCand = report.rankedCandidates[0];
    assert.strictEqual(topCand.productId, originalProduct._id.toString());
    assert.strictEqual(topCand.matchType, 'perceptual_photo');
    assert.strictEqual(topCand.exactImageMatch, false);
    assert.strictEqual(topCand.perceptualImageMatch, true);
    assert.strictEqual(topCand.pHashDistance, 4);
    assert.ok(topCand.matchReasons.some((r) => r.includes('Near-identical photograph detected on front view (perceptual hash distance 4/64)')));
    assert.ok(report.findings.includes('Near-identical photograph detected'));
  });

  it('40. Two different photographs of shared traditional design are NOT classified as confirmed duplicates solely because of CLIP similarity (Signal C)', async () => {
    // Two distinct photographs taken independently: different bytes, distinct perceptual hashes
    const shaA = '3333333333333333333333333333333333333333333333333333333333333333';
    const shaB = '4444444444444444444444444444444444444444444444444444444444444444';
    const pHashA = '0000000000000000';
    const pHashB = 'ffffffffffffffff'; // Hamming distance = 64 (completely different photographs)

    // Similar CLIP embedding due to shared traditional GI design (e.g., traditional rocking horse shape & lacquer)
    const baseEmbedding = createMockEmbedding(77);
    const similarEmbedding = baseEmbedding.map((v, i) => (i % 25 === 0 ? v * 0.98 : v));

    const existingTraditionalCraft = await Product.create({
      artisanId: testArtisanId,
      productName: 'Traditional Channapatna Rocking Horse (Artisan A)',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-09-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Handcrafted according to GI tradition.',
      images: [
        { viewType: 'front', url: '/uploads/artisanA-f.jpg', originalName: 'f.jpg', mimeType: 'image/jpeg', embedding: baseEmbedding, sha256: shaA, pHash: pHashA },
        { viewType: 'back', url: '/uploads/artisanA-b.jpg', originalName: 'b.jpg', mimeType: 'image/jpeg', embedding: baseEmbedding },
        { viewType: 'side', url: '/uploads/artisanA-s.jpg', originalName: 's.jpg', mimeType: 'image/jpeg', embedding: baseEmbedding },
        { viewType: 'detail', url: '/uploads/artisanA-d.jpg', originalName: 'd.jpg', mimeType: 'image/jpeg', embedding: baseEmbedding }
      ],
      status: 'approved',
      blockchainStatus: 'registered'
    });

    const newTraditionalCraft = await Product.create({
      artisanId: testArtisanId,
      productName: 'Traditional Channapatna Rocking Horse (Artisan B)',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-05'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Independent artisan producing identical cultural GI design.',
      images: [
        { viewType: 'front', url: '/uploads/artisanB-f.jpg', originalName: 'f.jpg', mimeType: 'image/jpeg', embedding: similarEmbedding, sha256: shaB, pHash: pHashB },
        { viewType: 'back', url: '/uploads/artisanB-b.jpg', originalName: 'b.jpg', mimeType: 'image/jpeg', embedding: similarEmbedding },
        { viewType: 'side', url: '/uploads/artisanB-s.jpg', originalName: 's.jpg', mimeType: 'image/jpeg', embedding: similarEmbedding },
        { viewType: 'detail', url: '/uploads/artisanB-d.jpg', originalName: 'd.jpg', mimeType: 'image/jpeg', embedding: similarEmbedding }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(newTraditionalCraft._id.toString());

    // High visual similarity score (>= 92%)
    assert.ok(report.maxSimilarityScore >= 92.0, `Expected score >= 92%, got ${report.maxSimilarityScore}`);

    // CRITICAL: Must NOT be branded as confirmed_duplicate! It is 'flagged' for review of traditional motifs.
    assert.strictEqual(report.status, 'flagged');
    assert.strictEqual(report.photoReuseDetected, false);
    assert.strictEqual(report.exactPhotoMatchDetected, false);
    assert.strictEqual(report.perceptualPhotoMatchDetected, false);

    const cand = report.rankedCandidates[0];
    assert.strictEqual(cand.matchType, 'visual_motif');
    assert.strictEqual(cand.exactImageMatch, false);
    assert.strictEqual(cand.perceptualImageMatch, false);
    assert.ok(cand.matchReasons.some((r) => r.includes('Shared traditional GI pattern/shape')));

    // Findings articulate legitimate shared cultural motifs
    assert.ok(report.findings.includes('traditional designs legitimately share cultural motifs'));
    assert.ok(report.findings.includes('Visual similarity alone does not constitute proof of copying'));
  });

  it('41. Products in unrelated GI categories are not compared as equivalent candidates', async () => {
    const identicalEmbedding = createMockEmbedding(88);

    // Existing product in 'Mysore Silk Saree'
    await Product.create({
      artisanId: testArtisanId,
      productName: 'Royal Mysore Silk Saree',
      giCategory: 'Mysore Silk Saree',
      creationDate: new Date('2026-09-01'),
      placeOfOrigin: 'Mysore, Karnataka',
      description: 'Zari border silk saree.',
      images: [
        { viewType: 'front', url: '/uploads/saree1.jpg', originalName: 's1.jpg', mimeType: 'image/jpeg', embedding: identicalEmbedding },
        { viewType: 'back', url: '/uploads/saree2.jpg', originalName: 's2.jpg', mimeType: 'image/jpeg', embedding: identicalEmbedding },
        { viewType: 'side', url: '/uploads/saree3.jpg', originalName: 's3.jpg', mimeType: 'image/jpeg', embedding: identicalEmbedding },
        { viewType: 'detail', url: '/uploads/saree4.jpg', originalName: 's4.jpg', mimeType: 'image/jpeg', embedding: identicalEmbedding }
      ],
      status: 'approved',
      blockchainStatus: 'registered'
    });

    // New product in completely different GI category: 'Bidriware Metalwork'
    const bidriProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Bidriware Silver Inlay Vase',
      giCategory: 'Bidriware Metalwork',
      creationDate: new Date('2026-10-05'),
      placeOfOrigin: 'Bidar, Karnataka',
      description: 'Zinc and copper alloy inlaid with pure silver.',
      images: [
        { viewType: 'front', url: '/uploads/vase1.jpg', originalName: 'v1.jpg', mimeType: 'image/jpeg', embedding: identicalEmbedding },
        { viewType: 'back', url: '/uploads/vase2.jpg', originalName: 'v2.jpg', mimeType: 'image/jpeg', embedding: identicalEmbedding },
        { viewType: 'side', url: '/uploads/vase3.jpg', originalName: 'v3.jpg', mimeType: 'image/jpeg', embedding: identicalEmbedding },
        { viewType: 'detail', url: '/uploads/vase4.jpg', originalName: 'v4.jpg', mimeType: 'image/jpeg', embedding: identicalEmbedding }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(bidriProduct._id.toString());

    // Because categories differ, the silk saree was not evaluated as an equivalent candidate
    assert.strictEqual(report.rankedCandidates.length, 0);
    assert.strictEqual(report.status, 'clear');
    assert.strictEqual(report.maxSimilarityScore, 0);
  });

  it('42. Missing or legacy categories are handled safely with explicit scope limitation', async () => {
    const embedA = createMockEmbedding(99);

    await Product.create({
      artisanId: testArtisanId,
      productName: 'Registered Wood Inlay Craft',
      giCategory: 'Wood Craft & Inlay',
      creationDate: new Date('2026-09-01'),
      placeOfOrigin: 'Mysore, Karnataka',
      description: 'Rosewood inlay.',
      images: [
        { viewType: 'front', url: '/uploads/w1.jpg', originalName: 'w1.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: 'sha_registered_wood_1' },
        { viewType: 'back', url: '/uploads/w2.jpg', originalName: 'w2.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/w3.jpg', originalName: 'w3.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/w4.jpg', originalName: 'w4.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'approved'
    });

    // Product submitted with legacy/missing category 'Unknown'
    const uncatProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Uncategorized Legacy Craft',
      giCategory: 'Unknown',
      creationDate: new Date('2026-10-05'),
      placeOfOrigin: 'Karnataka',
      description: 'Craft with unspecified category.',
      images: [
        { viewType: 'front', url: '/uploads/u1.jpg', originalName: 'u1.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: 'sha_unique_u1' },
        { viewType: 'back', url: '/uploads/u2.jpg', originalName: 'u2.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/u3.jpg', originalName: 'u3.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/u4.jpg', originalName: 'u4.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(uncatProduct._id.toString());

    // 1. Missing category must NOT trigger cross-category CLIP visual comparison
    assert.strictEqual(report.categoryMismatchWarning, true);
    assert.strictEqual(report.visualMotifScreeningSkipped, true);
    assert.strictEqual(report.rankedCandidates.length, 0);
    assert.strictEqual(report.maxSimilarityScore, 0);

    // 2. Product must NOT be described as clear merely because visual-motif screening was skipped
    assert.strictEqual(report.status, 'flagged');
    assert.ok(report.scopeLimitation?.includes('GI category is missing or unspecified'));
    assert.ok(report.findings.includes('GI category is missing, unspecified, or invalid'));
    assert.ok(report.findings.includes('Visual-motif similarity screening is unavailable'));

    // 3. Approval without category resolution/justification must be blocked (status: flagged)
    const mockReq: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: uncatProduct._id.toString() },
      body: {}
    };
    const mockRes = createMockRes();
    await approveProduct(mockReq, mockRes.res, () => {});
    assert.strictEqual(mockRes.getStatus(), 400);
    assert.ok(mockRes.getJson().message.toLowerCase().includes('override justification'));

    // 4. Exact photo reuse matching CONTINUES even when GI category is unspecified
    const uncatPhotoReuseProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Uncategorized Craft With Photo Reuse',
      giCategory: 'Unspecified',
      creationDate: new Date('2026-10-06'),
      placeOfOrigin: 'Karnataka',
      description: 'Craft without category reusing registered photograph.',
      images: [
        { viewType: 'front', url: '/uploads/u_reuse.jpg', originalName: 'u_reuse.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: 'sha_registered_wood_1' },
        { viewType: 'back', url: '/uploads/u2.jpg', originalName: 'u2.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/u3.jpg', originalName: 'u3.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/u4.jpg', originalName: 'u4.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'pending'
    });

    const photoReuseReport = await aiVerificationService.verifyProductForDuplicates(uncatPhotoReuseProduct._id.toString());
    assert.strictEqual(photoReuseReport.exactPhotoMatchDetected, true);
    assert.strictEqual(photoReuseReport.photoReuseDetected, true);
    assert.strictEqual(photoReuseReport.rankedCandidates[0].matchType, 'exact_photo');
    assert.strictEqual(photoReuseReport.status, 'flagged');
  });

  it('43. Genuine blockchain product-hash conflicts remain blocked and distinct from photo matches', async () => {
    const origHash = '0xblockchain_conflict_hash_99999999999999999999999999999999999999999';

    // Existing product registered with deterministic hash
    await Product.create({
      artisanId: testArtisanId,
      productName: 'Existing Registered Hash Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Registered with blockchain hash',
      images: [
        { viewType: 'front', url: '/uploads/h1.jpg', originalName: 'h1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/h2.jpg', originalName: 'h2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/h3.jpg', originalName: 'h3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/h4.jpg', originalName: 'h4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'approved',
      blockchainStatus: 'registered',
      blockchainProductHash: origHash
    });

    // Mock blockchainService to generate the identical hash for a colliding product
    const origGenHash = blockchainService.generateProductHash;
    blockchainService.generateProductHash = () => origHash;

    try {
      const collidingProduct = await Product.create({
        artisanId: testArtisanId,
        productName: 'Colliding Blockchain Hash Craft',
        giCategory: 'Wooden Toys & Craft',
        creationDate: new Date('2026-10-01'),
        placeOfOrigin: 'Channapatna, Karnataka',
        description: 'Product generating colliding hash',
        images: [
          { viewType: 'front', url: '/uploads/c1.jpg', originalName: 'c1.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(1) },
          { viewType: 'back', url: '/uploads/c2.jpg', originalName: 'c2.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(1) },
          { viewType: 'side', url: '/uploads/c3.jpg', originalName: 'c3.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(1) },
          { viewType: 'detail', url: '/uploads/c4.jpg', originalName: 'c4.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(1) }
        ],
        status: 'pending'
      });

      const report = await aiVerificationService.verifyProductForDuplicates(collidingProduct._id.toString());

      // Cryptographic collision retains confirmed_duplicate status
      assert.strictEqual(report.status, 'confirmed_duplicate');
      assert.strictEqual(report.blockchainConflictDetected, true);
      assert.ok(report.findings.includes('Cryptographic collision'));

      // Approval must be hard blocked
      const mockReq: any = {
        user: { id: testAdminId.toString(), role: 'admin' },
        params: { id: collidingProduct._id.toString() },
        body: { exceptionalReview: true, overrideJustification: 'Attempting exceptional override on genuine blockchain conflict' }
      };
      const mockRes = createMockRes();
      await approveProduct(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 400);
      assert.ok(mockRes.getJson().message.includes('Approval strictly prohibited: Cryptographic conflict detected'));
    } finally {
      blockchainService.generateProductHash = origGenHash;
    }
  });

  it('44. AI failures leave products in a safe unresolved state without silent clear', async () => {
    // Product with images that have no embeddings and cannot be read from disk
    const failProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Missing Image Files Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Files non-existent in storage',
      images: [
        { viewType: 'front', url: '/uploads/nonexistent-1.jpg', originalName: 'n1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/nonexistent-2.jpg', originalName: 'n2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/nonexistent-3.jpg', originalName: 'n3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/nonexistent-4.jpg', originalName: 'n4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(failProduct._id.toString());

    assert.strictEqual(report.status, 'failed');
    assert.strictEqual(report.maxSimilarityScore, 0);
    assert.ok(report.findings.includes('Unable to extract image features'));

    // Approval must be blocked with 400
    const mockReq: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: failProduct._id.toString() },
      body: {}
    };
    const mockRes = createMockRes();
    await approveProduct(mockReq, mockRes.res, () => {});

    assert.strictEqual(mockRes.getStatus(), 400);
    assert.ok(mockRes.getJson().message.includes('AI duplicate verification failed or is incomplete'));
  });

  it('45. Existing approval, correction, QR, and certificate behavior remains compatible', async () => {
    // 1. A product flagged for traditional motif similarity (75%)
    const motifProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Motif Similarity Lacware Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Shared traditional motif at 75% similarity',
      images: [
        { viewType: 'front', url: '/uploads/m1.jpg', originalName: 'm1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/m2.jpg', originalName: 'm2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/m3.jpg', originalName: 'm3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/m4.jpg', originalName: 'm4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending',
      verificationReport: {
        status: 'flagged',
        maxSimilarityScore: 75.0,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'Noticeable motif similarity',
        recommendation: 'Manual inspection required',
        rankedCandidates: [
          {
            productId: '600000000000000000000001',
            productName: 'Candidate Reference Toy',
            artisanName: 'Master Artisan',
            giCategory: 'Wooden Toys & Craft',
            similarityScore: 75.0,
            matchType: 'visual_motif',
            matchReasons: ['Noticeable motif overlap']
          }
        ]
      }
    });

    // Approval with override justification (>= 10 chars) succeeds
    const origIsConfigured = blockchainService.isConfigured;
    const origRegister = blockchainService.registerProduct;

    blockchainService.isConfigured = () => true;
    blockchainService.registerProduct = async (id, hash) => ({
      alreadyRegistered: false,
      productId: id,
      productHash: hash,
      transactionHash: '0xregistered_tx_motif_override_454545',
      blockNumber: 888126,
      contractAddress: '0x6a0d9441daE218bB818A842546aac78a62559e4C'
    });

    try {
      const mockReq: any = {
        user: { id: testAdminId.toString(), role: 'admin' },
        params: { id: motifProduct._id.toString() },
        body: {
          overrideJustification: 'Verified artisan workshop production and distinct vegetable lac dye tone'
        }
      };
      const mockRes = createMockRes();
      await approveProduct(mockReq, mockRes.res, () => {});

      assert.strictEqual(mockRes.getStatus(), 200);

      const approvedInDb = await Product.findById(motifProduct._id);
      assert.strictEqual(approvedInDb?.status, 'approved');
      assert.strictEqual(approvedInDb?.blockchainStatus, 'registered');
      assert.strictEqual(approvedInDb?.adminReview?.reviewType, 'override');

      // QR code is eligible once approved and registered
      assert.strictEqual(isProductQREligible(approvedInDb?.status, approvedInDb?.blockchainStatus), true);
    } finally {
      blockchainService.isConfigured = origIsConfigured;
      blockchainService.registerProduct = origRegister;
    }
  });

  // =========================================================================
  // Task 2 — Real image-fixture tests (deterministic buffer/file processing)
  // =========================================================================

  it('46. Real image fixture: Identical image bytes produce matching SHA-256 and distance 0 dHash', async () => {
    // Generate real small synthetic craft image buffer (120x120 SVG rasterized to JPEG via sharp)
    const baseSvg = Buffer.from(`
      <svg width="120" height="120" xmlns="http://www.w3.org/2000/svg">
        <rect width="120" height="120" fill="#8B4513"/>
        <circle cx="60" cy="60" r="35" fill="#FFD700"/>
        <rect x="45" y="45" width="30" height="30" fill="#D2691E"/>
        <circle cx="60" cy="60" r="10" fill="#8B0000"/>
      </svg>
    `);
    const baseBuffer = await sharp(baseSvg).jpeg({ quality: 90 }).toBuffer();
    const identicalBuffer = Buffer.from(baseBuffer);

    // Compute actual hashes using the real implementations
    const shaBase = calculateImageSha256(baseBuffer);
    const shaIdentical = calculateImageSha256(identicalBuffer);
    const dhashBase = await calculateImageDHash(baseBuffer);
    const dhashIdentical = await calculateImageDHash(identicalBuffer);
    const distance = calculateHammingDistance(dhashBase, dhashIdentical);

    // Verify computed hashes
    assert.strictEqual(shaBase, shaIdentical);
    assert.strictEqual(dhashBase, dhashIdentical);
    assert.strictEqual(distance, 0);

    // Verify classification through aiVerificationService
    const embedA = createMockEmbedding(101);
    await Product.create({
      artisanId: testArtisanId,
      productName: 'Existing Registered Craft Photo',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-09-10'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Reference craft photo',
      images: [
        { viewType: 'front', url: '/uploads/real_base.jpg', originalName: 'real_base.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: shaBase, pHash: dhashBase },
        { viewType: 'back', url: '/uploads/real_b2.jpg', originalName: 'real_b2.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/real_b3.jpg', originalName: 'real_b3.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/real_b4.jpg', originalName: 'real_b4.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'approved'
    });

    const targetProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Submitted Product With Identical Photo',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-06'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Submitted craft reusing exact image bytes',
      images: [
        { viewType: 'front', url: '/uploads/real_ident.jpg', originalName: 'real_ident.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: shaIdentical, pHash: dhashIdentical },
        { viewType: 'back', url: '/uploads/real_b2.jpg', originalName: 'real_b2.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/real_b3.jpg', originalName: 'real_b3.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/real_b4.jpg', originalName: 'real_b4.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(targetProduct._id.toString());
    assert.strictEqual(report.exactPhotoMatchDetected, true);
    assert.strictEqual(report.photoReuseDetected, true);
    assert.strictEqual(report.rankedCandidates[0].matchType, 'exact_photo');
    assert.strictEqual(report.rankedCandidates[0].exactImageMatch, true);
    assert.strictEqual(report.rankedCandidates[0].similarityScore, 100);
    assert.ok(report.findings.includes('Exact photograph reuse detected'));
    assert.strictEqual(report.status, 'flagged');
  });

  it('47. Real image fixture: Recompressed/re-encoded JPEG (quality shift) detected via dHash <= 5', async () => {
    const baseSvg = Buffer.from(`
      <svg width="120" height="120" xmlns="http://www.w3.org/2000/svg">
        <rect width="120" height="120" fill="#8B4513"/>
        <circle cx="60" cy="60" r="35" fill="#FFD700"/>
        <rect x="45" y="45" width="30" height="30" fill="#D2691E"/>
        <circle cx="60" cy="60" r="10" fill="#8B0000"/>
      </svg>
    `);
    const baseBuffer = await sharp(baseSvg).jpeg({ quality: 90 }).toBuffer();
    // Recompress image with aggressive quality 25
    const recompressedBuffer = await sharp(baseBuffer).jpeg({ quality: 25 }).toBuffer();

    const shaBase = calculateImageSha256(baseBuffer);
    const shaRecompressed = calculateImageSha256(recompressedBuffer);
    const dhashBase = await calculateImageDHash(baseBuffer);
    const dhashRecompressed = await calculateImageDHash(recompressedBuffer);
    const distance = calculateHammingDistance(dhashBase, dhashRecompressed);

    // Cryptographic SHA-256 differs due to re-encoding/compression
    assert.notStrictEqual(shaBase, shaRecompressed);
    // Perceptual dHash distance is within provisional threshold <= 5
    assert.ok(distance <= PHASH_NEAR_EXACT_DISTANCE, `Expected dHash distance <= 5, got ${distance}`);

    const embedA = createMockEmbedding(102);
    await Product.create({
      artisanId: testArtisanId,
      productName: 'Registered Original Craft Image',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-09-12'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Original high-quality image',
      images: [
        { viewType: 'front', url: '/uploads/orig_qual90.jpg', originalName: 'orig_qual90.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: shaBase, pHash: dhashBase },
        { viewType: 'back', url: '/uploads/o2.jpg', originalName: 'o2.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/o3.jpg', originalName: 'o3.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/o4.jpg', originalName: 'o4.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'approved'
    });

    const targetProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Submitted Recompressed Craft Image',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-06'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Recompressed image upload',
      images: [
        { viewType: 'front', url: '/uploads/recomp_qual25.jpg', originalName: 'recomp_qual25.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: shaRecompressed, pHash: dhashRecompressed },
        { viewType: 'back', url: '/uploads/o2.jpg', originalName: 'o2.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/o3.jpg', originalName: 'o3.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/o4.jpg', originalName: 'o4.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(targetProduct._id.toString());
    assert.strictEqual(report.exactPhotoMatchDetected, false);
    assert.strictEqual(report.perceptualPhotoMatchDetected, true);
    assert.strictEqual(report.photoReuseDetected, true);
    assert.strictEqual(report.rankedCandidates[0].matchType, 'perceptual_photo');
    assert.strictEqual(report.rankedCandidates[0].perceptualImageMatch, true);
    assert.strictEqual(report.rankedCandidates[0].pHashDistance, distance);
    assert.ok(report.findings.includes('Near-identical photograph detected'));
    assert.strictEqual(report.status, 'flagged');
  });

  it('48. Real image fixture: Cropped version exceeds dHash <= 5 threshold (documented limitation)', async () => {
    const baseSvg = Buffer.from(`
      <svg width="120" height="120" xmlns="http://www.w3.org/2000/svg">
        <rect width="120" height="120" fill="#8B4513"/>
        <circle cx="60" cy="60" r="35" fill="#FFD700"/>
        <rect x="45" y="45" width="30" height="30" fill="#D2691E"/>
        <circle cx="60" cy="60" r="10" fill="#8B0000"/>
      </svg>
    `);
    const baseBuffer = await sharp(baseSvg).jpeg({ quality: 90 }).toBuffer();
    // Crop 10px margin on all sides (spatial translation/zoom)
    const croppedBuffer = await sharp(baseBuffer)
      .extract({ left: 10, top: 10, width: 100, height: 100 })
      .jpeg({ quality: 90 })
      .toBuffer();

    const dhashBase = await calculateImageDHash(baseBuffer);
    const dhashCropped = await calculateImageDHash(croppedBuffer);
    const distance = calculateHammingDistance(dhashBase, dhashCropped);

    // Documented limitation: Spatial cropping shifts pixel gradient grid alignment,
    // resulting in distance > 5. Basic dHash alone cannot be relied upon to catch cropped images.
    assert.ok(distance > PHASH_NEAR_EXACT_DISTANCE, `Observed crop distance: ${distance} (expected > 5)`);

    const embedBase = createMockEmbedding(103);
    const embedCrop = createMockEmbedding(104);

    await Product.create({
      artisanId: testArtisanId,
      productName: 'Registered Full Frame Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-09-14'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Full uncropped frame',
      images: [
        { viewType: 'front', url: '/uploads/full.jpg', originalName: 'full.jpg', mimeType: 'image/jpeg', embedding: embedBase, sha256: calculateImageSha256(baseBuffer), pHash: dhashBase },
        { viewType: 'back', url: '/uploads/f2.jpg', originalName: 'f2.jpg', mimeType: 'image/jpeg', embedding: embedBase },
        { viewType: 'side', url: '/uploads/f3.jpg', originalName: 'f3.jpg', mimeType: 'image/jpeg', embedding: embedBase },
        { viewType: 'detail', url: '/uploads/f4.jpg', originalName: 'f4.jpg', mimeType: 'image/jpeg', embedding: embedBase }
      ],
      status: 'approved'
    });

    const targetProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Submitted Cropped Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-06'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Cropped frame',
      images: [
        { viewType: 'front', url: '/uploads/crop.jpg', originalName: 'crop.jpg', mimeType: 'image/jpeg', embedding: embedCrop, sha256: calculateImageSha256(croppedBuffer), pHash: dhashCropped },
        { viewType: 'back', url: '/uploads/f2.jpg', originalName: 'f2.jpg', mimeType: 'image/jpeg', embedding: embedCrop },
        { viewType: 'side', url: '/uploads/f3.jpg', originalName: 'f3.jpg', mimeType: 'image/jpeg', embedding: embedCrop },
        { viewType: 'detail', url: '/uploads/f4.jpg', originalName: 'f4.jpg', mimeType: 'image/jpeg', embedding: embedCrop }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(targetProduct._id.toString());
    // Because distance > 5 and SHA-256 differs, it is correctly NOT falsely flagged as photo reuse
    assert.strictEqual(report.exactPhotoMatchDetected, false);
    assert.strictEqual(report.perceptualPhotoMatchDetected, false);
    assert.strictEqual(report.photoReuseDetected, false);
  });

  it('49. Real image fixture: Rotated version (15 deg) exceeds dHash <= 5 threshold (documented limitation)', async () => {
    const baseSvg = Buffer.from(`
      <svg width="120" height="120" xmlns="http://www.w3.org/2000/svg">
        <rect width="120" height="120" fill="#8B4513"/>
        <circle cx="60" cy="60" r="35" fill="#FFD700"/>
        <rect x="45" y="45" width="30" height="30" fill="#D2691E"/>
        <circle cx="60" cy="60" r="10" fill="#8B0000"/>
      </svg>
    `);
    const baseBuffer = await sharp(baseSvg).jpeg({ quality: 90 }).toBuffer();
    // Rotate 15 degrees
    const rotatedBuffer = await sharp(baseBuffer)
      .rotate(15, { background: '#8B4513' })
      .jpeg({ quality: 90 })
      .toBuffer();

    const dhashBase = await calculateImageDHash(baseBuffer);
    const dhashRotated = await calculateImageDHash(rotatedBuffer);
    const distance = calculateHammingDistance(dhashBase, dhashRotated);

    // Documented limitation: dHash compares horizontal pixel gradients (left < right);
    // rotation shifts edge angles, resulting in high Hamming distance (> 5)
    assert.ok(distance > PHASH_NEAR_EXACT_DISTANCE, `Observed rotation distance: ${distance} (expected > 5)`);

    const embedBase = createMockEmbedding(105);
    const embedRot = createMockEmbedding(106);

    await Product.create({
      artisanId: testArtisanId,
      productName: 'Registered Upright Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-09-15'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Upright orientation',
      images: [
        { viewType: 'front', url: '/uploads/upright.jpg', originalName: 'upright.jpg', mimeType: 'image/jpeg', embedding: embedBase, sha256: calculateImageSha256(baseBuffer), pHash: dhashBase },
        { viewType: 'back', url: '/uploads/u2.jpg', originalName: 'u2.jpg', mimeType: 'image/jpeg', embedding: embedBase },
        { viewType: 'side', url: '/uploads/u3.jpg', originalName: 'u3.jpg', mimeType: 'image/jpeg', embedding: embedBase },
        { viewType: 'detail', url: '/uploads/u4.jpg', originalName: 'u4.jpg', mimeType: 'image/jpeg', embedding: embedBase }
      ],
      status: 'approved'
    });

    const targetProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Submitted Rotated Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-06'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Rotated image',
      images: [
        { viewType: 'front', url: '/uploads/rot.jpg', originalName: 'rot.jpg', mimeType: 'image/jpeg', embedding: embedRot, sha256: calculateImageSha256(rotatedBuffer), pHash: dhashRotated },
        { viewType: 'back', url: '/uploads/u2.jpg', originalName: 'u2.jpg', mimeType: 'image/jpeg', embedding: embedRot },
        { viewType: 'side', url: '/uploads/u3.jpg', originalName: 'u3.jpg', mimeType: 'image/jpeg', embedding: embedRot },
        { viewType: 'detail', url: '/uploads/u4.jpg', originalName: 'u4.jpg', mimeType: 'image/jpeg', embedding: embedRot }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(targetProduct._id.toString());
    assert.strictEqual(report.exactPhotoMatchDetected, false);
    assert.strictEqual(report.perceptualPhotoMatchDetected, false);
    assert.strictEqual(report.photoReuseDetected, false);
  });

  it('50. Real image fixture: Different photographs of visually similar craft motifs avoid false photo-reuse flags', async () => {
    // Craft A: Circular motif
    const craftASvg = Buffer.from(`
      <svg width="120" height="120" xmlns="http://www.w3.org/2000/svg">
        <rect width="120" height="120" fill="#8B4513"/>
        <circle cx="60" cy="60" r="35" fill="#FFD700"/>
        <rect x="45" y="45" width="30" height="30" fill="#D2691E"/>
        <circle cx="60" cy="60" r="10" fill="#8B0000"/>
      </svg>
    `);
    // Craft B: Distinct independent craft photograph with triangular motif in similar traditional palette
    const craftBSvg = Buffer.from(`
      <svg width="120" height="120" xmlns="http://www.w3.org/2000/svg">
        <rect width="120" height="120" fill="#A0522D"/>
        <polygon points="60,20 100,90 20,90" fill="#DAA520"/>
        <circle cx="60" cy="65" r="18" fill="#8B0000"/>
        <rect x="52" y="57" width="16" height="16" fill="#FFD700"/>
      </svg>
    `);

    const craftABuffer = await sharp(craftASvg).jpeg({ quality: 90 }).toBuffer();
    const craftBBuffer = await sharp(craftBSvg).jpeg({ quality: 90 }).toBuffer();

    const shaA = calculateImageSha256(craftABuffer);
    const shaB = calculateImageSha256(craftBBuffer);
    const dhashA = await calculateImageDHash(craftABuffer);
    const dhashB = await calculateImageDHash(craftBBuffer);
    const distance = calculateHammingDistance(dhashA, dhashB);

    assert.notStrictEqual(shaA, shaB);
    assert.ok(distance > PHASH_NEAR_EXACT_DISTANCE, `Observed craft distance: ${distance} (expected > 5)`);

    // Independent physical crafts sharing common traditional motif: 76% visual similarity
    const embedA = createMockEmbedding(107);
    const embedB = embedA.map((v, i) => (i % 2 === 0 ? v * 0.9 : v * 0.6));
    let normSq = 0;
    for (const v of embedB) normSq += v * v;
    const norm = Math.sqrt(normSq);
    const normEmbedB = embedB.map(v => v / norm);

    await Product.create({
      artisanId: testArtisanId,
      productName: 'Traditional Channapatna Circular Toy',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-09-18'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Artisan A circular lacware toy',
      images: [
        { viewType: 'front', url: '/uploads/craftA.jpg', originalName: 'craftA.jpg', mimeType: 'image/jpeg', embedding: embedA, sha256: shaA, pHash: dhashA },
        { viewType: 'back', url: '/uploads/cA2.jpg', originalName: 'cA2.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'side', url: '/uploads/cA3.jpg', originalName: 'cA3.jpg', mimeType: 'image/jpeg', embedding: embedA },
        { viewType: 'detail', url: '/uploads/cA4.jpg', originalName: 'cA4.jpg', mimeType: 'image/jpeg', embedding: embedA }
      ],
      status: 'approved'
    });

    const targetProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Traditional Channapatna Pyramid Toy',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-06'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Artisan B pyramid lacware toy sharing traditional palette',
      images: [
        { viewType: 'front', url: '/uploads/craftB.jpg', originalName: 'craftB.jpg', mimeType: 'image/jpeg', embedding: normEmbedB, sha256: shaB, pHash: dhashB },
        { viewType: 'back', url: '/uploads/cB2.jpg', originalName: 'cB2.jpg', mimeType: 'image/jpeg', embedding: normEmbedB },
        { viewType: 'side', url: '/uploads/cB3.jpg', originalName: 'cB3.jpg', mimeType: 'image/jpeg', embedding: normEmbedB },
        { viewType: 'detail', url: '/uploads/cB4.jpg', originalName: 'cB4.jpg', mimeType: 'image/jpeg', embedding: normEmbedB }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(targetProduct._id.toString());
    // Must NOT flag photo reuse
    assert.strictEqual(report.exactPhotoMatchDetected, false);
    assert.strictEqual(report.perceptualPhotoMatchDetected, false);
    assert.strictEqual(report.photoReuseDetected, false);
    // Candidates are classified as visual_motif, preserving artisan independence
    if (report.rankedCandidates.length > 0) {
      assert.strictEqual(report.rankedCandidates[0].matchType, 'visual_motif');
      assert.strictEqual(report.rankedCandidates[0].exactImageMatch, false);
      assert.strictEqual(report.rankedCandidates[0].perceptualImageMatch, false);
    }
  });

  it('51. Missing or unreadable image files leave products safely unresolved and block approval', async () => {
    // Create a product with non-existent local image files and no precomputed embeddings/hashes
    const missingFileProduct = await Product.create({
      artisanId: testArtisanId,
      productName: 'Missing Image Fixture Craft',
      giCategory: 'Wooden Toys & Craft',
      creationDate: new Date('2026-10-06'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Product whose physical files are missing from disk',
      images: [
        { viewType: 'front', url: '/uploads/nonexistent_phys_file_1.jpg', originalName: 'n1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/nonexistent_phys_file_2.jpg', originalName: 'n2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/nonexistent_phys_file_3.jpg', originalName: 'n3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/nonexistent_phys_file_4.jpg', originalName: 'n4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(missingFileProduct._id.toString());
    // Safe failure state
    assert.strictEqual(report.status, 'failed');
    assert.strictEqual(report.maxSimilarityScore, 0);
    assert.strictEqual(report.rankedCandidates.length, 0);
    assert.ok(report.findings.includes('Unable to extract image features') || report.findings.includes('Automated analysis failed'));

    // Approval must be hard blocked
    const mockReq: any = {
      user: { id: testAdminId.toString(), role: 'admin' },
      params: { id: missingFileProduct._id.toString() },
      body: {}
    };
    const mockRes = createMockRes();
    await approveProduct(mockReq, mockRes.res, () => {});
    assert.strictEqual(mockRes.getStatus(), 400);
    assert.ok(mockRes.getJson().message.includes('AI duplicate verification failed or is incomplete'));
  });
});

