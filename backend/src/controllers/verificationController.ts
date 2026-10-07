import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { Product } from '../models/Product.js';
import { blockchainService } from '../services/blockchainService.js';
import { aiVerificationService } from '../services/aiVerificationService.js';

export const verifyProduct = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { productId } = req.params;

    if (!productId || typeof productId !== 'string' || !productId.trim()) {
      res.status(400).json({
        success: false,
        status: 'not_found',
        message: 'Product ID parameter is required'
      });
      return;
    }

    const cleanProductId = productId.trim();

    // Validate MongoDB ObjectId format if applicable
    if (!mongoose.Types.ObjectId.isValid(cleanProductId)) {
      res.status(404).json({
        success: false,
        status: 'not_found',
        message: 'Invalid Product ID format'
      });
      return;
    }

    // Step 1: Find product in MongoDB
    const product = await Product.findById(cleanProductId).populate('artisanId', 'fullName preferredLanguage');

    if (!product) {
      res.status(404).json({
        success: false,
        status: 'not_found',
        message: 'We could not find this product in the AuthentiCraft registry.'
      });
      return;
    }

    const reqHost = req.get('host') || 'localhost:5000';
    const reqProtocol = req.protocol || 'http';
    const serverBaseUrl = process.env.BACKEND_URL || `${reqProtocol}://${reqHost}`;

    const artisanObj = product.artisanId as any;
    const formattedImages = product.images.map((img) =>
      img.url.startsWith('http') ? img.url : `${serverBaseUrl}${img.url}`
    );

    const rawDate = product.creationDate as any;
    const formattedCreationDate = rawDate instanceof Date && !isNaN(rawDate.getTime())
      ? rawDate.toISOString().split('T')[0]
      : typeof rawDate === 'string'
      ? rawDate.split('T')[0]
      : new Date(rawDate).toISOString().split('T')[0];

    const baseProductPayload = {
      id: product._id.toString(),
      productId: product._id.toString(),
      productName: product.productName,
      giCategory: product.giCategory,
      placeOfOrigin: product.placeOfOrigin,
      creationDate: formattedCreationDate,
      description: product.description,
      artisanName: artisanObj?.fullName || 'Master Artisan',
      images: formattedImages,
      status: product.status
    };

    // Step 2: Check product approval status in MongoDB
    if (product.status !== 'approved') {
      res.status(200).json({
        success: true,
        status: 'not_verified',
        message: 'This product has not been approved by the GI Admin.',
        product: baseProductPayload
      });
      return;
    }

    // Step 3: Check database blockchain status
    if (product.blockchainStatus === 'not_registered' || !product.blockchainStatus) {
      res.status(200).json({
        success: true,
        status: 'not_registered',
        message: 'This product exists in the system but is not registered on the blockchain.',
        product: baseProductPayload
      });
      return;
    }

    if (product.blockchainStatus === 'failed') {
      res.status(200).json({
        success: true,
        status: 'not_registered',
        message: 'Blockchain registration for this product failed during approval.',
        product: baseProductPayload
      });
      return;
    }

    // Step 4: Check if read-only blockchain service is configured
    const bcStatus = blockchainService.getStatus();
    if (!bcStatus.rpcConfigured || !bcStatus.contractAddressConfigured) {
      res.status(200).json({
        success: true,
        status: 'unavailable',
        message: 'We could not connect to the blockchain verification service. Please try again later.',
        product: baseProductPayload
      });
      return;
    }

    // Step 5: Perform read-only blockchain checks on Sepolia
    let isRegistered = false;
    let onChainHash = '';

    try {
      isRegistered = await blockchainService.isProductRegistered(cleanProductId);
      if (isRegistered) {
        onChainHash = await blockchainService.getProductHash(cleanProductId);
      }
    } catch (err: any) {
      res.status(200).json({
        success: true,
        status: 'unavailable',
        message: 'We could not connect to the blockchain verification service. Please try again later.',
        product: baseProductPayload
      });
      return;
    }

    if (!isRegistered || !onChainHash) {
      res.status(200).json({
        success: true,
        status: 'not_registered',
        message: 'Product registration record not found on the Ethereum Sepolia contract.',
        product: baseProductPayload,
        blockchain: {
          registered: false,
          hashMatch: false,
          contractAddress: product.blockchainContractAddress || bcStatus.contractAddress
        }
      });
      return;
    }

    // Step 6: Generate expected hash from trusted MongoDB product fields
    const artisanIdStr = artisanObj?._id
      ? artisanObj._id.toString()
      : product.artisanId.toString();

    const expectedHash = blockchainService.generateProductHash({
      productId: product._id.toString(),
      artisanId: artisanIdStr,
      giCategory: product.giCategory,
      creationDate: product.creationDate.toISOString().split('T')[0],
      placeOfOrigin: product.placeOfOrigin
    });

    // Step 7: Compare expected hash with on-chain hash
    const isHashMatch = expectedHash.toLowerCase() === onChainHash.toLowerCase();

    if (isHashMatch) {
      res.status(200).json({
        success: true,
        status: 'authentic',
        message: 'Product authenticity verified successfully against Ethereum Sepolia record.',
        product: baseProductPayload,
        blockchain: {
          registered: true,
          hashMatch: true,
          expectedHash,
          onChainHash,
          transactionHash: product.blockchainTransactionHash || null,
          contractAddress: product.blockchainContractAddress || bcStatus.contractAddress,
          blockNumber: product.blockchainBlockNumber || null,
          registeredAt: product.blockchainRegisteredAt ? product.blockchainRegisteredAt.toISOString() : undefined
        }
      });
    } else {
      res.status(200).json({
        success: true,
        status: 'suspicious',
        message: 'Blockchain verification failed. The product information does not match the registered blockchain record.',
        product: baseProductPayload,
        blockchain: {
          registered: true,
          hashMatch: false,
          expectedHash,
          onChainHash,
          contractAddress: product.blockchainContractAddress || bcStatus.contractAddress
        }
      });
    }
  } catch (error) {
    next(error);
  }
};

export const analyzeProductImage = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const productId = req.body.productId || req.params.productId;

    if (!productId || typeof productId !== 'string' || !productId.trim()) {
      res.status(400).json({
        success: false,
        serviceConnected: true,
        message: 'Product ID is required for AI visual comparison'
      });
      return;
    }

    const cleanProductId = productId.trim();

    if (!mongoose.Types.ObjectId.isValid(cleanProductId)) {
      res.status(404).json({
        success: false,
        serviceConnected: true,
        message: 'Product not found in registry'
      });
      return;
    }

    // Step 1: Retrieve trusted Product record from MongoDB
    const product = await Product.findById(cleanProductId);

    if (!product) {
      res.status(404).json({
        success: false,
        serviceConnected: true,
        message: 'Product not found in registry'
      });
      return;
    }

    if (product.status !== 'approved') {
      res.status(400).json({
        success: false,
        serviceConnected: true,
        message: 'Product must be approved by GI Admin before running AI visual comparison'
      });
      return;
    }

    if (!product.images || product.images.length === 0) {
      res.status(400).json({
        success: false,
        serviceConnected: true,
        message: 'No registered reference images found for this product'
      });
      return;
    }

    // Step 2: Extract buyer image buffer from req.file or req.body base64
    let buyerBuffer: Buffer | null = null;

    if (req.file && req.file.buffer) {
      buyerBuffer = req.file.buffer;
    } else if (req.body.buyerImage && typeof req.body.buyerImage === 'string') {
      const base64Str = req.body.buyerImage;
      const matches = base64Str.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (matches && matches[2]) {
        buyerBuffer = Buffer.from(matches[2], 'base64');
      } else {
        buyerBuffer = Buffer.from(base64Str, 'base64');
      }
    }

    if (!buyerBuffer || buyerBuffer.length === 0) {
      res.status(400).json({
        success: false,
        serviceConnected: true,
        message: 'Buyer product photo is required for AI analysis'
      });
      return;
    }

    if (buyerBuffer.length > 5 * 1024 * 1024) {
      res.status(400).json({
        success: false,
        serviceConnected: true,
        message: 'Image size exceeds maximum 5 MB limit'
      });
      return;
    }

    // Validate image format using magic number header inspection
    const isJpeg = buyerBuffer[0] === 0xFF && buyerBuffer[1] === 0xD8;
    const isPng = buyerBuffer[0] === 0x89 && buyerBuffer[1] === 0x50 && buyerBuffer[2] === 0x4E && buyerBuffer[3] === 0x47;
    const isWebp = buyerBuffer.length >= 12 && buyerBuffer[8] === 0x57 && buyerBuffer[9] === 0x45 && buyerBuffer[10] === 0x42 && buyerBuffer[11] === 0x50;

    if (!isJpeg && !isPng && !isWebp) {
      res.status(400).json({
        success: false,
        serviceConnected: true,
        message: 'Invalid image format. Supported formats are JPG, PNG, and WEBP'
      });
      return;
    }

    // Step 3: Run CLIP visual search across approved reference corpus in MongoDB
    const corpusResult = await aiVerificationService.searchApprovedCorpus(cleanProductId, buyerBuffer);

    res.status(200).json({
      success: true,
      serviceConnected: true,
      similarityScore: corpusResult.qrProduct.visualScore,
      qrProduct: corpusResult.qrProduct,
      bestVisualMatch: corpusResult.bestVisualMatch,
      topMatches: corpusResult.topMatches,
      assessment: corpusResult.bestVisualMatch.assessment,
      message: corpusResult.bestVisualMatch.message,
      disclaimer: corpusResult.disclaimer
    });
  } catch (error: any) {
    console.error('AI Analysis Controller Error:', error);
    res.status(500).json({
      success: false,
      serviceConnected: true,
      message: 'AI visual analysis service encountered an error processing the image'
    });
  }
};

