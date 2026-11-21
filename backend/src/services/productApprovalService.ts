import mongoose from 'mongoose';
import { Product, IProduct } from '../models/Product.js';
import { blockchainService } from './blockchainService.js';
import { SIMILARITY_THRESHOLDS } from './aiVerificationService.js';

export interface ProductApprovalOptions {
  productId: string;
  adminId?: string;
  reviewType: 'standard' | 'override' | 'exceptional' | 'automated';
  decisionReason?: string;
  overrideJustification?: string;
  exceptionalReview?: boolean;
}

export interface ProductApprovalResult {
  success: boolean;
  statusCode: number;
  message: string;
  product?: IProduct;
  blockchainResult?: any;
  blockchainErrorMessage?: string;
}

export class ProductApprovalService {
  /**
   * Safe, concurrency-protected product approval and blockchain registration workflow.
   * Reused identically for both manual admin approval and AI automatic approval.
   */
  public async processProductApproval(
    options: ProductApprovalOptions
  ): Promise<ProductApprovalResult> {
    const {
      productId,
      adminId,
      reviewType,
      decisionReason,
      overrideJustification,
      exceptionalReview
    } = options;

    const product = await Product.findById(productId).populate(
      'artisanId',
      'fullName email phone preferredLanguage'
    );

    if (!product) {
      return {
        success: false,
        statusCode: 404,
        message: 'Product not found'
      };
    }

    // Step 1: Eligibility Check
    if (product.status !== 'pending' && product.status !== 'correction_requested') {
      return {
        success: false,
        statusCode: 400,
        message: `Product cannot be approved because its current status is '${product.status}'`
      };
    }

    if (product.blockchainStatus === 'registered') {
      return {
        success: false,
        statusCode: 400,
        message: 'Product is already registered on the blockchain.'
      };
    }

    if (product.blockchainStatus === 'pending') {
      return {
        success: false,
        statusCode: 409,
        message: 'Conflict: Product approval or blockchain registration is already in progress.'
      };
    }

    // Step 2: Verification Report Safeguards
    const report = product.verificationReport;

    if (!report || report.status === 'pending') {
      return {
        success: false,
        statusCode: 400,
        message:
          'Approval blocked: AI duplicate verification is still in progress. Please wait for analysis to complete before approval.'
      };
    }

    if (report.status === 'failed') {
      return {
        success: false,
        statusCode: 400,
        message:
          'Approval blocked: AI duplicate verification failed or is incomplete. Please re-run analysis or inspect reference images before approving.'
      };
    }

    // Cryptographic collision check: HARD BLOCK! Cannot be overridden by any administrative or automated review.
    if (report.blockchainConflictDetected) {
      return {
        success: false,
        statusCode: 400,
        message: `Approval strictly prohibited: Cryptographic conflict detected (${
          report.blockchainConflictDetails || 'Product ID or certificate hash already registered on Sepolia'
        }). Provenance conflict cannot be bypassed.`
      };
    }

    const isHighRiskVisual =
      report.status === 'confirmed_duplicate' ||
      report.maxSimilarityScore >= SIMILARITY_THRESHOLDS.CONFIRMED_DUPLICATE;

    // Automated Approval Safeguards
    if (reviewType === 'automated') {
      if (product.status !== 'pending') {
        return {
          success: false,
          statusCode: 400,
          message: `Automatic approval denied: Product status is '${product.status}'. Automated approval is strictly eligible only for products in 'pending' status.`
        };
      }

      const hasPhotoReuse = Boolean(
        report.photoReuseDetected ||
          report.exactPhotoMatchDetected ||
          report.perceptualPhotoMatchDetected
      );

      const hasCategoryWarning = Boolean(
        report.categoryMismatchWarning || report.visualMotifScreeningSkipped
      );

      const isEvidenceQualified =
        report.evidenceReport?.decision.recommendedAction === 'auto_approved' &&
        (report.evidenceReport?.decision.unmetRequirements?.length || 0) === 0;

      if (
        report.status !== 'clear' ||
        report.maxSimilarityScore >= SIMILARITY_THRESHOLDS.FLAGGED_MIN ||
        hasPhotoReuse ||
        hasCategoryWarning ||
        !isEvidenceQualified
      ) {
        return {
          success: false,
          statusCode: 400,
          message:
            'Automatic approval denied: Product exhibits duplicate risk, photo reuse, category limitation, or incomplete statutory GI evidence. Routed to manual admin review queue.'
        };
      }
    } else {
      // Manual Admin Review Safeguards
      const isExceptionalReviewRequested = exceptionalReview === true;

      if (isHighRiskVisual && !isExceptionalReviewRequested) {
        return {
          success: false,
          statusCode: 400,
          message: `Ordinary approval blocked: This craft exhibits a high-risk visual match (${report.maxSimilarityScore}% similarity). Ordinary approval is blocked. To approve, an authorized exceptional administrative review with detailed written justification (minimum 20 characters) is required.`
        };
      }

      if (isHighRiskVisual && isExceptionalReviewRequested) {
        if (
          !overrideJustification ||
          typeof overrideJustification !== 'string' ||
          overrideJustification.trim().length < 20
        ) {
          return {
            success: false,
            statusCode: 400,
            message: `Approval blocked: Exceptional review for high-risk match (${report.maxSimilarityScore}%) requires a comprehensive justification (minimum 20 characters) documenting artisan provenance evidence.`
          };
        }
      } else if (report.status === 'flagged') {
        if (
          !overrideJustification ||
          typeof overrideJustification !== 'string' ||
          overrideJustification.trim().length < 10
        ) {
          return {
            success: false,
            statusCode: 400,
            message: `Approval blocked: Product is flagged for potential duplication (${report.maxSimilarityScore}%). A meaningful administrative override justification (minimum 10 characters) is required.`
          };
        }
      }
    }

    // Step 3: Compute deterministic product hash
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

    const isExceptional = reviewType === 'exceptional' || (isHighRiskVisual && exceptionalReview === true);
    const finalDecisionReason = (
      decisionReason ||
      (reviewType === 'automated'
        ? 'Automatically approved by AuthentiCraft AI Verification Engine: all statutory, geographic, and photographic integrity checks verified.'
        : isExceptional
        ? 'Approved via Exceptional GI Review'
        : 'Approved by GI Authority')
    ).trim();

    // Step 4: Atomic Claim / Lock to eliminate concurrency race conditions
    const claimFilter = {
      _id: productId,
      status: reviewType === 'automated' ? 'pending' : { $in: ['pending', 'correction_requested'] },
      blockchainStatus: { $ne: 'pending' }
    };

    const claimedProduct = await Product.findOneAndUpdate(
      claimFilter,
      {
        $set: {
          status: 'approved',
          approvedAt: new Date(),
          approvedBy: adminId ? new mongoose.Types.ObjectId(adminId) : undefined,
          blockchainStatus: 'pending',
          blockchainProductHash: productHash,
          adminReview: {
            reviewedBy: adminId ? new mongoose.Types.ObjectId(adminId) : undefined,
            reviewedAt: new Date(),
            action: 'approved',
            decisionReason: finalDecisionReason,
            overrideJustification: overrideJustification ? overrideJustification.trim() : undefined,
            reviewType: reviewType
          }
        }
      },
      { new: true }
    ).populate('artisanId', 'fullName email phone preferredLanguage');

    if (!claimedProduct) {
      const current = await Product.findById(productId);
      if (!current) {
        return { success: false, statusCode: 404, message: 'Product not found' };
      }
      if (current.blockchainStatus === 'pending') {
        return {
          success: false,
          statusCode: 409,
          message:
            'Conflict: Product approval or blockchain registration is already currently in progress by another request.'
        };
      }
      return {
        success: false,
        statusCode: 409,
        message: `Conflict: Product state changed by another process. Current status: '${current.status}', blockchain status: '${current.blockchainStatus}'.`
      };
    }

    let blockchainResult: any = null;
    let blockchainErrorMsg: string | undefined = undefined;

    // Step 5: Check blockchain configuration & attempt Sepolia transaction
    if (!blockchainService.isConfigured()) {
      blockchainErrorMsg = 'Blockchain service is not configured';
      claimedProduct.blockchainStatus = 'failed';
      claimedProduct.blockchainErrorMessage = blockchainErrorMsg;
      await claimedProduct.save();
    } else {
      try {
        const txRes = await blockchainService.registerProduct(
          productIdStr,
          productHash,
          async (broadcastTxHash: string) => {
            claimedProduct.blockchainTransactionHash = broadcastTxHash;
            claimedProduct.blockchainStatus = 'pending';
            await claimedProduct.save();
          }
        );

        claimedProduct.blockchainStatus = 'registered';
        claimedProduct.blockchainProductHash = txRes.productHash;
        if (txRes.transactionHash) claimedProduct.blockchainTransactionHash = txRes.transactionHash;
        if (txRes.contractAddress) claimedProduct.blockchainContractAddress = txRes.contractAddress;
        if (txRes.blockNumber) claimedProduct.blockchainBlockNumber = txRes.blockNumber;
        claimedProduct.blockchainRegisteredAt = new Date();
        claimedProduct.blockchainErrorMessage = undefined;
        await claimedProduct.save();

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
        console.error(
          `⚠️ [ProductApprovalService] Blockchain registration exception for ${productIdStr}:`,
          bcErr?.message || bcErr
        );

        if (bcErr.transactionHash && !claimedProduct.blockchainTransactionHash) {
          claimedProduct.blockchainTransactionHash = bcErr.transactionHash;
        }

        // Safe recovery for transaction failures & uncertain RPC outcomes:
        let isActuallyOnChain = false;
        let onChainData: any = null;
        try {
          isActuallyOnChain = await blockchainService.isProductRegistered(productIdStr);
          if (isActuallyOnChain) {
            onChainData = await blockchainService.getProduct(productIdStr);
          }
        } catch (readErr) {
          console.warn(`Could not verify on-chain state for ${productIdStr}:`, readErr);
        }

        if (isActuallyOnChain) {
          claimedProduct.blockchainStatus = 'registered';
          claimedProduct.blockchainProductHash = onChainData?.productHash || productHash;
          claimedProduct.blockchainRegisteredAt = onChainData?.timestamp
            ? new Date(onChainData.timestamp * 1000)
            : new Date();
          claimedProduct.blockchainErrorMessage = undefined;

          try {
            const eventData = await blockchainService.getProductRegistrationEvent(
              productIdStr,
              productHash
            );
            if (eventData) {
              claimedProduct.blockchainTransactionHash = eventData.transactionHash;
              claimedProduct.blockchainBlockNumber = eventData.blockNumber;
            }
          } catch (eventErr) {
            console.warn(
              `⚠️ [ProductApprovalService] Could not recover event log for ${productIdStr}:`,
              eventErr
            );
          }

          await claimedProduct.save();

          blockchainResult = {
            status: 'registered',
            productId: productIdStr,
            productHash: claimedProduct.blockchainProductHash,
            transactionHash: claimedProduct.blockchainTransactionHash,
            blockNumber: claimedProduct.blockchainBlockNumber,
            alreadyRegistered: true
          };
        } else {
          // If no transaction was broadcast
          if (!claimedProduct.blockchainTransactionHash) {
            const isDefinitePreBroadcast = blockchainService.isDefinitePreBroadcastError(bcErr);

            if (isDefinitePreBroadcast) {
              blockchainErrorMsg = bcErr.message || 'Blockchain transaction failed';
              claimedProduct.blockchainStatus = 'failed';
              claimedProduct.blockchainErrorMessage = blockchainErrorMsg;
            } else {
              blockchainErrorMsg = `Network ambiguity during transaction broadcast (${
                bcErr.message || 'connection dropped or timed out'
              }). Product state preserved in pending to prevent premature retry until on-chain registration is confirmed or resolved.`;
              claimedProduct.blockchainStatus = 'pending';
              claimedProduct.blockchainErrorMessage = blockchainErrorMsg;
            }
          } else {
            // A transaction was broadcast: verify whether it reverted on-chain
            let isReverted = false;
            try {
              const statusCheck = await blockchainService.getTransactionStatus(
                claimedProduct.blockchainTransactionHash
              );
              if (statusCheck.status === 'mined_reverted') {
                isReverted = true;
              }
            } catch {}

            if (isReverted) {
              blockchainErrorMsg = bcErr.message || 'Blockchain transaction reverted on-chain';
              claimedProduct.blockchainStatus = 'failed';
              claimedProduct.blockchainErrorMessage = blockchainErrorMsg;
            } else {
              blockchainErrorMsg = `Transaction broadcast (${claimedProduct.blockchainTransactionHash}), but confirmation timed out: ${bcErr.message}. Preserved in pending state.`;
              claimedProduct.blockchainStatus = 'pending';
              claimedProduct.blockchainErrorMessage = blockchainErrorMsg;
            }
          }
          await claimedProduct.save();
        }
      }
    }

    const isBcSuccess = claimedProduct.blockchainStatus === 'registered';

    return {
      success: true,
      statusCode: 200,
      message: isBcSuccess
        ? 'Product approved and registered on Ethereum Sepolia'
        : `Product approved in MongoDB, but blockchain registration failed: ${blockchainErrorMsg}`,
      product: claimedProduct,
      blockchainResult: blockchainResult || {
        status: claimedProduct.blockchainStatus,
        message: blockchainErrorMsg,
        productId: productIdStr,
        expectedHash: productHash
      },
      blockchainErrorMessage: blockchainErrorMsg
    };
  }
}

export const productApprovalService = new ProductApprovalService();
