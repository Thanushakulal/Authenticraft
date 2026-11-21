import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Product } from '../src/models/Product.js';
import { Artisan } from '../src/models/Artisan.js';
import { getAdminProducts, getPendingProducts } from '../src/controllers/adminController.js';
import { authenticateToken, authorizeRoles } from '../src/middleware/authMiddleware.js';
import { isProductQREligible } from '../../src/utils/qrHelper.js';

describe('GI Admin Approved Product Visibility & Status Filtering Test Suite', () => {
  let mongoServer: MongoMemoryServer;
  let testArtisanId: mongoose.Types.ObjectId;
  const JWT_SECRET = process.env.JWT_SECRET || 'default_jwt_secret';

  // Helper for mock Express responses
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

  const createAdminAuthReq = (query: Record<string, string> = {}): any => ({
    headers: {
      authorization: `Bearer ${jwt.sign({ id: 'admin123', role: 'admin' }, JWT_SECRET)}`
    },
    user: { id: 'admin123', role: 'admin' },
    query,
    get: (header: string) => (header === 'host' ? 'localhost:5000' : undefined),
    protocol: 'http'
  });

  const create4Images = (seed = 1) => [
    { viewType: 'front', url: `/uploads/front-${seed}.jpg`, originalName: 'front.jpg', mimeType: 'image/jpeg' },
    { viewType: 'back', url: `/uploads/back-${seed}.jpg`, originalName: 'back.jpg', mimeType: 'image/jpeg' },
    { viewType: 'side', url: `/uploads/side-${seed}.jpg`, originalName: 'side.jpg', mimeType: 'image/jpeg' },
    { viewType: 'detail', url: `/uploads/detail-${seed}.jpg`, originalName: 'detail.jpg', mimeType: 'image/jpeg' }
  ];

  before(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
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

    // Create an artisan for reference
    const artisan = await Artisan.create({
      fullName: 'Master Weaver Channappa',
      email: 'channappa@mysore-silk.in',
      phone: '+919876543210',
      passwordHash: 'hashedPassword123',
      preferredLanguage: 'Kannada',
      role: 'artisan'
    });
    testArtisanId = artisan._id as mongoose.Types.ObjectId;

    // Seed products with distinct statuses complying with 4-image schema rule
    await Product.create([
      {
        artisanId: testArtisanId,
        productName: 'Channapatna Wooden Horse - Pending Review',
        giCategory: 'Channapatna Toys & Dolls',
        placeOfOrigin: 'Channapatna, Karnataka',
        creationDate: new Date('2026-03-01'),
        description: 'Traditional vegetable dye lathed wooden toy pending review',
        images: create4Images(1),
        status: 'pending',
        createdAt: new Date('2026-03-01T10:00:00Z')
      },
      {
        artisanId: testArtisanId,
        productName: 'Mysore Silk Saree - Approved & On-Chain',
        giCategory: 'Mysore Silk',
        placeOfOrigin: 'Mysore, Karnataka',
        creationDate: new Date('2026-02-15'),
        description: 'Pure zari silk saree approved and recorded on Ethereum Sepolia',
        images: create4Images(2),
        status: 'approved',
        blockchainStatus: 'registered',
        blockchainTransactionHash: '0x1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff',
        blockchainProductHash: '0xabc123producthash',
        createdAt: new Date('2026-02-15T12:00:00Z')
      },
      {
        artisanId: testArtisanId,
        productName: 'Bidriware Vase - Correction Requested',
        giCategory: 'Bidriware',
        placeOfOrigin: 'Bidar, Karnataka',
        creationDate: new Date('2026-02-20'),
        description: 'Silver inlaid metal craft needing clearer hallmark photos',
        images: create4Images(3),
        status: 'correction_requested',
        rejectionReason: 'Please upload clearer back hallmark photo',
        createdAt: new Date('2026-02-20T09:00:00Z')
      },
      {
        artisanId: testArtisanId,
        productName: 'Synthetic Imitation - Rejected',
        giCategory: 'Channapatna Toys & Dolls',
        placeOfOrigin: 'Unknown',
        creationDate: new Date('2026-01-10'),
        description: 'Non-GI material machine duplicate',
        images: create4Images(4),
        status: 'rejected',
        rejectionReason: 'Non-conforming synthetic lacquer detected',
        createdAt: new Date('2026-01-10T08:00:00Z')
      }
    ]);
  });

  // ===========================================================================
  // 1. Status Filter Tests
  // ===========================================================================

  it('Default status: GET /api/admin/products without query param defaults to pending review queue', async () => {
    const req = createAdminAuthReq({});
    const res = createMockRes();

    await getAdminProducts(req, res.res, (() => {}) as any);

    assert.strictEqual(res.getStatus(), 200);
    const data = res.getJson();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.filter, 'pending');
    assert.strictEqual(data.products.length, 2);

    const statuses = data.products.map((p: any) => p.status);
    assert.ok(statuses.includes('pending'));
    assert.ok(statuses.includes('correction_requested'));
    assert.ok(!statuses.includes('approved'));
    assert.ok(!statuses.includes('rejected'));
  });

  it('Explicit pending filter: GET /api/admin/products?status=pending returns pending & correction_requested', async () => {
    const req = createAdminAuthReq({ status: 'pending' });
    const res = createMockRes();

    await getAdminProducts(req, res.res, (() => {}) as any);

    assert.strictEqual(res.getStatus(), 200);
    const data = res.getJson();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.products.length, 2);
    data.products.forEach((p: any) => {
      assert.ok(p.status === 'pending' || p.status === 'correction_requested');
    });
  });

  it('Approved filter: GET /api/admin/products?status=approved returns ONLY approved products', async () => {
    const req = createAdminAuthReq({ status: 'approved' });
    const res = createMockRes();

    await getAdminProducts(req, res.res, (() => {}) as any);

    assert.strictEqual(res.getStatus(), 200);
    const data = res.getJson();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.filter, 'approved');
    assert.strictEqual(data.products.length, 1);
    assert.strictEqual(data.products[0].status, 'approved');
    assert.strictEqual(data.products[0].verificationStatus, 'Approved');
    assert.strictEqual(data.products[0].productName, 'Mysore Silk Saree - Approved & On-Chain');
    assert.strictEqual(data.products[0].blockchainStatus, 'registered');
    assert.strictEqual(data.products[0].blockchainTransactionHash, '0x1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff');
    assert.strictEqual(data.products[0].artisanName, 'Master Weaver Channappa');
  });

  it('Correction requested filter: GET /api/admin/products?status=correction_requested returns ONLY correction_requested', async () => {
    const req = createAdminAuthReq({ status: 'correction_requested' });
    const res = createMockRes();

    await getAdminProducts(req, res.res, (() => {}) as any);

    assert.strictEqual(res.getStatus(), 200);
    const data = res.getJson();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.filter, 'correction_requested');
    assert.strictEqual(data.products.length, 1);
    assert.strictEqual(data.products[0].status, 'correction_requested');
    assert.strictEqual(data.products[0].productName, 'Bidriware Vase - Correction Requested');
  });

  it('Rejected filter: GET /api/admin/products?status=rejected returns ONLY rejected products', async () => {
    const req = createAdminAuthReq({ status: 'rejected' });
    const res = createMockRes();

    await getAdminProducts(req, res.res, (() => {}) as any);

    assert.strictEqual(res.getStatus(), 200);
    const data = res.getJson();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.filter, 'rejected');
    assert.strictEqual(data.products.length, 1);
    assert.strictEqual(data.products[0].status, 'rejected');
    assert.strictEqual(data.products[0].productName, 'Synthetic Imitation - Rejected');
  });

  it('All filter: GET /api/admin/products?status=all returns all 4 products with valid statuses', async () => {
    const req = createAdminAuthReq({ status: 'all' });
    const res = createMockRes();

    await getAdminProducts(req, res.res, (() => {}) as any);

    assert.strictEqual(res.getStatus(), 200);
    const data = res.getJson();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.filter, 'all');
    assert.strictEqual(data.products.length, 4);

    const statuses = new Set(data.products.map((p: any) => p.status));
    assert.deepStrictEqual(statuses, new Set(['pending', 'approved', 'correction_requested', 'rejected']));

    // Verifies sort order is descending by createdAt
    for (let i = 0; i < data.products.length - 1; i++) {
      const current = new Date(data.products[i].createdAt).getTime();
      const next = new Date(data.products[i + 1].createdAt).getTime();
      assert.ok(current >= next, `Expected descending sort: ${current} >= ${next}`);
    }
  });

  it('Invalid status query: returns HTTP 400 with a clear and actionable error message', async () => {
    const req = createAdminAuthReq({ status: 'invalid_status_xyz' });
    const res = createMockRes();

    await getAdminProducts(req, res.res, (() => {}) as any);

    assert.strictEqual(res.getStatus(), 400);
    const data = res.getJson();
    assert.strictEqual(data.success, false);
    assert.ok(data.message.includes('Invalid status filter "invalid_status_xyz"'));
    assert.ok(data.message.includes('pending, approved, correction_requested, rejected, all'));
  });

  // ===========================================================================
  // 2. Backward Compatibility for Existing Callers
  // ===========================================================================

  it('Backward compatibility: GET /api/admin/products/pending preserves existing pending queue behavior', async () => {
    const req = createAdminAuthReq({});
    const res = createMockRes();

    await getPendingProducts(req, res.res, (() => {}) as any);

    assert.strictEqual(res.getStatus(), 200);
    const data = res.getJson();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.products.length, 2);
    data.products.forEach((p: any) => {
      assert.ok(p.status === 'pending' || p.status === 'correction_requested');
    });
  });

  // ===========================================================================
  // 3. Authentication & Authorization Middleware Tests
  // ===========================================================================

  it('Authentication middleware: rejects requests without authorization token with HTTP 401', () => {
    const unauthReq: any = { headers: {} };
    const res = createMockRes();
    let nextCalled = false;

    authenticateToken(unauthReq, res.res, () => {
      nextCalled = true;
    });

    assert.strictEqual(res.getStatus(), 401);
    assert.strictEqual(nextCalled, false);
    assert.strictEqual(res.getJson().success, false);
  });

  it('Authentication middleware: rejects requests with invalid token with HTTP 401', () => {
    const invalidTokenReq: any = {
      headers: { authorization: 'Bearer this_is_an_invalid_token' }
    };
    const res = createMockRes();
    let nextCalled = false;

    authenticateToken(invalidTokenReq, res.res, () => {
      nextCalled = true;
    });

    assert.strictEqual(res.getStatus(), 401);
    assert.strictEqual(nextCalled, false);
    assert.strictEqual(res.getJson().success, false);
  });

  it('Authorization middleware: rejects artisan or buyer role attempting admin access with HTTP 403', () => {
    const artisanReq: any = {
      user: { id: 'artisan123', role: 'artisan' }
    };
    const res = createMockRes();
    let nextCalled = false;

    const adminOnly = authorizeRoles('admin');
    adminOnly(artisanReq, res.res, () => {
      nextCalled = true;
    });

    assert.strictEqual(res.getStatus(), 403);
    assert.strictEqual(nextCalled, false);
    assert.strictEqual(res.getJson().success, false);
  });

  it('Authorization middleware: allows admin role access', () => {
    const adminReq: any = {
      user: { id: 'admin123', role: 'admin' }
    };
    const res = createMockRes();
    let nextCalled = false;

    const adminOnly = authorizeRoles('admin');
    adminOnly(adminReq, res.res, () => {
      nextCalled = true;
    });

    assert.strictEqual(nextCalled, true);
  });

  // ===========================================================================
  // 4. Safe Viewing & QR Eligibility Tests
  // ===========================================================================

  it('QR Eligibility: only approved products registered on blockchain are eligible for official QR', () => {
    // Approved and registered on blockchain -> ELIGIBLE
    assert.strictEqual(isProductQREligible('approved', 'registered'), true);
    assert.strictEqual(isProductQREligible('Approved', 'registered'), true);

    // Approved but blockchain pending -> INELIGIBLE (avoids premature QR generation)
    assert.strictEqual(isProductQREligible('approved', 'pending'), false);

    // Approved but blockchain failed -> INELIGIBLE
    assert.strictEqual(isProductQREligible('approved', 'failed'), false);

    // Approved but blockchain not registered -> INELIGIBLE
    assert.strictEqual(isProductQREligible('approved', 'not_registered'), false);
    assert.strictEqual(isProductQREligible('approved', undefined), false);

    // Registered on blockchain but GI verification is pending -> INELIGIBLE
    assert.strictEqual(isProductQREligible('pending', 'registered'), false);

    // Registered on blockchain but GI verification is rejected -> INELIGIBLE
    assert.strictEqual(isProductQREligible('rejected', 'registered'), false);

    // Empty or invalid -> INELIGIBLE
    assert.strictEqual(isProductQREligible('', ''), false);
    assert.strictEqual(isProductQREligible(undefined, undefined), false);
  });

  it('View-only safety: approved product records retain registered attributes without mutation', async () => {
    const req = createAdminAuthReq({ status: 'approved' });
    const res = createMockRes();

    await getAdminProducts(req, res.res, (() => {}) as any);

    assert.strictEqual(res.getStatus(), 200);
    const approvedProduct = res.getJson().products[0];

    // Verify all registered data is preserved
    assert.strictEqual(approvedProduct.status, 'approved');
    assert.strictEqual(approvedProduct.verificationStatus, 'Approved');
    assert.strictEqual(approvedProduct.blockchainStatus, 'registered');
    assert.ok(approvedProduct.blockchainTransactionHash);
    assert.ok(approvedProduct.blockchainProductHash);

    // Verify read operation did NOT mutate database record
    const dbRecord = await Product.findById(approvedProduct.id);
    assert.strictEqual(dbRecord?.status, 'approved');
    assert.strictEqual(dbRecord?.blockchainStatus, 'registered');
  });
});
