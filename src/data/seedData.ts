import type { Artisan, Product, Verification, Report, Certificate, User } from '../types';

// Seed data isolated ONLY for explicit Demo Mode testing
export const DEMO_USERS: User[] = [
  {
    id: 'usr-artisan-1',
    name: 'Ramappa Gowda',
    email: 'ramappa@authenticraft.org',
    role: 'artisan',
    artisanId: 'ART-KA-1001',
    phone: '+91 98450 12345',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=300'
  },
  {
    id: 'usr-buyer-1',
    name: 'Ananya Sharma',
    email: 'buyer@authenticraft.org',
    role: 'buyer',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300'
  },
  {
    id: 'usr-admin-1',
    name: 'Dr. Rajeshwar Rao (GI Authority Director)',
    email: 'admin@authenticraft.gov.in',
    role: 'admin',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=300'
  }
];

export const DEMO_ARTISANS: Artisan[] = [
  {
    artisanId: 'ART-KA-1001',
    name: 'Ramappa Gowda',
    phone: '+91 98450 12345',
    location: 'Channapatna, Ramanagara District, Karnataka',
    craft: 'Traditional Lacware Wooden Crafting',
    giCategory: 'Wooden Toys & Craft',
    profileImage: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=400',
    verificationStatus: 'Approved',
    createdAt: '2024-01-15',
    language: 'Kannada',
    idProofDetails: 'Aadhaar Verified'
  }
];

export const DEMO_PRODUCTS: Product[] = [
  {
    productId: 'AC-KA-1001',
    artisanId: 'ART-KA-1001',
    artisanName: 'Ramappa Gowda',
    artisanCraft: 'Traditional Lacware Wooden Crafting',
    productName: 'Channapatna Royal Lacware Rocking Horse',
    giCategory: 'Wooden Toys & Craft',
    origin: 'Channapatna, Ramanagara, Karnataka (GI-91)',
    description: 'Handcrafted non-toxic lacquer finished wooden rocking horse made from Wrightia tinctoria (Aale mara) wood with natural vegetable dyes.',
    creationDate: '2024-04-10',
    productImages: [
      'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=800',
      'https://images.unsplash.com/photo-1566576721346-d4a3b4eaeb55?auto=format&fit=crop&q=80&w=800',
      'https://images.unsplash.com/photo-1513542789411-b6a5d4f31634?auto=format&fit=crop&q=80&w=800'
    ],
    certificateId: 'CERT-AC-2024-1001',
    blockchainTransactionId: '0x8f2a93c714e591280bfa91d34e622b79a51804f',
    qrCodeData: 'https://authenticraft.org/verify/AC-KA-1001',
    verificationStatus: 'Approved',
    createdAt: '2024-04-12'
  }
];

export const DEMO_VERIFICATIONS: Verification[] = [
  {
    verificationId: 'VER-9021',
    productId: 'AC-KA-1001',
    productName: 'Channapatna Royal Lacware Rocking Horse',
    date: '2024-05-20T10:30:00Z',
    qrVerificationStatus: 'Valid',
    blockchainVerificationStatus: 'Verified',
    aiSimilarityScore: 94,
    finalResult: 'Likely Authentic',
    buyerUploadedImage: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=600',
    nfcTagDetected: true
  }
];

export const DEMO_REPORTS: Report[] = [
  {
    reportId: 'REP-2024-001',
    productId: 'AC-KA-1001',
    productName: 'Channapatna Royal Lacware Rocking Horse',
    reason: 'Imitation Paint Material Discrepancy',
    description: 'Product paint finish deviates from certified organic lacquer.',
    reportImage: 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&q=80&w=600',
    date: '2024-05-29T09:00:00Z',
    status: 'Under Review',
    aiSimilarityScore: 48,
    qrStatus: 'Valid',
    blockchainStatus: 'Not Verified',
    adminNotes: 'Pending chemical dye inspection.'
  }
];

export const DEMO_CERTIFICATES: Certificate[] = [
  {
    certificateId: 'CERT-AC-2024-1001',
    productId: 'AC-KA-1001',
    artisanId: 'ART-KA-1001',
    artisanName: 'Ramappa Gowda',
    productName: 'Channapatna Royal Lacware Rocking Horse',
    giCategory: 'Wooden Toys & Craft',
    origin: 'Channapatna, Ramanagara, Karnataka',
    blockchainTransactionId: '0x8f2a93c714e591280bfa91d34e622b79a51804f',
    certificateStatus: 'Active',
    issueDate: '2024-04-12'
  }
];
