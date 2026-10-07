import mongoose, { Schema, Document } from 'mongoose';

export interface IProductImage {
  viewType: string;
  url: string;
  originalName: string;
  mimeType: string;
  embedding?: number[];
}

export interface IProduct extends Document {
  artisanId: mongoose.Types.ObjectId;
  productName: string;
  giCategory: string;
  creationDate: Date;
  placeOfOrigin: string;
  description: string;
  images: IProductImage[];
  status: 'pending' | 'approved' | 'rejected';
  approvedAt?: Date;
  approvedBy?: mongoose.Types.ObjectId;
  rejectedAt?: Date;
  rejectedBy?: mongoose.Types.ObjectId;
  rejectionReason?: string;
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
    embedding: { type: [Number], required: false }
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
      enum: ['pending', 'approved', 'rejected'],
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
