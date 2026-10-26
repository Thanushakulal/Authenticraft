/**
 * AuthentiCraft QR Code Eligibility Helper
 *
 * Requirements:
 * 1. An official authenticity QR may be displayed only when the product is admin-approved AND blockchainStatus === 'registered'.
 * 2. A transaction hash alone must never count as proof of registration.
 * 3. A pending, failed, missing, or unknown blockchain status must not enable the official QR.
 */

export const isProductQREligible = (
  verificationStatus?: string,
  blockchainStatus?: string
): boolean => {
  const vStatus = (verificationStatus || '').toString().toLowerCase().trim();
  const bcStatus = (blockchainStatus || '').toString().toLowerCase().trim();
  return vStatus === 'approved' && bcStatus === 'registered';
};
