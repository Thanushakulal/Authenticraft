import mongoose, { Schema, Document } from 'mongoose';

export interface IArtisan extends Document {
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  preferredLanguage?: string;
  role: string;
  isApproved: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ArtisanSchema: Schema = new Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required']
    },
    preferredLanguage: {
      type: String,
      default: 'English',
      trim: true
    },
    role: {
      type: String,
      default: 'artisan',
      enum: ['artisan', 'buyer', 'admin']
    },
    isApproved: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

export const Artisan = mongoose.model<IArtisan>('Artisan', ArtisanSchema);
