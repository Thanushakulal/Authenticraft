import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Artisan } from '../models/Artisan.js';
import { AuthRequest } from '../middleware/authMiddleware.js';
import { validatePasswordPolicy } from '../utils/passwordPolicy.js';

const generateToken = (id: string, role: string): string => {
  const secret = process.env.JWT_SECRET || 'default_jwt_secret';
  return jwt.sign({ id, role }, secret, { expiresIn: '7d' });
};

const handleDbError = (error: any, res: Response, next: NextFunction): boolean => {
  if (
    error.name === 'MongooseServerSelectionError' ||
    error.name === 'MongoNetworkError' ||
    error.message?.includes('SSL alert') ||
    error.message?.includes('ECONNREFUSED') ||
    error.message?.includes('tlsv1 alert')
  ) {
    res.status(503).json({
      success: false,
      message: 'Database connection error. Please ensure your current IP address is whitelisted on MongoDB Atlas (0.0.0.0/0).'
    });
    return true;
  }
  return false;
};

export const registerArtisan = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { fullName, email, phone, password, confirmPassword, preferredLanguage } = req.body;

    if (!fullName || !email || !phone || !password) {
      res.status(400).json({
        success: false,
        message: 'Full name, email, phone, and password are required'
      });
      return;
    }

    const passwordValidation = validatePasswordPolicy(password, confirmPassword);
    if (!passwordValidation.isValid) {
      res.status(400).json({
        success: false,
        message: passwordValidation.errors[0],
        errors: passwordValidation.errors,
        requirements: passwordValidation.requirements
      });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingArtisan = await Artisan.findOne({ email: normalizedEmail });

    if (existingArtisan) {
      res.status(409).json({
        success: false,
        message: 'An account with this email address already exists'
      });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const artisan = new Artisan({
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      passwordHash,
      preferredLanguage: preferredLanguage || 'English',
      role: 'artisan',
      isApproved: false
    });

    await artisan.save();

    const token = generateToken(artisan._id.toString(), artisan.role);

    res.status(201).json({
      success: true,
      message: 'Artisan registered successfully',
      token,
      artisan: {
        id: artisan._id.toString(),
        fullName: artisan.fullName,
        email: artisan.email,
        phone: artisan.phone,
        preferredLanguage: artisan.preferredLanguage,
        role: artisan.role,
        isApproved: artisan.isApproved
      }
    });
  } catch (error: any) {
    if (!handleDbError(error, res, next)) {
      next(error);
    }
  }
};

export const loginArtisan = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({
        success: false,
        message: 'Email and password are required'
      });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const artisan = await Artisan.findOne({ email: normalizedEmail });

    if (!artisan) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
      return;
    }

    const isMatch = await bcrypt.compare(password, artisan.passwordHash);

    if (!isMatch) {
      res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
      return;
    }

    const token = generateToken(artisan._id.toString(), artisan.role);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      artisan: {
        id: artisan._id.toString(),
        fullName: artisan.fullName,
        email: artisan.email,
        phone: artisan.phone,
        preferredLanguage: artisan.preferredLanguage,
        role: artisan.role,
        isApproved: artisan.isApproved
      }
    });
  } catch (error: any) {
    if (!handleDbError(error, res, next)) {
      next(error);
    }
  }
};

export const getCurrentUser = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated'
      });
      return;
    }

    const artisan = await Artisan.findById(userId);

    if (!artisan) {
      res.status(404).json({
        success: false,
        message: 'Artisan profile not found'
      });
      return;
    }

    res.status(200).json({
      success: true,
      artisan: {
        id: artisan._id.toString(),
        fullName: artisan.fullName,
        email: artisan.email,
        phone: artisan.phone,
        preferredLanguage: artisan.preferredLanguage,
        role: artisan.role,
        isApproved: artisan.isApproved
      }
    });
  } catch (error: any) {
    if (!handleDbError(error, res, next)) {
      next(error);
    }
  }
};
