export type Role = 'artisan' | 'buyer' | 'admin';

export type VerificationStatus = 'Pending' | 'Approved' | 'Rejected' | 'Correction Requested';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  artisanId?: string;
  phone?: string;
  avatar?: string;
}

export interface Artisan {
  artisanId: string;
  name: string;
  phone: string;
  location: string;
  craft: string;
  giCategory: string;
  profileImage: string;
  verificationStatus: VerificationStatus;
  createdAt: string;
  language?: string;
  idProofDetails?: string;
}

export interface ProductImageSlots {
  front: string;
  back: string;
  side: string;
  detail: string;
  extra?: string;
}

export interface Product {
  productId: string;
  artisanId: string;
  artisanName?: string;
  artisanCraft?: string;
  productName: string;
  giCategory: string;
  origin: string;
  description: string;
  creationDate: string;
  productImages: string[]; // 3-5 images
  imageSlots?: ProductImageSlots;
  certificateId?: string;
  blockchainTransactionId?: string;
  qrCodeData?: string;
  verificationStatus: VerificationStatus;
  createdAt: string;
  rejectionReason?: string;
  blockchainStatus?: 'not_registered' | 'pending' | 'registered' | 'failed';
  blockchainProductHash?: string;
  blockchainTransactionHash?: string;
  blockchainContractAddress?: string;
  blockchainBlockNumber?: number;
  blockchainRegisteredAt?: string;
  blockchainErrorMessage?: string;
}

export type FinalVerificationResult = 'Likely Authentic' | 'Possible Mismatch' | 'Unverified Product';

export interface Verification {
  verificationId: string;
  productId: string;
  productName?: string;
  date: string;
  qrVerificationStatus: 'Valid' | 'Invalid';
  blockchainVerificationStatus: 'Verified' | 'Not Verified';
  aiSimilarityScore: number; // 0 - 100
  finalResult: FinalVerificationResult;
  buyerUploadedImage: string;
  nfcTagDetected?: boolean;
}

export type ReportStatus = 'Under Review' | 'Confirmed Suspicious' | 'Resolved';

export interface Report {
  reportId: string;
  productId: string;
  productName?: string;
  reason: string;
  description: string;
  reportImage?: string;
  date: string;
  status: ReportStatus;
  aiSimilarityScore?: number;
  qrStatus?: string;
  blockchainStatus?: string;
  adminNotes?: string;
}

export interface Certificate {
  certificateId: string;
  productId: string;
  artisanId: string;
  artisanName: string;
  productName: string;
  giCategory: string;
  origin: string;
  blockchainTransactionId: string;
  certificateStatus: 'Active' | 'Revoked';
  issueDate: string;
  qrCodeUrl?: string;
}

export interface AnalyticsSummary {
  totalArtisans: number;
  totalProducts: number;
  verifiedProducts: number;
  pendingApprovals: number;
  suspiciousProducts: number;
  totalVerifications: number;
  productsByGiCategory: { category: string; count: number }[];
  artisanRegistrationsByRegion: { region: string; count: number }[];
  verificationActivity: { date: string; count: number }[];
}
