import { Response, NextFunction } from 'express';
import { Product, IProductImage } from '../models/Product.js';
import { AuthRequest } from '../middleware/authMiddleware.js';
import { blockchainService } from '../services/blockchainService.js';
import { aiVerificationService } from '../services/aiVerificationService.js';
import { formatImageUrl, getBackendBaseUrl } from '../utils/urlHelper.js';

export const createProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const artisanId = req.user?.id;

    if (!artisanId) {
      res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
      return;
    }

    const { productName, giCategory, creationDate, placeOfOrigin, origin, description } = req.body;
    const finalOrigin = placeOfOrigin || origin;

    if (!productName || !giCategory || !creationDate || !finalOrigin || !description) {
      res.status(400).json({
        success: false,
        message: 'Product name, GI category, creation date, place of origin, and description are required'
      });
      return;
    }

    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;

    if (!files || !files['front'] || !files['back'] || !files['side'] || !files['detail']) {
      res.status(400).json({
        success: false,
        message: 'Fewer than 4 required product view images provided. Front, Back, Side, and Detail views are required.'
      });
      return;
    }

    const viewSlots = ['front', 'back', 'side', 'detail', 'additional'] as const;
    const imageObjects: IProductImage[] = [];

    for (const viewType of viewSlots) {
      const fileList = files[viewType];
      if (fileList && fileList.length > 0) {
        const file = fileList[0];
        imageObjects.push({
          viewType,
          url: `/uploads/products/${file.filename}`,
          originalName: file.originalname,
          mimeType: file.mimetype
        });
      }
    }

    if (imageObjects.length < 4) {
      res.status(400).json({
        success: false,
        message: 'Minimum of 4 reference images required.'
      });
      return;
    }

    const product = new Product({
      artisanId,
      productName: productName.trim(),
      giCategory: giCategory.trim(),
      creationDate: new Date(creationDate),
      placeOfOrigin: finalOrigin.trim(),
      description: description.trim(),
      images: imageObjects,
      status: 'pending',
      verificationReport: {
        status: 'pending',
        maxSimilarityScore: 0,
        analyzedAt: new Date(),
        modelVersion: 'Xenova/clip-vit-base-patch32',
        findings: 'Automated AI duplicate verification is in progress...',
        recommendation: 'Awaiting duplicate candidate analysis before admin review.',
        rankedCandidates: []
      }
    });

    await product.save();

    // Trigger AI duplicate verification in background without blocking HTTP response
    aiVerificationService.verifyProductForDuplicates(product._id.toString()).catch((aiErr) => {
      console.error(`❌ [productController] AI duplicate verification failed for ${product._id}:`, aiErr?.message || aiErr);
    });

    const baseUrl = getBackendBaseUrl(req);
    const formattedImages = product.images.map((img) => formatImageUrl(img.url, baseUrl));

    res.status(201).json({
      success: true,
      message: 'Product submitted successfully',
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
        verificationStatus: 'Pending',
        verificationReport: product.verificationReport,
        createdAt: product.createdAt.toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
};

export const getMyProducts = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const artisanId = req.user?.id;

    if (!artisanId) {
      res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
      return;
    }

    const products = await Product.find({ artisanId }).sort({ createdAt: -1 }).populate('artisanId', 'fullName email phone preferredLanguage');

    for (const p of products) {
      if (p.status === 'approved' && p.blockchainStatus !== 'registered' && blockchainService.isConfigured()) {
        try {
          const isRegOnChain = await blockchainService.isProductRegistered(p._id.toString());
          if (isRegOnChain) {
            const onChainData = await blockchainService.getProduct(p._id.toString());
            p.blockchainStatus = 'registered';
            p.blockchainProductHash = onChainData.productHash;
            p.blockchainRegisteredAt = p.blockchainRegisteredAt || new Date(onChainData.timestamp * 1000);
            await p.save();
          }
        } catch {
          // Ignore non-blocking background check errors
        }
      }
    }

    const baseUrl = getBackendBaseUrl(req);
    const formattedProducts = products.map((p) => {
      const formattedImages = p.images.map((img) => formatImageUrl(img.url, baseUrl));
      const artisanObj = p.artisanId as any;
      const artisanOwnerId = artisanObj?._id ? artisanObj._id.toString() : p.artisanId.toString();

      return {
        id: p._id.toString(),
        productId: p._id.toString(),
        artisanId: artisanOwnerId,
        artisanName: artisanObj?.fullName || 'Master Artisan',
        productName: p.productName,
        giCategory: p.giCategory,
        creationDate: p.creationDate.toISOString().split('T')[0],
        placeOfOrigin: p.placeOfOrigin,
        origin: p.placeOfOrigin,
        description: p.description,
        images: p.images,
        productImages: formattedImages,
        status: p.status,
        verificationStatus: p.status === 'approved'
          ? 'Approved'
          : p.status === 'rejected'
          ? 'Rejected'
          : p.status === 'correction_requested'
          ? 'Correction Requested'
          : 'Pending',
        rejectionReason: p.rejectionReason,
        verificationReport: p.verificationReport,
        adminReview: p.adminReview,
        blockchainStatus: p.blockchainStatus || 'not_registered',
        blockchainProductHash: p.blockchainProductHash,
        blockchainTransactionHash: p.blockchainTransactionHash,
        blockchainTransactionId: p.blockchainTransactionHash || undefined,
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

export const getProductById = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const artisanId = req.user?.id;
    const { id } = req.params;

    if (!artisanId) {
      res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
      return;
    }

    const product = await Product.findById(id).populate('artisanId', 'fullName email phone preferredLanguage');

    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product not found'
      });
      return;
    }

    const artisanObj = product.artisanId as any;
    const artisanOwnerId = artisanObj?._id ? artisanObj._id.toString() : product.artisanId.toString();

    // Security Check: Artisan can only retrieve their own product
    if (artisanOwnerId !== artisanId) {
      res.status(403).json({
        success: false,
        message: 'Access denied. You can only access your own products.'
      });
      return;
    }

    if (product.status === 'approved' && product.blockchainStatus !== 'registered' && blockchainService.isConfigured()) {
      try {
        const isRegOnChain = await blockchainService.isProductRegistered(product._id.toString());
        if (isRegOnChain) {
          const onChainData = await blockchainService.getProduct(product._id.toString());
          product.blockchainStatus = 'registered';
          product.blockchainProductHash = onChainData.productHash;
          product.blockchainRegisteredAt = product.blockchainRegisteredAt || new Date(onChainData.timestamp * 1000);
          await product.save();
        }
      } catch {
        // Ignore non-blocking background check errors
      }
    }

    const baseUrl = getBackendBaseUrl(req);
    const formattedImages = product.images.map((img) => formatImageUrl(img.url, baseUrl));

    res.status(200).json({
      success: true,
      product: {
        id: product._id.toString(),
        productId: product._id.toString(),
        artisanId: artisanOwnerId,
        artisanName: artisanObj?.fullName || 'Master Artisan',
        productName: product.productName,
        giCategory: product.giCategory,
        creationDate: product.creationDate.toISOString().split('T')[0],
        placeOfOrigin: product.placeOfOrigin,
        origin: product.placeOfOrigin,
        description: product.description,
        images: product.images,
        productImages: formattedImages,
        status: product.status,
        verificationStatus: product.status === 'approved'
          ? 'Approved'
          : product.status === 'rejected'
          ? 'Rejected'
          : product.status === 'correction_requested'
          ? 'Correction Requested'
          : 'Pending',
        rejectionReason: product.rejectionReason,
        verificationReport: product.verificationReport,
        adminReview: product.adminReview,
        blockchainStatus: product.blockchainStatus || 'not_registered',
        blockchainProductHash: product.blockchainProductHash,
        blockchainTransactionHash: product.blockchainTransactionHash,
        blockchainTransactionId: product.blockchainTransactionHash || undefined,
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

export const updateAndResubmitProduct = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const artisanId = req.user?.id;
    const { id } = req.params;

    if (!artisanId) {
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

    // Security Check: Artisan can only update their own product
    if (product.artisanId.toString() !== artisanId) {
      res.status(403).json({
        success: false,
        message: 'Access denied: You can only edit your own products'
      });
      return;
    }

    if (product.status === 'approved') {
      res.status(400).json({
        success: false,
        message: 'Approved products registered on the blockchain cannot be modified.'
      });
      return;
    }

    const { productName, giCategory, creationDate, placeOfOrigin, origin, description } = req.body;
    const finalOrigin = placeOfOrigin || origin;

    if (productName && typeof productName === 'string' && productName.trim()) {
      product.productName = productName.trim();
    }
    if (giCategory && typeof giCategory === 'string' && giCategory.trim()) {
      product.giCategory = giCategory.trim();
    }
    if (creationDate) {
      product.creationDate = new Date(creationDate);
    }
    if (finalOrigin && typeof finalOrigin === 'string' && finalOrigin.trim()) {
      product.placeOfOrigin = finalOrigin.trim();
    }
    if (description && typeof description === 'string' && description.trim()) {
      product.description = description.trim();
    }

    // Handle replacement view images if uploaded
    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    if (files) {
      const viewSlots = ['front', 'back', 'side', 'detail', 'additional'] as const;
      for (const viewType of viewSlots) {
        const fileList = files[viewType];
        if (fileList && fileList.length > 0) {
          const file = fileList[0];
          const newImage: IProductImage = {
            viewType,
            url: `/uploads/products/${file.filename}`,
            originalName: file.originalname,
            mimeType: file.mimetype
          };

          const existingIndex = product.images.findIndex((img) => img.viewType === viewType);
          if (existingIndex >= 0) {
            product.images[existingIndex] = newImage;
          } else {
            product.images.push(newImage);
          }
        }
      }
    }

    if (product.images.length < 4) {
      res.status(400).json({
        success: false,
        message: 'Minimum of 4 reference images required.'
      });
      return;
    }

    // Reset status to pending and re-initialize verification report
    product.status = 'pending';
    product.rejectionReason = undefined;
    product.verificationReport = {
      status: 'pending',
      maxSimilarityScore: 0,
      analyzedAt: new Date(),
      modelVersion: 'Xenova/clip-vit-base-patch32',
      findings: 'Automated AI duplicate verification is in progress for corrected product...',
      recommendation: 'Awaiting duplicate candidate analysis before admin review.',
      rankedCandidates: []
    };

    await product.save();

    // Trigger AI duplicate verification in background without blocking HTTP response
    aiVerificationService.verifyProductForDuplicates(product._id.toString()).catch((aiErr) => {
      console.error(`❌ [productController] AI duplicate verification failed for resubmitted product ${product._id}:`, aiErr?.message || aiErr);
    });

    const baseUrl = getBackendBaseUrl(req);
    const formattedImages = product.images.map((img) => formatImageUrl(img.url, baseUrl));

    res.status(200).json({
      success: true,
      message: 'Product corrected and resubmitted successfully for GI verification',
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
        verificationStatus: 'Pending',
        rejectionReason: product.rejectionReason,
        verificationReport: product.verificationReport,
        adminReview: product.adminReview,
        createdAt: product.createdAt.toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
};

