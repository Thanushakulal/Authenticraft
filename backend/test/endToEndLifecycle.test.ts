import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Product, IProduct } from '../src/models/Product.js';
import { Artisan } from '../src/models/Artisan.js';
import { registerArtisan, loginArtisan } from '../src/controllers/authController.js';
import { createProduct, getProductById, updateAndResubmitProduct } from '../src/controllers/productController.js';
import {
  getPendingProducts,
  getAdminProductById,
  approveProduct,
  rejectProduct,
  requestProductCorrection,
  reconcileBlockchainStatus
} from '../src/controllers/adminController.js';
import { verifyProduct } from '../src/controllers/verificationController.js';
import { authenticateToken, authorizeRoles } from '../src/middleware/authMiddleware.js';
import { aiVerificationService, SIMILARITY_THRESHOLDS } from '../src/services/aiVerificationService.js';
import { blockchainService } from '../src/services/blockchainService.js';
import { isProductQREligible } from '../../src/utils/qrHelper.js';

describe('Phase 2.4 — End-to-End Integration and Safety Audit', () => {
  let mongoServer: MongoMemoryServer;

  // Mock response builder that supports chaining res.status().json()
  const createMockRes = () => {
    let statusCode = 200;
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

  // Helper to generate normalized synthetic 512-dim embedding for isolated tests
  const createMockEmbedding = (seed: number): number[] => {
    const raw = new Array(512).fill(0).map((_, i) => Math.sin(seed * (i + 1)));
    let normSq = 0;
    for (let i = 0; i < raw.length; i++) normSq += raw[i] * raw[i];
    const norm = Math.sqrt(normSq) || 1;
    return raw.map((v) => v / norm);
  };

  // Helper to provide 4 valid reference images complying with schema validation
  const create4MockImages = (seed = 1) => [
    { viewType: 'front', url: `/uploads/products/front-${seed}.jpg`, originalName: 'front.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(seed) },
    { viewType: 'back', url: `/uploads/products/back-${seed}.jpg`, originalName: 'back.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(seed) },
    { viewType: 'side', url: `/uploads/products/side-${seed}.jpg`, originalName: 'side.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(seed) },
    { viewType: 'detail', url: `/uploads/products/detail-${seed}.jpg`, originalName: 'detail.jpg', mimeType: 'image/jpeg', embedding: createMockEmbedding(seed) }
  ];

  before(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());

    // Default mock implementation for blockchain service (safe mock avoiding live network calls)
    blockchainService.isConfigured = () => true;
    blockchainService.getStatus = () => ({
      rpcConfigured: true,
      privateKeyConfigured: true,
      contractAddressConfigured: true,
      contractAddress: '0x6a0d9441daE218bB818A842546aac78a62559e4C',
      walletAddress: '0x1111111111111111111111111111111111111111',
      isReady: true
    });
    blockchainService.isProductRegistered = async () => false;
    blockchainService.registerProduct = async (productId: string, productHash: string) => ({
      alreadyRegistered: false,
      productId,
      productHash,
      transactionHash: '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
      blockNumber: 88888,
      contractAddress: '0x6a0d9441daE218bB818A842546aac78a62559e4C'
    });
    blockchainService.getProductHash = async (productId: string) => {
      // Look up product to compute matching hash by default
      const p = await Product.findById(productId);
      if (!p) return '0x0000000000000000000000000000000000000000000000000000000000000000';
      return blockchainService.generateProductHash({
        productId: p._id.toString(),
        artisanId: p.artisanId.toString(),
        giCategory: p.giCategory,
        creationDate: p.creationDate.toISOString().split('T')[0],
        placeOfOrigin: p.placeOfOrigin
      });
    };
  });

  after(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  beforeEach(async () => {
    await Product.deleteMany({});
    await Artisan.deleteMany({});
  });

  // ===========================================================================
  // GROUP 1: The Core 11-Step Product Lifecycle
  // ===========================================================================

  it('Step 1: Artisan registration & login validates credentials and issues JWT token', async () => {
    // 1a. Register artisan
    const regReq: any = {
      body: {
        fullName: 'Babu Master Craftsman',
        email: 'babu@channapatnatoys.in',
        phone: '+919876543210',
        password: 'SecureP@ssw0rd12345!',
        preferredLanguage: 'Kannada'
      }
    };
    const regRes = createMockRes();
    await registerArtisan(regReq, regRes.res, (() => {}) as any);

    assert.strictEqual(regRes.getStatus(), 201);
    const regData = regRes.getJson();
    assert.strictEqual(regData.success, true);
    assert.ok(regData.token);
    assert.strictEqual(regData.artisan.email, 'babu@channapatnatoys.in');
    assert.strictEqual(regData.artisan.role, 'artisan');

    // 1b. Reject duplicate registration with same email
    const dupRes = createMockRes();
    await registerArtisan(regReq, dupRes.res, (() => {}) as any);
    assert.strictEqual(dupRes.getStatus(), 409);
    assert.strictEqual(dupRes.getJson().success, false);

    // 1c. Login artisan with valid credentials
    const loginReq: any = {
      body: {
        email: 'babu@channapatnatoys.in',
        password: 'SecureP@ssw0rd12345!'
      }
    };
    const loginRes = createMockRes();
    await loginArtisan(loginReq, loginRes.res, (() => {}) as any);
    assert.strictEqual(loginRes.getStatus(), 200);
    assert.ok(loginRes.getJson().token);

    // 1d. Login with incorrect password rejected
    const badLoginReq: any = {
      body: {
        email: 'babu@channapatnatoys.in',
        password: 'wrongPassword'
      }
    };
    const badLoginRes = createMockRes();
    await loginArtisan(badLoginReq, badLoginRes.res, (() => {}) as any);
    assert.strictEqual(badLoginRes.getStatus(), 401);
  });

  it('Step 2 & 3: Artisan submits product with required details and 4 image slots; saved as pending', async () => {
    const artisan = await Artisan.create({
      fullName: 'Babu Craftsman',
      email: 'babu@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummyHash',
      role: 'artisan',
      isApproved: true
    });

    // 2a. Reject submission with fewer than 4 views
    const incompleteReq: any = {
      user: { id: artisan._id.toString(), role: 'artisan' },
      body: {
        productName: 'Channapatna Wooden Toy Car',
        giCategory: 'Channapatna Toys & Dolls',
        creationDate: '2026-10-15',
        placeOfOrigin: 'Channapatna, Ramanagara, Karnataka',
        description: 'Made with Wrightia tinctoria and natural lac.'
      },
      files: {
        front: [{ filename: 'front.jpg', originalname: 'f.jpg', mimetype: 'image/jpeg' }]
        // Missing back, side, detail
      }
    };
    const incompleteRes = createMockRes();
    await createProduct(incompleteReq, incompleteRes.res, (() => {}) as any);
    assert.strictEqual(incompleteRes.getStatus(), 400);
    assert.ok(incompleteRes.getJson().message.includes('Fewer than 4 required product view images'));

    // 2b. Submit with all 4 required views
    const validReq: any = {
      user: { id: artisan._id.toString(), role: 'artisan' },
      body: {
        productName: 'Channapatna Wooden Toy Car',
        giCategory: 'Channapatna Toys & Dolls',
        creationDate: '2026-10-15',
        placeOfOrigin: 'Channapatna, Ramanagara, Karnataka',
        description: 'Handcrafted lathe-turned toy car made with Wrightia tinctoria wood and natural vegetable lac dyes.'
      },
      files: {
        front: [{ filename: 'car-front.jpg', originalname: 'front.jpg', mimetype: 'image/jpeg' }],
        back: [{ filename: 'car-back.jpg', originalname: 'back.jpg', mimetype: 'image/jpeg' }],
        side: [{ filename: 'car-side.jpg', originalname: 'side.jpg', mimetype: 'image/jpeg' }],
        detail: [{ filename: 'car-detail.jpg', originalname: 'detail.jpg', mimetype: 'image/jpeg' }]
      },
      protocol: 'http',
      get: () => 'localhost:5000'
    };
    const validRes = createMockRes();
    await createProduct(validReq, validRes.res, (() => {}) as any);

    assert.strictEqual(validRes.getStatus(), 201);
    const prodData = validRes.getJson().product;
    assert.strictEqual(prodData.productName, 'Channapatna Wooden Toy Car');
    assert.strictEqual(prodData.status, 'pending');
    assert.strictEqual(prodData.verificationStatus, 'Pending');
    assert.strictEqual(prodData.images.length, 4);

    // Verify persisted record in MongoDB
    const persisted = await Product.findById(prodData.id);
    assert.ok(persisted);
    assert.strictEqual(persisted?.status, 'pending');
    assert.strictEqual(persisted?.blockchainStatus || 'not_registered', 'not_registered');
    assert.strictEqual(persisted?.verificationReport?.status, 'pending');
  });

  it('Step 4: AI duplicate screening & GI evidence evaluation runs deterministically', async () => {
    const artisan = await Artisan.create({
      fullName: 'Babu Master Craftsman',
      email: 'babu4@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    const uniqueEmbedding = createMockEmbedding(101);
    const product = await Product.create({
      artisanId: artisan._id,
      productName: 'Channapatna Lathe-Turned Stacking Ring',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2026-10-10'),
      placeOfOrigin: 'Channapatna, Ramanagara, Karnataka',
      description: 'Traditional lathe-turned wooden stacking ring colored with Wrightia tinctoria and natural lac.',
      images: [
        { viewType: 'front', url: '/uploads/products/ring-f.jpg', originalName: 'f.jpg', mimeType: 'image/jpeg', embedding: uniqueEmbedding },
        { viewType: 'back', url: '/uploads/products/ring-b.jpg', originalName: 'b.jpg', mimeType: 'image/jpeg', embedding: uniqueEmbedding },
        { viewType: 'side', url: '/uploads/products/ring-s.jpg', originalName: 's.jpg', mimeType: 'image/jpeg', embedding: uniqueEmbedding },
        { viewType: 'detail', url: '/uploads/products/ring-d.jpg', originalName: 'd.jpg', mimeType: 'image/jpeg', embedding: uniqueEmbedding }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(product._id.toString());

    assert.strictEqual(report.status, 'clear');
    assert.ok(report.maxSimilarityScore < SIMILARITY_THRESHOLDS.CLEAR_MAX);
    assert.strictEqual(report.blockchainConflictDetected, false);

    // Verify statutory evidence dossier is generated
    assert.ok(report.evidenceReport);
    assert.strictEqual(report.evidenceReport?.catalogVersion, '1.0.0');
    assert.strictEqual(report.evidenceReport?.matchedCraftOfficialName, 'Channapatna Toys & Dolls');
    assert.ok(report.evidenceReport?.evidenceItems.length >= 7);

    // Verify statutory recognition and geographical eligibility are verified
    const catItem = report.evidenceReport?.evidenceItems.find((e) => e.evidenceType === 'gi_statutory_status');
    assert.strictEqual(catItem?.outcome, 'verified_valid');

    const geoItem = report.evidenceReport?.evidenceItems.find((e) => e.evidenceType === 'geographic_eligibility');
    assert.strictEqual(geoItem?.outcome, 'verified_valid');
  });

  it('Step 5: Product appears in Admin Dashboard with structured evidence report', async () => {
    const admin = await Artisan.create({
      fullName: 'Chief Inspector',
      email: 'admin5@authenticraft.org',
      phone: '+919876543200',
      passwordHash: 'dummy',
      role: 'admin',
      isApproved: true
    });

    const artisan = await Artisan.create({
      fullName: 'Gopal Artisan',
      email: 'gopal@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    const product = await Product.create({
      artisanId: artisan._id,
      productName: 'Channapatna Balancing Acrobat',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Ramanagara, Karnataka',
      description: 'Natural lacware acrobat.',
      images: create4MockImages(55),
      status: 'pending'
    });

    await aiVerificationService.verifyProductForDuplicates(product._id.toString());

    // 5a. Admin requests pending queue
    const queueReq: any = {
      user: { id: admin._id.toString(), role: 'admin' },
      protocol: 'http',
      get: () => 'localhost:5000'
    };
    const queueRes = createMockRes();
    await getPendingProducts(queueReq, queueRes.res, (() => {}) as any);

    assert.strictEqual(queueRes.getStatus(), 200);
    const products = queueRes.getJson().products;
    assert.strictEqual(products.length, 1);
    assert.strictEqual(products[0].productId, product._id.toString());
    assert.strictEqual(products[0].artisanName, 'Gopal Artisan');
    assert.ok(products[0].verificationReport?.evidenceReport);

    // 5b. Admin inspects individual product by ID
    const detailReq: any = {
      user: { id: admin._id.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      protocol: 'http',
      get: () => 'localhost:5000'
    };
    const detailRes = createMockRes();
    await getAdminProductById(detailReq, detailRes.res, (() => {}) as any);
    assert.strictEqual(detailRes.getStatus(), 200);
    assert.strictEqual(detailRes.getJson().product.productName, 'Channapatna Balancing Acrobat');
  });

  it('Step 6: Admin requests corrections when necessary and sets status to correction_requested', async () => {
    const admin = await Artisan.create({
      fullName: 'GI Auditor',
      email: 'auditor6@authenticraft.org',
      phone: '+919876543200',
      passwordHash: 'dummy',
      role: 'admin',
      isApproved: true
    });

    const artisan = await Artisan.create({
      fullName: 'Ravi Artisan',
      email: 'ravi6@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    const product = await Product.create({
      artisanId: artisan._id,
      productName: 'Channapatna Puppet',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Bangalore, Karnataka', // Needs clarification
      description: 'Wooden puppet.',
      images: create4MockImages(66),
      status: 'pending'
    });

    const corrReq: any = {
      user: { id: admin._id.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      body: { notes: 'Please provide exact workshop location in Channapatna taluk and upload remaining 3 reference views.' },
      protocol: 'http',
      get: () => 'localhost:5000'
    };
    const corrRes = createMockRes();
    await requestProductCorrection(corrReq, corrRes.res, (() => {}) as any);

    assert.strictEqual(corrRes.getStatus(), 200);
    const updated = await Product.findById(product._id);
    assert.strictEqual(updated?.status, 'correction_requested');
    assert.strictEqual(updated?.rejectionReason, 'Please provide exact workshop location in Channapatna taluk and upload remaining 3 reference views.');
    assert.strictEqual(updated?.adminReview?.action, 'correction_requested');

    // QR code must NOT be eligible
    assert.strictEqual(isProductQREligible(updated?.status, updated?.blockchainStatus), false);
  });

  it('Step 7: Artisan resubmits updated information, resetting status to pending for re-verification', async () => {
    const artisan = await Artisan.create({
      fullName: 'Ravi Artisan',
      email: 'ravi7@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    const product = await Product.create({
      artisanId: artisan._id,
      productName: 'Channapatna Puppet',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Bangalore, Karnataka',
      description: 'Wooden puppet.',
      images: create4MockImages(77),
      status: 'correction_requested',
      rejectionReason: 'Please clarify workshop location in Channapatna.'
    });

    // Artisan updates place of origin and description
    const resubmitReq: any = {
      user: { id: artisan._id.toString(), role: 'artisan' },
      params: { id: product._id.toString() },
      body: {
        placeOfOrigin: 'Channapatna, Ramanagara, Karnataka',
        description: 'Traditional handcrafted puppet made in Channapatna using Wrightia tinctoria wood and natural lac.'
      },
      protocol: 'http',
      get: () => 'localhost:5000'
    };
    const resubmitRes = createMockRes();
    await updateAndResubmitProduct(resubmitReq, resubmitRes.res, (() => {}) as any);

    assert.strictEqual(resubmitRes.getStatus(), 200);
    const updated = await Product.findById(product._id);
    assert.strictEqual(updated?.status, 'pending');
    assert.strictEqual(updated?.placeOfOrigin, 'Channapatna, Ramanagara, Karnataka');
    assert.strictEqual(updated?.verificationReport?.status, 'pending');

    // Approved products cannot be edited
    updated!.status = 'approved';
    await updated!.save();

    const editApprovedRes = createMockRes();
    await updateAndResubmitProduct(resubmitReq, editApprovedRes.res, (() => {}) as any);
    assert.strictEqual(editApprovedRes.getStatus(), 400);
    assert.ok(editApprovedRes.getJson().message.includes('Approved products registered on the blockchain cannot be modified'));
  });

  it('Step 8: Admin approval safeguards prevent incorrect approval on failed, collision, or unanalyzed states', async () => {
    const admin = await Artisan.create({
      fullName: 'Senior GI Officer',
      email: 'admin8@authenticraft.org',
      phone: '+919876543200',
      passwordHash: 'dummy',
      role: 'admin',
      isApproved: true
    });

    const artisan = await Artisan.create({
      fullName: 'Suresh Craftsman',
      email: 'suresh8@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    // 8a. Block approval when verification is still pending
    const pendingProd = await Product.create({
      artisanId: artisan._id,
      productName: 'Pending Test Craft',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Ramanagara, Karnataka',
      description: 'Craft in progress.',
      images: create4MockImages(88),
      status: 'pending',
      verificationReport: {
        status: 'pending',
        maxSimilarityScore: 0,
        analyzedAt: new Date(),
        modelVersion: 'CLIP',
        findings: 'Analysis in progress',
        recommendation: 'Wait',
        rankedCandidates: []
      }
    });

    const appPendingRes = createMockRes();
    await approveProduct(
      { user: { id: admin._id.toString(), role: 'admin' }, params: { id: pendingProd._id.toString() }, body: {} } as any,
      appPendingRes.res,
      (() => {}) as any
    );
    assert.strictEqual(appPendingRes.getStatus(), 400);
    assert.ok(appPendingRes.getJson().message.includes('AI duplicate verification is still in progress'));

    // 8b. Block approval when verification failed
    pendingProd.verificationReport!.status = 'failed';
    await pendingProd.save();

    const appFailedRes = createMockRes();
    await approveProduct(
      { user: { id: admin._id.toString(), role: 'admin' }, params: { id: pendingProd._id.toString() }, body: {} } as any,
      appFailedRes.res,
      (() => {}) as any
    );
    assert.strictEqual(appFailedRes.getStatus(), 400);
    assert.ok(appFailedRes.getJson().message.includes('AI duplicate verification failed or is incomplete'));

    // 8c. Block approval when cryptographic blockchain conflict is detected
    pendingProd.verificationReport!.status = 'confirmed_duplicate';
    pendingProd.verificationReport!.blockchainConflictDetected = true;
    pendingProd.verificationReport!.blockchainConflictDetails = 'Product ID already registered on Sepolia';
    await pendingProd.save();

    const appConflictRes = createMockRes();
    await approveProduct(
      { user: { id: admin._id.toString(), role: 'admin' }, params: { id: pendingProd._id.toString() }, body: {} } as any,
      appConflictRes.res,
      (() => {}) as any
    );
    assert.strictEqual(appConflictRes.getStatus(), 400);
    assert.ok(appConflictRes.getJson().message.includes('Cryptographic conflict detected'));

    // 8d. Block approval when visual similarity is high (>=92%) without exceptional review
    pendingProd.verificationReport!.blockchainConflictDetected = false;
    pendingProd.verificationReport!.maxSimilarityScore = 93.5;
    pendingProd.verificationReport!.status = 'flagged';
    await pendingProd.save();

    const appHighRiskRes = createMockRes();
    await approveProduct(
      { user: { id: admin._id.toString(), role: 'admin' }, params: { id: pendingProd._id.toString() }, body: {} } as any,
      appHighRiskRes.res,
      (() => {}) as any
    );
    assert.strictEqual(appHighRiskRes.getStatus(), 400);
    assert.ok(appHighRiskRes.getJson().message.includes('Ordinary approval blocked'));

    // 8e. Exceptional review with short justification (<20 chars) rejected
    const appShortJustRes = createMockRes();
    await approveProduct(
      {
        user: { id: admin._id.toString(), role: 'admin' },
        params: { id: pendingProd._id.toString() },
        body: { exceptionalReview: true, overrideJustification: 'Too short' }
      } as any,
      appShortJustRes.res,
      (() => {}) as any
    );
    assert.strictEqual(appShortJustRes.getStatus(), 400);
    assert.ok(appShortJustRes.getJson().message.includes('minimum 20 characters'));
  });

  it('Step 9: Eligible product proceeds through blockchain registration workflow on approval', async () => {
    const admin = await Artisan.create({
      fullName: 'GI Registrar',
      email: 'registrar9@authenticraft.org',
      phone: '+919876543200',
      passwordHash: 'dummy',
      role: 'admin',
      isApproved: true
    });

    const artisan = await Artisan.create({
      fullName: 'Babu Master Craftsman',
      email: 'babu9@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    const product = await Product.create({
      artisanId: artisan._id,
      productName: 'Channapatna Lacquer Spinning Top',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2026-10-12'),
      placeOfOrigin: 'Channapatna, Ramanagara, Karnataka',
      description: 'Lathe-turned wooden top colored with Wrightia tinctoria and natural lac.',
      images: create4MockImages(201),
      status: 'pending',
      verificationReport: {
        status: 'clear',
        maxSimilarityScore: 12.4,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'No duplicate candidates detected.',
        recommendation: 'Eligible for standard GI Admin review.',
        rankedCandidates: [],
        blockchainConflictDetected: false
      }
    });

    // Admin approves eligible product
    const appReq: any = {
      user: { id: admin._id.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      body: { decisionReason: 'Statutory GI origin and material compliance verified.' },
      protocol: 'http',
      get: () => 'localhost:5000'
    };
    const appRes = createMockRes();
    await approveProduct(appReq, appRes.res, (() => {}) as any);

    assert.strictEqual(appRes.getStatus(), 200);
    const approvedProduct = await Product.findById(product._id);
    assert.strictEqual(approvedProduct?.status, 'approved');
    assert.strictEqual(approvedProduct?.blockchainStatus, 'registered');
    assert.ok(approvedProduct?.blockchainProductHash);
    assert.strictEqual(approvedProduct?.blockchainTransactionHash, '0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890');
    assert.strictEqual(approvedProduct?.blockchainBlockNumber, 88888);
  });

  it('Step 10: QR code eligibility is strictly enforced ONLY when approved AND registered on chain', () => {
    // 1. Pending verification
    assert.strictEqual(isProductQREligible('pending', 'not_registered'), false);
    assert.strictEqual(isProductQREligible('pending', 'registered'), false);

    // 2. Correction requested
    assert.strictEqual(isProductQREligible('correction_requested', 'not_registered'), false);

    // 3. Rejected
    assert.strictEqual(isProductQREligible('rejected', 'not_registered'), false);
    assert.strictEqual(isProductQREligible('rejected', 'registered'), false);

    // 4. Approved but blockchain registration is not complete
    assert.strictEqual(isProductQREligible('approved', 'not_registered'), false);
    assert.strictEqual(isProductQREligible('approved', 'pending'), false);
    assert.strictEqual(isProductQREligible('approved', 'failed'), false);
    assert.strictEqual(isProductQREligible('approved', ''), false);
    assert.strictEqual(isProductQREligible('approved', undefined), false);

    // 5. Approved AND registered on blockchain: THE ONLY ELIGIBLE COMBINATION!
    assert.strictEqual(isProductQREligible('approved', 'registered'), true);
    assert.strictEqual(isProductQREligible('APPROVED', 'REGISTERED'), true);
    assert.strictEqual(isProductQREligible('  approved  ', '  registered  '), true);
  });

  it('Step 11: Public buyer verification correctly identifies authentic, unapproved, and tampered products', async () => {
    const artisan = await Artisan.create({
      fullName: 'Master Babu',
      email: 'babu11@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    // 11a. Unknown product ID returns 404
    const notFoundReq: any = {
      params: { productId: new mongoose.Types.ObjectId().toString() },
      protocol: 'http',
      get: () => 'localhost:5000'
    };
    const notFoundRes = createMockRes();
    await verifyProduct(notFoundReq, notFoundRes.res, (() => {}) as any);
    assert.strictEqual(notFoundRes.getStatus(), 404);
    assert.strictEqual(notFoundRes.getJson().status, 'not_found');

    // 11b. Unapproved product returns status: 'not_verified'
    const pendingProd = await Product.create({
      artisanId: artisan._id,
      productName: 'Unapproved Craft',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Pending craft.',
      images: create4MockImages(111),
      status: 'pending'
    });

    const pendingVerifyRes = createMockRes();
    await verifyProduct(
      { params: { productId: pendingProd._id.toString() }, protocol: 'http', get: () => 'localhost:5000' } as any,
      pendingVerifyRes.res,
      (() => {}) as any
    );
    assert.strictEqual(pendingVerifyRes.getStatus(), 200);
    assert.strictEqual(pendingVerifyRes.getJson().status, 'not_verified');

    // 11c. Approved and registered authentic product returns status: 'authentic' with hashMatch: true
    const creationDateStr = '2026-10-15';
    const authenticProd = await Product.create({
      artisanId: artisan._id,
      productName: 'Authentic Channapatna Rocking Horse',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date(creationDateStr),
      placeOfOrigin: 'Channapatna, Ramanagara, Karnataka',
      description: 'Authentic GI craft.',
      images: create4MockImages(112),
      status: 'approved',
      blockchainStatus: 'registered',
      blockchainTransactionHash: '0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
      blockchainContractAddress: '0x6a0d9441daE218bB818A842546aac78a62559e4C'
    });

    const expectedHash = blockchainService.generateProductHash({
      productId: authenticProd._id.toString(),
      artisanId: artisan._id.toString(),
      giCategory: authenticProd.giCategory,
      creationDate: creationDateStr,
      placeOfOrigin: authenticProd.placeOfOrigin
    });
    authenticProd.blockchainProductHash = expectedHash;
    await authenticProd.save();

    // Mock on-chain lookup to return true and the registered hash
    blockchainService.isProductRegistered = async (pId: string) => pId === authenticProd._id.toString();
    blockchainService.getProductHash = async () => expectedHash;

    const authVerifyRes = createMockRes();
    await verifyProduct(
      { params: { productId: authenticProd._id.toString() }, protocol: 'http', get: () => 'localhost:5000' } as any,
      authVerifyRes.res,
      (() => {}) as any
    );
    assert.strictEqual(authVerifyRes.getStatus(), 200);
    assert.strictEqual(authVerifyRes.getJson().status, 'authentic');
    assert.strictEqual(authVerifyRes.getJson().blockchain.hashMatch, true);
    assert.strictEqual(authVerifyRes.getJson().blockchain.registered, true);

    // 11d. Tampered product details in MongoDB trigger hash mismatch and return status: 'suspicious'
    authenticProd.placeOfOrigin = 'Forged Location, Elsewhere';
    await authenticProd.save();

    const tamperedVerifyRes = createMockRes();
    await verifyProduct(
      { params: { productId: authenticProd._id.toString() }, protocol: 'http', get: () => 'localhost:5000' } as any,
      tamperedVerifyRes.res,
      (() => {}) as any
    );
    assert.strictEqual(tamperedVerifyRes.getStatus(), 200);
    assert.strictEqual(tamperedVerifyRes.getJson().status, 'suspicious');
    assert.strictEqual(tamperedVerifyRes.getJson().blockchain.hashMatch, false);
    assert.ok(tamperedVerifyRes.getJson().message.includes('Blockchain verification failed'));
  });

  // ===========================================================================
  // GROUP 2: Additional States and Workflows
  // ===========================================================================

  it('Step 12: Rejection workflow records reason, sets status to rejected, and blocks QR eligibility', async () => {
    const admin = await Artisan.create({
      fullName: 'GI Officer',
      email: 'admin12@authenticraft.org',
      phone: '+919876543200',
      passwordHash: 'dummy',
      role: 'admin',
      isApproved: true
    });

    const artisan = await Artisan.create({
      fullName: 'Artisan Twelve',
      email: 'artisan12@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    const product = await Product.create({
      artisanId: artisan._id,
      productName: 'Synthetic Enamel Painted Figurine',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2026-10-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Figurine coated with synthetic acrylic enamel.',
      images: create4MockImages(120),
      status: 'pending'
    });

    const rejectReq: any = {
      user: { id: admin._id.toString(), role: 'admin' },
      params: { id: product._id.toString() },
      body: { reason: 'Prohibited materials used: Synthetic acrylic paint violates GI statutory standards requiring Wrightia tinctoria and natural lac.' },
      protocol: 'http',
      get: () => 'localhost:5000'
    };
    const rejectRes = createMockRes();
    await rejectProduct(rejectReq, rejectRes.res, (() => {}) as any);

    assert.strictEqual(rejectRes.getStatus(), 200);
    const rejected = await Product.findById(product._id);
    assert.strictEqual(rejected?.status, 'rejected');
    assert.strictEqual(rejected?.blockchainStatus, 'not_registered');
    assert.ok(rejected?.rejectionReason?.includes('Prohibited materials used'));
    assert.strictEqual(isProductQREligible(rejected?.status, rejected?.blockchainStatus), false);
  });

  it('Step 13: Legacy products without evidence report are handled safely without crashing', async () => {
    const admin = await Artisan.create({
      fullName: 'GI Auditor',
      email: 'admin13@authenticraft.org',
      phone: '+919876543200',
      passwordHash: 'dummy',
      role: 'admin',
      isApproved: true
    });

    const artisan = await Artisan.create({
      fullName: 'Legacy Artisan',
      email: 'artisan13@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    // Legacy product created with undefined evidenceReport
    const legacyProduct = await Product.create({
      artisanId: artisan._id,
      productName: 'Legacy Wooden Doll',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2025-01-01'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Legacy craft record.',
      images: create4MockImages(130),
      status: 'pending',
      verificationReport: {
        status: 'clear',
        maxSimilarityScore: 10,
        analyzedAt: new Date('2025-01-02'),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'Legacy findings.',
        recommendation: 'Legacy recommendation.',
        rankedCandidates: []
        // No evidenceReport
      }
    });

    // Admin pending query handles legacy record smoothly
    const queueReq: any = { user: { id: admin._id.toString(), role: 'admin' }, protocol: 'http', get: () => 'localhost:5000' };
    const queueRes = createMockRes();
    await getPendingProducts(queueReq, queueRes.res, (() => {}) as any);
    assert.strictEqual(queueRes.getStatus(), 200);

    const legacyInQueue = queueRes.getJson().products.find((p: any) => p.productId === legacyProduct._id.toString());
    assert.ok(legacyInQueue);
    assert.strictEqual(legacyInQueue.verificationReport.evidenceReport, undefined);
  });

  it('Step 14: Missing or unspecified GI category skips visual motif comparison safely and flags for category specification', async () => {
    const artisan = await Artisan.create({
      fullName: 'Artisan Unknown',
      email: 'unknown@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    const uncatProduct = await Product.create({
      artisanId: artisan._id,
      productName: 'Uncategorized Wooden Item',
      giCategory: 'Unknown',
      creationDate: new Date('2026-10-15'),
      placeOfOrigin: 'Karnataka',
      description: 'Handmade item without established category.',
      images: create4MockImages(140),
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(uncatProduct._id.toString());

    // Must NOT be marked clear when category is missing
    assert.strictEqual(report.status, 'flagged');
    assert.strictEqual(report.visualMotifScreeningSkipped, true);
    assert.strictEqual(report.categoryMismatchWarning, true);
    assert.ok(report.scopeLimitation?.includes('Visual-motif comparison was skipped'));
    assert.ok(report.findings.includes('GI category is missing, unspecified, or invalid'));
  });

  // ===========================================================================
  // GROUP 3: Robust Error Handling & Security Scenarios
  // ===========================================================================

  it('Step 15: Database connection errors return 503 Service Unavailable safely', async () => {
    const errorReq: any = {
      body: {
        email: 'test@example.com',
        password: 'password123'
      }
    };
    const errorRes = createMockRes();

    // Create a mock db connection error
    const dbError = new Error('MongoNetworkError: failed to connect to server');
    dbError.name = 'MongoNetworkError';

    // Temporarily trigger db error in findOne
    const originalFindOne = Artisan.findOne;
    Artisan.findOne = (() => {
      throw dbError;
    }) as any;

    try {
      await loginArtisan(errorReq, errorRes.res, (() => {}) as any);
      assert.strictEqual(errorRes.getStatus(), 503);
      assert.strictEqual(errorRes.getJson().success, false);
      assert.ok(errorRes.getJson().message.includes('Database connection error'));
    } finally {
      Artisan.findOne = originalFindOne;
    }
  });

  it('Step 16: Blockchain RPC unavailability returns status: unavailable gracefully', async () => {
    const artisan = await Artisan.create({
      fullName: 'Artisan RPC',
      email: 'rpc@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    const prod = await Product.create({
      artisanId: artisan._id,
      productName: 'Approved Toy',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2026-10-15'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Approved craft.',
      images: create4MockImages(160),
      status: 'approved',
      blockchainStatus: 'registered',
      blockchainTransactionHash: '0x1234',
      blockchainContractAddress: '0x6a0d9441daE218bB818A842546aac78a62559e4C'
    });

    // Simulate RPC failure throwing network exception
    const originalIsReg = blockchainService.isProductRegistered;
    blockchainService.isProductRegistered = async () => {
      throw new Error('RPC endpoint rate limited or connection timeout');
    };

    try {
      const verifyRes = createMockRes();
      await verifyProduct(
        { params: { productId: prod._id.toString() }, protocol: 'http', get: () => 'localhost:5000' } as any,
        verifyRes.res,
        (() => {}) as any
      );

      assert.strictEqual(verifyRes.getStatus(), 200);
      assert.strictEqual(verifyRes.getJson().status, 'unavailable');
      assert.ok(verifyRes.getJson().message.includes('could not connect to the blockchain verification service'));
    } finally {
      blockchainService.isProductRegistered = originalIsReg;
    }
  });

  it('Step 17: Uploaded image file missing or unreadable marks verification failed and blocks approval', async () => {
    const admin = await Artisan.create({
      fullName: 'GI Officer',
      email: 'admin17@authenticraft.org',
      phone: '+919876543200',
      passwordHash: 'dummy',
      role: 'admin',
      isApproved: true
    });

    const artisan = await Artisan.create({
      fullName: 'Artisan Seventeen',
      email: 'artisan17@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    // Product with non-existent local image paths and no precomputed embeddings
    const prod = await Product.create({
      artisanId: artisan._id,
      productName: 'Missing Image Craft',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2026-10-15'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Product with missing disk files.',
      images: [
        { viewType: 'front', url: '/uploads/products/non-existent-1.jpg', originalName: '1.jpg', mimeType: 'image/jpeg' },
        { viewType: 'back', url: '/uploads/products/non-existent-2.jpg', originalName: '2.jpg', mimeType: 'image/jpeg' },
        { viewType: 'side', url: '/uploads/products/non-existent-3.jpg', originalName: '3.jpg', mimeType: 'image/jpeg' },
        { viewType: 'detail', url: '/uploads/products/non-existent-4.jpg', originalName: '4.jpg', mimeType: 'image/jpeg' }
      ],
      status: 'pending'
    });

    const report = await aiVerificationService.verifyProductForDuplicates(prod._id.toString());

    assert.strictEqual(report.status, 'failed');
    assert.ok(report.findings.includes('Unable to extract image features from uploaded files'));

    // Admin approval must be strictly blocked
    const appRes = createMockRes();
    await approveProduct(
      { user: { id: admin._id.toString(), role: 'admin' }, params: { id: prod._id.toString() }, body: {} } as any,
      appRes.res,
      (() => {}) as any
    );
    assert.strictEqual(appRes.getStatus(), 400);
    assert.ok(appRes.getJson().message.includes('AI duplicate verification failed or is incomplete'));
  });

  it('Step 18: Authentication and authorization enforces strict endpoint security', async () => {
    const artisanA = await Artisan.create({
      fullName: 'Artisan A',
      email: 'a@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    const artisanB = await Artisan.create({
      fullName: 'Artisan B',
      email: 'b@craft.org',
      phone: '+919876543211',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    const prodA = await Product.create({
      artisanId: artisanA._id,
      productName: 'Product Owned by Artisan A',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date('2026-10-15'),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Owned by A.',
      images: create4MockImages(180),
      status: 'pending'
    });

    // 18a. Missing JWT token returns 401
    const unauthReq: any = { headers: {} };
    const unauthRes = createMockRes();
    authenticateToken(unauthReq, unauthRes.res, (() => {}) as any);
    assert.strictEqual(unauthRes.getStatus(), 401);
    assert.strictEqual(unauthRes.getJson().success, false);

    // 18b. Artisan role attempting to access admin route returns 403
    const roleReq: any = { user: { id: artisanA._id.toString(), role: 'artisan' } };
    const roleRes = createMockRes();
    authorizeRoles('admin')(roleReq, roleRes.res, (() => {}) as any);
    assert.strictEqual(roleRes.getStatus(), 403);
    assert.strictEqual(roleRes.getJson().success, false);

    // 18c. Artisan B attempting to get Artisan A product returns 403
    const getByOtherReq: any = {
      user: { id: artisanB._id.toString(), role: 'artisan' },
      params: { id: prodA._id.toString() },
      protocol: 'http',
      get: () => 'localhost:5000'
    };
    const getByOtherRes = createMockRes();
    await getProductById(getByOtherReq, getByOtherRes.res, (() => {}) as any);
    assert.strictEqual(getByOtherRes.getStatus(), 403);
    assert.ok(getByOtherRes.getJson().message.includes('Access denied'));

    // 18d. Artisan B attempting to update Artisan A product returns 403
    const updateByOtherReq: any = {
      user: { id: artisanB._id.toString(), role: 'artisan' },
      params: { id: prodA._id.toString() },
      body: { productName: 'Hijacked' },
      protocol: 'http',
      get: () => 'localhost:5000'
    };
    const updateByOtherRes = createMockRes();
    await updateAndResubmitProduct(updateByOtherReq, updateByOtherRes.res, (() => {}) as any);
    assert.strictEqual(updateByOtherRes.getStatus(), 403);
    assert.ok(updateByOtherRes.getJson().message.includes('Access denied: You can only edit your own products'));
  });

  it('Step 19: Blockchain reconciliation preserves recoverable pending state for in-flight transactions', async () => {
    const admin = await Artisan.create({
      fullName: 'GI Auditor',
      email: 'admin19@authenticraft.org',
      phone: '+919876543200',
      passwordHash: 'dummy',
      role: 'admin',
      isApproved: true
    });

    const artisan = await Artisan.create({
      fullName: 'Artisan Nineteen',
      email: 'artisan19@craft.org',
      phone: '+919876543210',
      passwordHash: 'dummy',
      role: 'artisan',
      isApproved: true
    });

    const creationDateStr = '2026-10-15';
    const prod = await Product.create({
      artisanId: artisan._id,
      productName: 'In-Flight Toy',
      giCategory: 'Channapatna Toys & Dolls',
      creationDate: new Date(creationDateStr),
      placeOfOrigin: 'Channapatna, Karnataka',
      description: 'Submitted to mempool.',
      images: create4MockImages(190),
      status: 'approved',
      blockchainStatus: 'pending',
      blockchainTransactionHash: '0x9999999999999999999999999999999999999999999999999999999999999999',
      verificationReport: {
        status: 'clear',
        maxSimilarityScore: 10,
        analyzedAt: new Date(),
        modelVersion: 'CLIP',
        findings: 'Clear',
        recommendation: 'Approved',
        rankedCandidates: []
      }
    });

    const hash = blockchainService.generateProductHash({
      productId: prod._id.toString(),
      artisanId: artisan._id.toString(),
      giCategory: prod.giCategory,
      creationDate: creationDateStr,
      placeOfOrigin: prod.placeOfOrigin
    });
    prod.blockchainProductHash = hash;
    await prod.save();

    // Mock mempool in-flight status
    const originalGetTxStatus = blockchainService.getTransactionStatus;
    const originalIsReg = blockchainService.isProductRegistered;

    blockchainService.isProductRegistered = async () => false;
    blockchainService.getTransactionStatus = async () => ({
      status: 'pending' as const,
      transactionHash: '0x9999999999999999999999999999999999999999999999999999999999999999'
    });

    try {
      const reconReq: any = {
        user: { id: admin._id.toString(), role: 'admin' },
        params: { id: prod._id.toString() },
        protocol: 'http',
        get: () => 'localhost:5000'
      };
      const reconRes = createMockRes();
      await reconcileBlockchainStatus(reconReq, reconRes.res, (() => {}) as any);

      assert.strictEqual(reconRes.getStatus(), 200);
      assert.ok(reconRes.getJson().message.includes('in flight in the mempool'));

      // State is safely preserved in pending!
      const afterProd = await Product.findById(prod._id);
      assert.strictEqual(afterProd?.blockchainStatus, 'pending');
    } finally {
      blockchainService.getTransactionStatus = originalGetTxStatus;
      blockchainService.isProductRegistered = originalIsReg;
    }
  });
});
