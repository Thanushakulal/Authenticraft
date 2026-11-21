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

export type DuplicateReportStatus = 'pending' | 'clear' | 'flagged' | 'confirmed_duplicate' | 'failed';

export interface DuplicateCandidate {
  productId: string;
  productName: string;
  artisanName: string;
  giCategory: string;
  similarityScore: number;
  matchedView?: string;
  matchedImageUrl?: string;
  sourceView?: string;
  isRegisteredOnChain?: boolean;
  matchReasons: string[];
  matchType?: 'exact_photo' | 'perceptual_photo' | 'visual_motif' | 'hash_collision';
  exactImageMatch?: boolean;
  perceptualImageMatch?: boolean;
  pHashDistance?: number;
}

export interface ProductVerificationReport {
  status: DuplicateReportStatus;
  maxSimilarityScore: number;
  analyzedAt: string;
  modelVersion: string;
  matchedProductId?: string;
  matchedViewType?: string;
  findings: string;
  recommendation: string;
  rankedCandidates: DuplicateCandidate[];
  blockchainConflictDetected?: boolean;
  blockchainConflictDetails?: string;
  photoReuseDetected?: boolean;
  exactPhotoMatchDetected?: boolean;
  perceptualPhotoMatchDetected?: boolean;
  categoryMismatchWarning?: boolean;
  scopeLimitation?: string;
  visualMotifScreeningSkipped?: boolean;
  evidenceReport?: EvidenceEvaluationReport;
}

export type EvidenceOutcome = 'verified_valid' | 'verified_invalid' | 'inconclusive' | 'source_unavailable';
export type ConfidenceLevel =
  | 'authoritative_direct'
  | 'official_primary'
  | 'documented_secondary'
  | 'self_declared'
  | 'artisan_attested'
  | 'unverified';

export type EvidenceType =
  | 'gi_statutory_status'
  | 'authorized_user_status'
  | 'geographic_eligibility'
  | 'craft_specification'
  | 'photographic_integrity'
  | 'visual_motif_analysis'
  | 'blockchain_provenance';

export interface EvidenceItem {
  evidenceId: string;
  evidenceType: EvidenceType | (string & {});
  sourceName?: string;
  sourceCitation?: string;
  retrievalTimestamp?: string;
  outcome: EvidenceOutcome | (string & {});
  confidenceLevel: ConfidenceLevel | (string & {});
  explanation: string;
  limitations?: string;
  missingInfoOrNextAction?: string;
  rawRecordSnippet?: string;
  details?: Record<string, any>;
}

export interface EvidenceEvaluationReport {
  catalogVersion: string;
  giCategoryQueried: string;
  matchedCraftOfficialName: string | null;
  giApplicationNumber: number | null;
  evidenceItems: EvidenceItem[];
  decision: {
    recommendedAction: 'manual_review_required' | 'correction_requested' | (string & {});
    decisionReason: string;
    unmetRequirements: string[];
    missingEvidencePrompts: string[];
  };
  evaluationLimitations: string;
}

export interface AdminReview {
  reviewedBy?: string;
  reviewedAt?: string;
  action?: 'approved' | 'rejected' | 'correction_requested';
  decisionReason?: string;
  overrideJustification?: string;
  reviewType?: 'standard' | 'override' | 'exceptional' | 'automated';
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
  status?: 'pending' | 'approved' | 'rejected' | 'correction_requested';
  createdAt: string;
  rejectionReason?: string;
  verificationReport?: ProductVerificationReport;
  adminReview?: AdminReview;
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
