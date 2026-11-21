import mongoose, { Schema, Document } from 'mongoose';
import { IEvidenceEvaluationReport } from '../data/giCatalog/types.js';

export interface IProductImage {
  viewType: string;
  url: string;
  originalName: string;
  mimeType: string;
  embedding?: number[];
  sha256?: string;
  pHash?: string;
}

export type VerificationReportStatus = 'pending' | 'clear' | 'flagged' | 'confirmed_duplicate' | 'failed';

export interface IDuplicateCandidate {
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

export interface IProductVerificationReport {
  status: VerificationReportStatus;
  maxSimilarityScore: number;
  analyzedAt: Date;
  modelVersion: string;
  matchedProductId?: string;
  matchedViewType?: string;
  findings: string;
  recommendation: string;
  rankedCandidates: IDuplicateCandidate[];
  blockchainConflictDetected?: boolean;
  blockchainConflictDetails?: string;
  photoReuseDetected?: boolean;
  exactPhotoMatchDetected?: boolean;
  perceptualPhotoMatchDetected?: boolean;
  categoryMismatchWarning?: boolean;
  scopeLimitation?: string;
  visualMotifScreeningSkipped?: boolean;
  evidenceReport?: IEvidenceEvaluationReport;
}

export interface IAdminReview {
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  action?: 'approved' | 'rejected' | 'correction_requested';
  decisionReason?: string;
  overrideJustification?: string;
  reviewType?: 'standard' | 'override' | 'exceptional' | 'automated';
}

export interface IProduct extends Document {
  artisanId: mongoose.Types.ObjectId;
  productName: string;
  giCategory: string;
  creationDate: Date;
  placeOfOrigin: string;
  description: string;
  images: IProductImage[];
  status: 'pending' | 'approved' | 'rejected' | 'correction_requested';
  approvedAt?: Date;
  approvedBy?: mongoose.Types.ObjectId;
  rejectedAt?: Date;
  rejectedBy?: mongoose.Types.ObjectId;
  rejectionReason?: string;
  verificationReport?: IProductVerificationReport;
  adminReview?: IAdminReview;
  blockchainStatus?: 'not_registered' | 'pending' | 'registered' | 'failed';
  blockchainProductHash?: string;
  blockchainTransactionHash?: string;
  blockchainContractAddress?: string;
  blockchainBlockNumber?: number;
  blockchainRegisteredAt?: Date;
  blockchainErrorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ProductImageSchema: Schema = new Schema(
  {
    viewType: { type: String, required: true, trim: true },
    url: { type: String, required: true, trim: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    embedding: { type: [Number], required: false },
    sha256: { type: String, required: false },
    pHash: { type: String, required: false }
  },
  { _id: false }
);

const DuplicateCandidateSchema: Schema = new Schema(
  {
    productId: { type: String, required: true },
    productName: { type: String, required: true },
    artisanName: { type: String, default: 'Master Artisan' },
    giCategory: { type: String, default: '' },
    similarityScore: { type: Number, required: true },
    matchedView: { type: String },
    matchedImageUrl: { type: String },
    sourceView: { type: String },
    isRegisteredOnChain: { type: Boolean, default: false },
    matchReasons: { type: [String], default: [] },
    matchType: {
      type: String,
      enum: ['exact_photo', 'perceptual_photo', 'visual_motif', 'hash_collision'],
      default: 'visual_motif'
    },
    exactImageMatch: { type: Boolean, default: false },
    perceptualImageMatch: { type: Boolean, default: false },
    pHashDistance: { type: Number, required: false }
  },
  { _id: false }
);

const VerificationReportSchema: Schema = new Schema(
  {
    status: {
      type: String,
      enum: ['pending', 'clear', 'flagged', 'confirmed_duplicate', 'failed'],
      default: 'pending'
    },
    maxSimilarityScore: { type: Number, default: 0 },
    analyzedAt: { type: Date, default: Date.now },
    modelVersion: { type: String, default: 'Xenova/clip-vit-base-patch32' },
    matchedProductId: { type: String },
    matchedViewType: { type: String },
    findings: { type: String, default: '' },
    recommendation: { type: String, default: '' },
    rankedCandidates: { type: [DuplicateCandidateSchema], default: [] },
    blockchainConflictDetected: { type: Boolean, default: false },
    blockchainConflictDetails: { type: String },
    photoReuseDetected: { type: Boolean, default: false },
    exactPhotoMatchDetected: { type: Boolean, default: false },
    perceptualPhotoMatchDetected: { type: Boolean, default: false },
    categoryMismatchWarning: { type: Boolean, default: false },
    scopeLimitation: { type: String, required: false },
    visualMotifScreeningSkipped: { type: Boolean, default: false },
    evidenceReport: { type: Schema.Types.Mixed, required: false }
  },
  { _id: false }
);

const AdminReviewSchema: Schema = new Schema(
  {
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'Artisan' },
    reviewedAt: { type: Date },
    action: { type: String, enum: ['approved', 'rejected', 'correction_requested'] },
    decisionReason: { type: String, trim: true },
    overrideJustification: { type: String, trim: true },
    reviewType: { type: String, enum: ['standard', 'override', 'exceptional', 'automated'], default: 'standard' }
  },
  { _id: false }
);

const ProductSchema: Schema = new Schema(
  {
    artisanId: {
      type: Schema.Types.ObjectId,
      ref: 'Artisan',
      required: [true, 'Artisan ID is required'],
      index: true
    },
    productName: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true
    },
    giCategory: {
      type: String,
      required: [true, 'GI Category is required'],
      trim: true
    },
    creationDate: {
      type: Date,
      required: [true, 'Creation date is required']
    },
    placeOfOrigin: {
      type: String,
      required: [true, 'Place of origin is required'],
      trim: true
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true
    },
    images: {
      type: [ProductImageSchema],
      required: [true, 'Product images are required'],
      validate: [
        (val: IProductImage[]) => val.length >= 4 && val.length <= 5,
        'Product must contain between 4 and 5 reference images'
      ]
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'correction_requested'],
      default: 'pending'
    },
    approvedAt: {
      type: Date
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'Artisan'
    },
    rejectedAt: {
      type: Date
    },
    rejectedBy: {
      type: Schema.Types.ObjectId,
      ref: 'Artisan'
    },
    rejectionReason: {
      type: String,
      trim: true
    },
    verificationReport: {
      type: VerificationReportSchema,
      required: false
    },
    adminReview: {
      type: AdminReviewSchema,
      required: false
    },
    blockchainStatus: {
      type: String,
      enum: ['not_registered', 'pending', 'registered', 'failed'],
      default: 'not_registered'
    },
    blockchainProductHash: {
      type: String,
      trim: true
    },
    blockchainTransactionHash: {
      type: String,
      trim: true
    },
    blockchainContractAddress: {
      type: String,
      trim: true
    },
    blockchainBlockNumber: {
      type: Number
    },
    blockchainRegisteredAt: {
      type: Date
    },
    blockchainErrorMessage: {
      type: String,
      trim: true
    }
  },
  {
    timestamps: true
  }
);


export const Product = mongoose.model<IProduct>('Product', ProductSchema);
