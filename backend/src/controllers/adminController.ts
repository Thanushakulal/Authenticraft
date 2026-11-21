import { Response, NextFunction } from 'express';
import { Product } from '../models/Product.js';
import { Artisan } from '../models/Artisan.js';
import { AuthRequest } from '../middleware/authMiddleware.js';
import { blockchainService, TransactionStatusResult } from '../services/blockchainService.js';
import { aiVerificationService, SIMILARITY_THRESHOLDS } from '../services/aiVerificationService.js';
import { productApprovalService } from '../services/productApprovalService.js';
import { formatImageUrl, getBackendBaseUrl } from '../utils/urlHelper.js';

// Concurrency locks to eliminate race conditions on reconciliation and retry
const activeReconciliations = new Set<string>();
const activeRetries = new Set<string>();

/**
 * Standardized response formatter for Admin Product responses.
 * Ensures consistent serialization of verificationReport, adminReview, and candidate image URLs.
 */
const formatProductResponse = (product: any, baseUrl: string, artisanObj?: any) => {
  const formattedImages = (product.images || []).map((img: any) => formatImageUrl(img.url, baseUrl));
  const artisan = artisanObj || product.artisanId;

  // Format candidate matched images if verification report exists
  let formattedReport = product.verificationReport;
  if (formattedReport && formattedReport.rankedCandidates) {
    const rawReport = formattedReport.toObject ? formattedReport.toObject() : formattedReport;
    formattedReport = {
      ...rawReport,
      rankedCandidates: (rawReport.rankedCandidates || []).map((c: any) => ({
        ...c,
        matchedImageUrl: c.matchedImageUrl ? formatImageUrl(c.matchedImageUrl, baseUrl) : ''
      }))
    };
  }

  return {
    id: product._id.toString(),
    productId: product._id.toString(),
    artisanId: artisan?._id?.toString() || product.artisanId?.toString(),
    artisanName: artisan?.fullName || 'Master Artisan',
    artisanEmail: artisan?.email || '',
    artisanPhone: artisan?.phone || '',
    artisanLanguage: artisan?.preferredLanguage || 'English',
    productName: product.productName,
    giCategory: product.giCategory,
    creationDate: product.creationDate ? new Date(product.creationDate).toISOString().split('T')[0] : '',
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
    approvedAt: product.approvedAt ? product.approvedAt.toISOString() : undefined,
    approvedBy: product.approvedBy ? product.approvedBy.toString() : undefined,
    rejectedAt: product.rejectedAt ? product.rejectedAt.toISOString() : undefined,
    rejectedBy: product.rejectedBy ? product.rejectedBy.toString() : undefined,
    rejectionReason: product.rejectionReason,
    verificationReport: formattedReport,
    adminReview: product.adminReview,
    blockchainStatus: product.blockchainStatus || 'not_registered',
    blockchainProductHash: product.blockchainProductHash,
    blockchainTransactionHash: product.blockchainTransactionHash,
    blockchainContractAddress: product.blockchainContractAddress,
    blockchainBlockNumber: product.blockchainBlockNumber,
    blockchainRegisteredAt: product.blockchainRegisteredAt ? product.blockchainRegisteredAt.toISOString() : undefined,
    blockchainErrorMessage: product.blockchainErrorMessage,
    createdAt: product.createdAt ? product.createdAt.toISOString() : new Date().toISOString(),
    updatedAt: product.updatedAt ? product.updatedAt.toISOString() : new Date().toISOString()
  };
};

const VALID_ADMIN_STATUS_FILTERS = ['pending', 'approved', 'correction_requested', 'rejected', 'all'] as const;
type AdminStatusFilter = typeof VALID_ADMIN_STATUS_FILTERS[number];

/**
 * Filterable GI Admin products list endpoint.
 * Supports status filtering: pending (default), approved, correction_requested, rejected, all.
 * Validates status query parameter and returns HTTP 400 on invalid input.
 */
export const getAdminProducts = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const rawStatus = (req.query.status as string || 'pending').toLowerCase().trim();

    if (!VALID_ADMIN_STATUS_FILTERS.includes(rawStatus as AdminStatusFilter)) {
      res.status(400).json({
        success: false,
        message: `Invalid status filter "${req.query.status}". Supported status filters: ${VALID_ADMIN_STATUS_FILTERS.join(', ')}`
      });
      return;
    }

    let statusCondition: any;
    if (rawStatus === 'pending') {
      // Default pending review queue: includes pending and correction_requested
      statusCondition = { $in: ['pending', 'correction_requested'] };
    } else if (rawStatus === 'approved') {
      statusCondition = 'approved';
    } else if (rawStatus === 'correction_requested') {
      statusCondition = 'correction_requested';
    } else if (rawStatus === 'rejected') {
      statusCondition = 'rejected';
    } else if (rawStatus === 'all') {
      // Return actual existing product records with valid known statuses
      statusCondition = { $in: ['pending', 'approved', 'correction_requested', 'rejected'] };
    }

    const products = await Product.find({ status: statusCondition })
      .populate('artisanId', 'fullName email phone preferredLanguage')
      .sort({ createdAt: -1 });

    const baseUrl = getBackendBaseUrl(req);
    const formattedProducts = products.map((p) => {
      const artisanObj = p.artisanId as any;
      return formatProductResponse(p, baseUrl, artisanObj);
    });

    res.status(200).json({
      success: true,
      filter: rawStatus,
      products: formattedProducts
    });
  } catch (error) {
    next(error);
  }
};

export const getPendingProducts = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const products = await Product.find({
      status: { $in: ['pending', 'correction_requested'] }
    })
      .populate('artisanId', 'fullName email phone preferredLanguage')
      .sort({ createdAt: -1 });

    const baseUrl = getBackendBaseUrl(req);
    const formattedProducts = products.map((p) => {
      const artisanObj = p.artisanId as any;
      return formatProductResponse(p, baseUrl, artisanObj);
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

    res.status(200).json({
      success: true,
      product: formatProductResponse(product, baseUrl, artisanObj)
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

    const report = (await Product.findById(id))?.verificationReport;
    const isHighRiskVisual =
      report?.status === 'confirmed_duplicate' ||
      (report?.maxSimilarityScore || 0) >= SIMILARITY_THRESHOLDS.CONFIRMED_DUPLICATE;
    const isExceptionalReviewRequested =
      req.body.exceptionalReview === true || req.body.isExceptionalReview === true;

    const reviewType = isExceptionalReviewRequested && isHighRiskVisual
      ? 'exceptional'
      : report?.status === 'flagged'
      ? 'override'
      : 'standard';

    const result = await productApprovalService.processProductApproval({
      productId: id,
      adminId,
      reviewType,
      decisionReason: req.body.decisionReason || req.body.reason,
      overrideJustification: req.body.overrideJustification,
      exceptionalReview: isExceptionalReviewRequested
    });

    if (!result.success) {
      res.status(result.statusCode).json({
        success: false,
        message: result.message
      });
      return;
    }

    const baseUrl = getBackendBaseUrl(req);
    const artisanObj = result.product?.artisanId as any;

    res.status(200).json({
      success: true,
      message: result.message,
      product: formatProductResponse(result.product, baseUrl, artisanObj),
      blockchain: result.blockchainResult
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

    const product = await Product.findById(id).populate('artisanId', 'fullName email phone preferredLanguage');

    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product not found'
      });
      return;
    }

    if (product.status !== 'pending' && product.status !== 'correction_requested') {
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
    product.adminReview = {
      reviewedBy: adminId as any,
      reviewedAt: new Date(),
      action: 'rejected',
      decisionReason: reason.trim()
    };
    product.blockchainStatus = 'not_registered';

    await product.save();

    const baseUrl = getBackendBaseUrl(req);
    const artisanObj = product.artisanId as any;

    res.status(200).json({
      success: true,
      message: 'Product rejected successfully',
      product: formatProductResponse(product, baseUrl, artisanObj)
    });
  } catch (error) {
    next(error);
  }
};

export const requestProductCorrection = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const adminId = req.user?.id;
    const { id } = req.params;
    const notes = req.body.notes || req.body.reason;

    if (!adminId) {
      res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
      return;
    }

    if (!notes || typeof notes !== 'string' || !notes.trim()) {
      res.status(400).json({
        success: false,
        message: 'Correction request notes are required'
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

    if (product.status !== 'pending' && product.status !== 'correction_requested') {
      res.status(400).json({
        success: false,
        message: `Cannot request correction for product with current status '${product.status}'`
      });
      return;
    }

    product.status = 'correction_requested';
    product.rejectionReason = notes.trim();
    product.rejectedAt = new Date();
    product.rejectedBy = adminId as any;
    product.adminReview = {
      reviewedBy: adminId as any,
      reviewedAt: new Date(),
      action: 'correction_requested',
      decisionReason: notes.trim()
    };

    await product.save();

    const baseUrl = getBackendBaseUrl(req);
    const artisanObj = product.artisanId as any;

    res.status(200).json({
      success: true,
      message: 'Product correction requested successfully',
      product: formatProductResponse(product, baseUrl, artisanObj)
    });
  } catch (error) {
    next(error);
  }
};

export const reanalyzeProduct = async (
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

    const report = await aiVerificationService.verifyProductForDuplicates(id);
    const updatedProduct = await Product.findById(id).populate('artisanId', 'fullName email phone preferredLanguage');
    const baseUrl = getBackendBaseUrl(req);
    const artisanObj = updatedProduct?.artisanId as any;

    res.status(200).json({
      success: true,
      message: 'AI duplicate analysis completed successfully',
      product: formatProductResponse(updatedProduct || product, baseUrl, artisanObj),
      verificationReport: report
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error?.message || 'Failed to re-analyze product'
    });
  }
};

/**
 * Protected read-only blockchain state reconciliation.
 * Reconciles on-chain registration state for approved products without broadcasting new transactions.
 * Safely recovers transaction metadata, resolves stranded pending states, and detects hash mismatches.
 */
export const reconcileBlockchainStatus = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { id } = req.params;
  const adminId = req.user?.id;

  if (!adminId) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return;
  }

  // Prevent concurrent reconciliation requests for the same product
  if (activeReconciliations.has(id)) {
    res.status(409).json({
      success: false,
      message: 'Conflict: Blockchain reconciliation is already in progress for this product'
    });
    return;
  }

  activeReconciliations.add(id);

  try {
    const product = await Product.findById(id).populate('artisanId', 'fullName email phone preferredLanguage');
    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    // Precondition 1: Product must already be approved by GI Admin
    if (product.status !== 'approved') {
      res.status(400).json({
        success: false,
        message: `Reconciliation blocked: Product must be approved by GI Admin before blockchain reconciliation. Current status: '${product.status}'.`
      });
      return;
    }

    // Precondition 2: Product must have a recorded cryptographic product hash
    if (!product.blockchainProductHash) {
      res.status(400).json({
        success: false,
        message: 'Reconciliation blocked: Product does not have a recorded cryptographic product hash from approval.'
      });
      return;
    }

    // Precondition 3: Verification report safeguards must remain intact
    if (!product.verificationReport || product.verificationReport.status === 'pending' || product.verificationReport.status === 'failed') {
      res.status(400).json({
        success: false,
        message: 'Reconciliation blocked: Product lacks a completed AI duplicate verification report.'
      });
      return;
    }

    // Precondition 4: Cryptographic conflict hard block cannot be bypassed
    if (product.verificationReport.blockchainConflictDetected) {
      res.status(400).json({
        success: false,
        message: 'Reconciliation strictly blocked: Product has an unresolved cryptographic provenance conflict.'
      });
      return;
    }

    if (!blockchainService.isConfigured()) {
      res.status(503).json({
        success: false,
        message: 'Blockchain service is not configured (missing RPC, private key, or contract address).'
      });
      return;
    }

    const productIdStr = product._id.toString();
    const expectedHash = product.blockchainProductHash.toLowerCase().trim();

    // Query on-chain state safely
    let isRegOnChain = false;
    try {
      isRegOnChain = await blockchainService.isProductRegistered(productIdStr);
    } catch (rpcErr: any) {
      console.error(`⚠️ [reconcileBlockchainStatus] RPC error querying isProductRegistered for ${productIdStr}:`, rpcErr?.message || rpcErr);
      res.status(502).json({
        success: false,
        message: `Blockchain RPC provider unavailable or returned an error: ${rpcErr.message}. Product state preserved without alteration.`
      });
      return;
    }

    const baseUrl = getBackendBaseUrl(req);
    const artisanObj = product.artisanId as any;

    if (isRegOnChain) {
      // Confirmed registered on-chain -> query and verify hash
      let onChainData: { productHash: string; timestamp: number; issuer: string };
      try {
        onChainData = await blockchainService.getProduct(productIdStr);
      } catch (getErr: any) {
        res.status(502).json({
          success: false,
          message: `Blockchain confirmed registered, but getProduct query failed: ${getErr.message}. Product state preserved.`
        });
        return;
      }

      const actualOnChainHash = onChainData.productHash.toLowerCase().trim();

      if (actualOnChainHash !== expectedHash) {
        // Critical hash mismatch: smart contract has a conflicting hash!
        product.blockchainStatus = 'failed';
        product.blockchainErrorMessage = `On-chain hash mismatch: Smart contract contains ${onChainData.productHash} but expected ${product.blockchainProductHash}`;
        await product.save();

        res.status(409).json({
          success: false,
          message: 'Integrity mismatch: On-chain product hash does not match registry record. Registration blocked.',
          onChainHash: onChainData.productHash,
          expectedHash: product.blockchainProductHash,
          product: formatProductResponse(product, baseUrl, artisanObj)
        });
        return;
      }

      // Hash verified! Update to registered
      product.blockchainStatus = 'registered';
      product.blockchainRegisteredAt = product.blockchainRegisteredAt || new Date(onChainData.timestamp * 1000);
      product.blockchainErrorMessage = undefined;

      // Recover transactionHash and blockNumber from event logs if missing
      if (!product.blockchainTransactionHash || !product.blockchainBlockNumber) {
        try {
          const eventLog = await blockchainService.getProductRegistrationEvent(productIdStr, product.blockchainProductHash);
          if (eventLog) {
            product.blockchainTransactionHash = product.blockchainTransactionHash || eventLog.transactionHash;
            product.blockchainBlockNumber = product.blockchainBlockNumber || eventLog.blockNumber;
          }
        } catch (eventErr) {
          console.warn(`⚠️ [reconcileBlockchainStatus] Event recovery non-fatal warning for ${productIdStr}:`, eventErr);
        }
      }

      await product.save();

      res.status(200).json({
        success: true,
        message: 'Blockchain state successfully reconciled: Product registration and cryptographic hash verified on-chain.',
        product: formatProductResponse(product, baseUrl, artisanObj)
      });
      return;
    } else {
      // Not registered on-chain -> Do NOT send transaction from reconciliation
      if (product.blockchainStatus === 'pending') {
        // Check if an in-flight transaction hash was recorded
        if (product.blockchainTransactionHash) {
          let txStatus: TransactionStatusResult;
          try {
            txStatus = await blockchainService.getTransactionStatus(product.blockchainTransactionHash);
          } catch (statusErr: any) {
            console.error(`⚠️ [reconcileBlockchainStatus] RPC error querying transaction status for ${product.blockchainTransactionHash}:`, statusErr?.message || statusErr);
            res.status(502).json({
              success: false,
              message: `Blockchain RPC provider error checking transaction status: ${statusErr.message}. State preserved in pending without alteration.`
            });
            return;
          }

          if (txStatus.status === 'pending') {
            // Transaction is confirmed in flight in the mempool!
            res.status(200).json({
              success: true,
              message: `Reconciliation: Transaction ${product.blockchainTransactionHash} is in flight in the mempool. State safely preserved in pending.`,
              product: formatProductResponse(product, baseUrl, artisanObj)
            });
            return;
          }

          if (txStatus.status === 'mined_success') {
            // Receipt indicates mined_success: re-verify on-chain state and hash before marking registered
            const recheckReg = await blockchainService.isProductRegistered(productIdStr).catch(() => false);
            if (recheckReg) {
              const onChainData = await blockchainService.getProduct(productIdStr);
              if (onChainData.productHash.toLowerCase().trim() === expectedHash) {
                product.blockchainStatus = 'registered';
                product.blockchainBlockNumber = txStatus.blockNumber || product.blockchainBlockNumber;
                product.blockchainRegisteredAt = new Date(onChainData.timestamp * 1000);
                product.blockchainErrorMessage = undefined;
                await product.save();

                res.status(200).json({
                  success: true,
                  message: 'Reconciliation: Transaction confirmed mined and verified on-chain. State updated to registered.',
                  product: formatProductResponse(product, baseUrl, artisanObj)
                });
                return;
              }
            }
          }

          if (txStatus.status === 'mined_reverted') {
            // Transaction definitely reverted on-chain (receipt.status === 0).
            // Safe to transition to failed because the transaction cannot be mined again.
            product.blockchainStatus = 'failed';
            product.blockchainErrorMessage = `Transaction ${product.blockchainTransactionHash} reverted on-chain (block ${txStatus.blockNumber || 'unknown'}). Safe for administrative retry.`;
            await product.save();

            res.status(200).json({
              success: true,
              message: 'Reconciliation: Transaction was confirmed reverted on-chain. State updated from pending to failed for safe retry.',
              product: formatProductResponse(product, baseUrl, artisanObj)
            });
            return;
          }

          // If txStatus.status === 'not_found' or ambiguous:
          // Preserve recoverable pending state unless confirmed
          res.status(200).json({
            success: true,
            message: `Reconciliation: Transaction ${product.blockchainTransactionHash} is not yet confirmed on-chain. State preserved in pending.`,
            product: formatProductResponse(product, baseUrl, artisanObj)
          });
          return;
        } else {
          // Transaction hash is missing, but on-chain registration is not confirmed.
          // Never mark failed solely because transaction hash is missing.
          // Preserve recoverable pending state until resolved by on-chain confirmation or event recovery.
          product.blockchainStatus = 'pending';
          product.blockchainErrorMessage = 'Product has no recorded transaction hash and is not yet registered on-chain. State preserved in pending for verification.';
          await product.save();

          res.status(200).json({
            success: true,
            message: 'Reconciliation: Product has no recorded transaction hash and is not yet confirmed on-chain. State safely preserved in pending.',
            product: formatProductResponse(product, baseUrl, artisanObj)
          });
          return;
        }
      }

      if (product.blockchainStatus === 'registered') {
        // State mismatch: DB thought registered, but not on contract
        product.blockchainStatus = 'failed';
        product.blockchainErrorMessage = 'State mismatch: Registry recorded product as registered, but smart contract does not contain this product ID.';
        await product.save();

        res.status(409).json({
          success: false,
          message: 'State mismatch: Smart contract does not contain this product ID. State corrected to failed.',
          product: formatProductResponse(product, baseUrl, artisanObj)
        });
        return;
      }

      // If already failed or not_registered, confirm read-only status
      res.status(200).json({
        success: true,
        message: `Reconciled: Confirmed product is not registered on-chain. Current blockchain status remains '${product.blockchainStatus}'.`,
        product: formatProductResponse(product, baseUrl, artisanObj)
      });
      return;
    }
  } catch (error) {
    next(error);
  } finally {
    activeReconciliations.delete(id);
  }
};

/**
 * Explicit admin retry endpoint for approved products whose blockchain registration failed.
 * Separate from read-only reconciliation. Checks preconditions explicitly and verifies on-chain state first.
 */
export const retryBlockchainRegistration = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  const { id } = req.params;
  const adminId = req.user?.id;

  if (!adminId) {
    res.status(401).json({ success: false, message: 'Authentication required' });
    return;
  }

  if (activeRetries.has(id)) {
    res.status(409).json({
      success: false,
      message: 'Conflict: Blockchain registration retry is already in progress for this product'
    });
    return;
  }

  // Atomic MongoDB claim across multi-instance deployments:
  // Only an approved product with blockchainStatus === 'failed' and no cryptographic conflict can be claimed.
  const claimFilter = {
    _id: id,
    status: 'approved',
    blockchainStatus: 'failed',
    blockchainProductHash: { $exists: true, $ne: '' },
    'verificationReport.blockchainConflictDetected': { $ne: true }
  };

  const claimedProduct = await Product.findOneAndUpdate(
    claimFilter,
    {
      $set: {
        blockchainStatus: 'pending',
        blockchainErrorMessage: 'Retry in progress...'
      }
    },
    { new: true }
  ).populate('artisanId', 'fullName email phone preferredLanguage');

  if (!claimedProduct) {
    const existing = await Product.findById(id);
    if (!existing) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }
    if (existing.blockchainStatus === 'pending' && existing.blockchainErrorMessage === 'Retry in progress...') {
      res.status(409).json({
        success: false,
        message: 'Conflict: Blockchain registration retry is already in progress for this product'
      });
      return;
    }
    if (existing.blockchainStatus === 'registered') {
      res.status(400).json({
        success: false,
        message: 'Product is already registered on the blockchain.'
      });
      return;
    }
    if (existing.status !== 'approved') {
      res.status(400).json({
        success: false,
        message: `Retry blocked: Only approved products can be registered on-chain. Current status: '${existing.status}'`
      });
      return;
    }
    if (existing.verificationReport?.blockchainConflictDetected) {
      res.status(400).json({
        success: false,
        message: 'Retry strictly prohibited: Cryptographic provenance conflict detected.'
      });
      return;
    }
    if (!existing.blockchainProductHash) {
      res.status(400).json({
        success: false,
        message: 'Retry blocked: Missing recorded product hash.'
      });
      return;
    }
    res.status(400).json({
      success: false,
      message: `Retry blocked: Product blockchain status must be 'failed' to retry. Current status: '${existing.blockchainStatus}'. Run reconciliation first if status is uncertain.`
    });
    return;
  }

  activeRetries.add(id);

  try {
    const baseUrl = getBackendBaseUrl(req);
    const artisanObj = claimedProduct.artisanId as any;

    if (!blockchainService.isConfigured()) {
      claimedProduct.blockchainStatus = 'failed';
      claimedProduct.blockchainErrorMessage = 'Blockchain service is not configured';
      await claimedProduct.save();

      res.status(503).json({
        success: false,
        message: 'Blockchain service is not configured'
      });
      return;
    }

    const productIdStr = claimedProduct._id.toString();

    // Precondition: Verify on-chain state first to prevent duplicate transaction
    const isAlreadyReg = await blockchainService.isProductRegistered(productIdStr);
    if (isAlreadyReg) {
      const onChainData = await blockchainService.getProduct(productIdStr);
      claimedProduct.blockchainStatus = 'registered';
      claimedProduct.blockchainRegisteredAt = new Date(onChainData.timestamp * 1000);
      claimedProduct.blockchainErrorMessage = undefined;

      // Recover event log metadata if possible
      try {
        const eventLog = await blockchainService.getProductRegistrationEvent(productIdStr, claimedProduct.blockchainProductHash);
        if (eventLog) {
          claimedProduct.blockchainTransactionHash = claimedProduct.blockchainTransactionHash || eventLog.transactionHash;
          claimedProduct.blockchainBlockNumber = claimedProduct.blockchainBlockNumber || eventLog.blockNumber;
        }
      } catch {}

      await claimedProduct.save();

      res.status(200).json({
        success: true,
        message: 'Product was already registered on-chain. State updated without sending new transaction.',
        product: formatProductResponse(claimedProduct, baseUrl, artisanObj)
      });
      return;
    }

    // Verify status of unresolved prior transaction if one was recorded
    if (claimedProduct.blockchainTransactionHash) {
      let priorTxStatus: TransactionStatusResult;
      try {
        priorTxStatus = await blockchainService.getTransactionStatus(claimedProduct.blockchainTransactionHash);
      } catch (statusErr: any) {
        console.error(`⚠️ [retryBlockchainRegistration] RPC error querying transaction status for ${claimedProduct.blockchainTransactionHash}:`, statusErr?.message || statusErr);
        claimedProduct.blockchainStatus = 'failed';
        claimedProduct.blockchainErrorMessage = `Cannot safely verify status of prior transaction ${claimedProduct.blockchainTransactionHash} due to RPC error: ${statusErr.message}. Retry blocked to prevent duplicate transaction broadcast.`;
        await claimedProduct.save();

        res.status(502).json({
          success: false,
          message: claimedProduct.blockchainErrorMessage
        });
        return;
      }

      if (priorTxStatus.status === 'pending') {
        // Prior transaction is in flight in the mempool! Block retry to prevent duplicate transaction
        claimedProduct.blockchainStatus = 'pending';
        claimedProduct.blockchainErrorMessage = `Retry blocked: Prior transaction ${claimedProduct.blockchainTransactionHash} is still pending in the mempool and may still be mined. Run reconciliation once it is confirmed or dropped.`;
        await claimedProduct.save();

        res.status(409).json({
          success: false,
          message: claimedProduct.blockchainErrorMessage,
          product: formatProductResponse(claimedProduct, baseUrl, artisanObj)
        });
        return;
      }

      if (priorTxStatus.status === 'mined_success') {
        // Prior transaction actually succeeded! Check on-chain and mark registered
        const onChainData = await blockchainService.getProduct(productIdStr).catch(() => null);
        claimedProduct.blockchainStatus = 'registered';
        claimedProduct.blockchainBlockNumber = priorTxStatus.blockNumber || claimedProduct.blockchainBlockNumber;
        claimedProduct.blockchainRegisteredAt = onChainData ? new Date(onChainData.timestamp * 1000) : new Date();
        claimedProduct.blockchainErrorMessage = undefined;
        await claimedProduct.save();

        res.status(200).json({
          success: true,
          message: 'Product was already registered on-chain by prior transaction. State updated without sending new transaction.',
          product: formatProductResponse(claimedProduct, baseUrl, artisanObj)
        });
        return;
      }

      if (priorTxStatus.status === 'not_found') {
        // Existing transaction hash returned not_found.
        // We do NOT treat an RPC lookup returning null as evidence that the transaction cannot later register the product.
        // Block retry, preserve unresolved pending state, and require further reconciliation.
        claimedProduct.blockchainStatus = 'pending';
        claimedProduct.blockchainErrorMessage = `Retry blocked: Prior transaction ${claimedProduct.blockchainTransactionHash} could not be located on the queried RPC node (not_found). State preserved in pending; further reconciliation is required to confirm whether it is mined or permanently dropped.`;
        await claimedProduct.save();

        res.status(409).json({
          success: false,
          message: claimedProduct.blockchainErrorMessage,
          product: formatProductResponse(claimedProduct, baseUrl, artisanObj)
        });
        return;
      }

      // If priorTxStatus.status !== 'mined_reverted', block retry to ensure sufficient evidence
      if (priorTxStatus.status !== 'mined_reverted') {
        claimedProduct.blockchainStatus = 'pending';
        claimedProduct.blockchainErrorMessage = `Retry blocked: Prior transaction ${claimedProduct.blockchainTransactionHash} status is unresolved (${priorTxStatus.status}). State preserved in pending.`;
        await claimedProduct.save();

        res.status(409).json({
          success: false,
          message: claimedProduct.blockchainErrorMessage,
          product: formatProductResponse(claimedProduct, baseUrl, artisanObj)
        });
        return;
      }
    }

    // Broadcast registration transaction with immediate hash persistence callback
    try {
      const txRes = await blockchainService.registerProduct(
        productIdStr,
        claimedProduct.blockchainProductHash!,
        async (broadcastTxHash: string) => {
          claimedProduct.blockchainTransactionHash = broadcastTxHash;
          claimedProduct.blockchainStatus = 'pending';
          await claimedProduct.save();
        }
      );
      claimedProduct.blockchainStatus = 'registered';
      claimedProduct.blockchainTransactionHash = txRes.transactionHash || claimedProduct.blockchainTransactionHash;
      claimedProduct.blockchainBlockNumber = txRes.blockNumber || claimedProduct.blockchainBlockNumber;
      claimedProduct.blockchainContractAddress = txRes.contractAddress || claimedProduct.blockchainContractAddress;
      claimedProduct.blockchainRegisteredAt = new Date();
      claimedProduct.blockchainErrorMessage = undefined;
      await claimedProduct.save();

      res.status(200).json({
        success: true,
        message: 'Blockchain registration retried successfully.',
        product: formatProductResponse(claimedProduct, baseUrl, artisanObj)
      });
      return;
    } catch (txErr: any) {
      if (txErr.transactionHash && !claimedProduct.blockchainTransactionHash) {
        claimedProduct.blockchainTransactionHash = txErr.transactionHash;
      }

      // Check if it got registered despite error (RPC timeout recovery)
      let isRegAfterErr = false;
      try {
        isRegAfterErr = await blockchainService.isProductRegistered(productIdStr);
      } catch {}

      if (isRegAfterErr) {
        const onChainData = await blockchainService.getProduct(productIdStr).catch(() => null);
        claimedProduct.blockchainStatus = 'registered';
        claimedProduct.blockchainRegisteredAt = onChainData ? new Date(onChainData.timestamp * 1000) : new Date();
        claimedProduct.blockchainErrorMessage = undefined;

        try {
          const eventData = await blockchainService.getProductRegistrationEvent(productIdStr, claimedProduct.blockchainProductHash);
          if (eventData) {
            claimedProduct.blockchainTransactionHash = eventData.transactionHash;
            claimedProduct.blockchainBlockNumber = eventData.blockNumber;
          }
        } catch {}
      } else {
        if (!claimedProduct.blockchainTransactionHash) {
          const isDefinitePreBroadcast = blockchainService.isDefinitePreBroadcastError(txErr);
          if (isDefinitePreBroadcast) {
            claimedProduct.blockchainStatus = 'failed';
            claimedProduct.blockchainErrorMessage = txErr.message || 'Retry transaction failed';
          } else {
            claimedProduct.blockchainStatus = 'pending';
            claimedProduct.blockchainErrorMessage = `Network ambiguity during retry broadcast (${txErr.message || 'network timeout'}). State preserved in pending until resolved.`;
          }
        } else {
          // Check if the transaction explicitly reverted
          let isReverted = false;
          try {
            const statusCheck = await blockchainService.getTransactionStatus(claimedProduct.blockchainTransactionHash);
            if (statusCheck.status === 'mined_reverted') {
              isReverted = true;
            }
          } catch {}

          if (isReverted) {
            claimedProduct.blockchainStatus = 'failed';
            claimedProduct.blockchainErrorMessage = txErr.message || 'Retry transaction reverted on-chain';
          } else {
            // Unconfirmed or in-flight: preserve pending state so it cannot be retried in duplicate
            claimedProduct.blockchainStatus = 'pending';
            claimedProduct.blockchainErrorMessage = `Retry transaction broadcast (${claimedProduct.blockchainTransactionHash}), but confirmation timed out: ${txErr.message}. Preserved in pending state for reconciliation.`;
          }
        }
      }
      await claimedProduct.save();

      res.status(claimedProduct.blockchainStatus === 'registered' ? 200 : 500).json({
        success: claimedProduct.blockchainStatus === 'registered',
        message: claimedProduct.blockchainStatus === 'registered'
          ? 'Transaction succeeded on-chain despite RPC exception.'
          : `Retry transaction status: ${claimedProduct.blockchainErrorMessage}`,
        product: formatProductResponse(claimedProduct, baseUrl, artisanObj)
      });
      return;
    }
  } catch (error) {
    next(error);
  } finally {
    activeRetries.delete(id);
  }
};
