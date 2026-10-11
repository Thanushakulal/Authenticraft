import { Response, NextFunction } from 'express';
import { Product } from '../models/Product.js';
import { Artisan } from '../models/Artisan.js';
import { AuthRequest } from '../middleware/authMiddleware.js';
import { blockchainService } from '../services/blockchainService.js';
import { formatImageUrl, getBackendBaseUrl } from '../utils/urlHelper.js';

export const getPendingProducts = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const products = await Product.find({ status: 'pending' })
      .populate('artisanId', 'fullName email phone preferredLanguage')
      .sort({ createdAt: -1 });

    const baseUrl = getBackendBaseUrl(req);
    const formattedProducts = products.map((p) => {
      const artisanObj = p.artisanId as any;
      const formattedImages = p.images.map((img) => formatImageUrl(img.url, baseUrl));

      return {
        id: p._id.toString(),
        productId: p._id.toString(),
        artisanId: artisanObj?._id?.toString() || p.artisanId.toString(),
        artisanName: artisanObj?.fullName || 'Master Artisan',
        artisanEmail: artisanObj?.email || '',
        artisanPhone: artisanObj?.phone || '',
        artisanLanguage: artisanObj?.preferredLanguage || 'English',
        productName: p.productName,
        giCategory: p.giCategory,
        creationDate: p.creationDate.toISOString().split('T')[0],
        placeOfOrigin: p.placeOfOrigin,
        origin: p.placeOfOrigin,
        description: p.description,
        images: p.images,
        productImages: formattedImages,
        status: p.status,
        verificationStatus: 'Pending',
        blockchainStatus: p.blockchainStatus || 'not_registered',
        blockchainProductHash: p.blockchainProductHash,
        blockchainTransactionHash: p.blockchainTransactionHash,
        blockchainContractAddress: p.blockchainContractAddress,
        blockchainBlockNumber: p.blockchainBlockNumber,
        blockchainRegisteredAt: p.blockchainRegisteredAt ? p.blockchainRegisteredAt.toISOString() : undefined,
        blockchainErrorMessage: p.blockchainErrorMessage,
        createdAt: p.createdAt.toISOString()
      };
    });

    res.status(200).json({
      success: true,
      products: formattedProducts
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminProductById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;

    const product = await Product.findById(id).populate('artisanId', 'fullName email phone preferredLanguage');

    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product not found'
      });
      return;
    }

    const baseUrl = getBackendBaseUrl(req);
    const artisanObj = product.artisanId as any;
    const formattedImages = product.images.map((img) => formatImageUrl(img.url, baseUrl));

    res.status(200).json({
      success: true,
      product: {
        id: product._id.toString(),
        productId: product._id.toString(),
        artisanId: artisanObj?._id?.toString() || product.artisanId.toString(),
        artisanName: artisanObj?.fullName || 'Master Artisan',
        artisanEmail: artisanObj?.email || '',
        artisanPhone: artisanObj?.phone || '',
        artisanLanguage: artisanObj?.preferredLanguage || 'English',
        productName: product.productName,
        giCategory: product.giCategory,
        creationDate: product.creationDate.toISOString().split('T')[0],
        placeOfOrigin: product.placeOfOrigin,
        origin: product.placeOfOrigin,
        description: product.description,
        images: product.images,
        productImages: formattedImages,
        status: product.status,
        verificationStatus: product.status === 'approved' ? 'Approved' : product.status === 'rejected' ? 'Rejected' : 'Pending',
        approvedAt: product.approvedAt ? product.approvedAt.toISOString() : undefined,
        approvedBy: product.approvedBy ? product.approvedBy.toString() : undefined,
        rejectedAt: product.rejectedAt ? product.rejectedAt.toISOString() : undefined,
        rejectedBy: product.rejectedBy ? product.rejectedBy.toString() : undefined,
        rejectionReason: product.rejectionReason,
        blockchainStatus: product.blockchainStatus || 'not_registered',
        blockchainProductHash: product.blockchainProductHash,
        blockchainTransactionHash: product.blockchainTransactionHash,
        blockchainContractAddress: product.blockchainContractAddress,
        blockchainBlockNumber: product.blockchainBlockNumber,
        blockchainRegisteredAt: product.blockchainRegisteredAt ? product.blockchainRegisteredAt.toISOString() : undefined,
        blockchainErrorMessage: product.blockchainErrorMessage,
        createdAt: product.createdAt.toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
};

export const approveProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const adminId = req.user?.id;
    const { id } = req.params;

    if (!adminId) {
      res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
      return;
    }

    const product = await Product.findById(id);

    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product not found'
      });
      return;
    }

    if (product.status !== 'pending') {
      res.status(400).json({
        success: false,
        message: `Product cannot be approved because its current status is '${product.status}'`
      });
      return;
    }

    // Step 1: Update MongoDB approval info
    product.status = 'approved';
    product.approvedAt = new Date();
    product.approvedBy = adminId as any;

    // Step 2: Generate deterministic product hash using existing productId
    const productIdStr = product._id.toString();
    const artisanIdStr = (product.artisanId as any)?._id
      ? (product.artisanId as any)._id.toString()
      : product.artisanId.toString();

    const productHash = blockchainService.generateProductHash({
      productId: productIdStr,
      artisanId: artisanIdStr,
      giCategory: product.giCategory,
      creationDate: product.creationDate.toISOString().split('T')[0],
      placeOfOrigin: product.placeOfOrigin
    });

    product.blockchainStatus = 'pending';
    product.blockchainProductHash = productHash;

    await product.save();

    let blockchainResult: any = null;
    let blockchainErrorMsg: string | null = null;

    // Step 3: Check blockchain configuration & attempt Sepolia transaction
    if (!blockchainService.isConfigured()) {
      blockchainErrorMsg = 'Blockchain service is not configured';
      product.blockchainStatus = 'failed';
      product.blockchainErrorMessage = blockchainErrorMsg || undefined;
      await product.save();
    } else {
      try {
        const txRes = await blockchainService.registerProduct(productIdStr, productHash);
        product.blockchainStatus = 'registered';
        product.blockchainProductHash = txRes.productHash;
        if (txRes.transactionHash) {
          product.blockchainTransactionHash = txRes.transactionHash;
        }
        if (txRes.contractAddress) {
          product.blockchainContractAddress = txRes.contractAddress;
        }
        if (txRes.blockNumber) {
          product.blockchainBlockNumber = txRes.blockNumber;
        }
        product.blockchainRegisteredAt = new Date();
        product.blockchainErrorMessage = undefined;
        await product.save();

        blockchainResult = {
          status: 'registered',
          productId: productIdStr,
          productHash: txRes.productHash,
          transactionHash: txRes.transactionHash,
          contractAddress: txRes.contractAddress,
          blockNumber: txRes.blockNumber,
          alreadyRegistered: txRes.alreadyRegistered
        };
      } catch (bcErr: any) {
        blockchainErrorMsg = bcErr.message || 'Blockchain transaction failed';
        product.blockchainStatus = 'failed';
        product.blockchainErrorMessage = blockchainErrorMsg || undefined;
        await product.save();
      }
    }

    const baseUrl = getBackendBaseUrl(req);
    const formattedImages = product.images.map((img) => formatImageUrl(img.url, baseUrl));

    const isBcSuccess = product.blockchainStatus === 'registered';

    res.status(200).json({
      success: true,
      message: isBcSuccess
        ? 'Product approved and registered on Ethereum Sepolia'
        : `Product approved in MongoDB, but blockchain registration failed: ${blockchainErrorMsg}`,
      product: {
        id: product._id.toString(),
        productId: product._id.toString(),
        artisanId: product.artisanId.toString(),
        productName: product.productName,
        giCategory: product.giCategory,
        creationDate: product.creationDate.toISOString().split('T')[0],
        placeOfOrigin: product.placeOfOrigin,
        origin: product.placeOfOrigin,
        description: product.description,
        images: product.images,
        productImages: formattedImages,
        status: product.status,
        verificationStatus: 'Approved',
        approvedAt: product.approvedAt ? product.approvedAt.toISOString() : new Date().toISOString(),
        approvedBy: product.approvedBy ? product.approvedBy.toString() : adminId,
        blockchainStatus: product.blockchainStatus,
        blockchainProductHash: product.blockchainProductHash,
        blockchainTransactionHash: product.blockchainTransactionHash,
        blockchainContractAddress: product.blockchainContractAddress,
        blockchainBlockNumber: product.blockchainBlockNumber,
        blockchainRegisteredAt: product.blockchainRegisteredAt ? product.blockchainRegisteredAt.toISOString() : undefined,
        blockchainErrorMessage: product.blockchainErrorMessage,
        updatedAt: product.updatedAt.toISOString()
      },
      blockchain: blockchainResult || {
        status: product.blockchainStatus,
        message: blockchainErrorMsg,
        productId: productIdStr,
        productHash: productHash
      }
    });
  } catch (error) {
    next(error);
  }
};

export const rejectProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const adminId = req.user?.id;
    const { id } = req.params;
    const { reason } = req.body;

    if (!adminId) {
      res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
      return;
    }

    if (!reason || typeof reason !== 'string' || !reason.trim()) {
      res.status(400).json({
        success: false,
        message: 'Rejection reason is required'
      });
      return;
    }

    const product = await Product.findById(id);

    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product not found'
      });
      return;
    }

    if (product.status !== 'pending') {
      res.status(400).json({
        success: false,
        message: `Product cannot be rejected because its current status is '${product.status}'`
      });
      return;
    }

    product.status = 'rejected';
    product.rejectionReason = reason.trim();
    product.rejectedAt = new Date();
    product.rejectedBy = adminId as any;
    product.blockchainStatus = 'not_registered';

    await product.save();

    const baseUrl = getBackendBaseUrl(req);
    const formattedImages = product.images.map((img) => formatImageUrl(img.url, baseUrl));

    res.status(200).json({
      success: true,
      message: 'Product rejected successfully',
      product: {
        id: product._id.toString(),
        productId: product._id.toString(),
        artisanId: product.artisanId.toString(),
        productName: product.productName,
        giCategory: product.giCategory,
        creationDate: product.creationDate.toISOString().split('T')[0],
        placeOfOrigin: product.placeOfOrigin,
        origin: product.placeOfOrigin,
        description: product.description,
        images: product.images,
        productImages: formattedImages,
        status: product.status,
        verificationStatus: 'Rejected',
        rejectionReason: product.rejectionReason,
        rejectedAt: product.rejectedAt ? product.rejectedAt.toISOString() : new Date().toISOString(),
        rejectedBy: product.rejectedBy ? product.rejectedBy.toString() : adminId,
        blockchainStatus: product.blockchainStatus,
        updatedAt: product.updatedAt.toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
};
