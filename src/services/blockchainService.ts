import { storageDB } from '../utils/storage';
import type { Certificate } from '../types';
import { simulateNetworkDelay } from './apiConfig';

export const blockchainService = {
  getCertificateByProductId: async (productId: string): Promise<Certificate | null> => {
    await simulateNetworkDelay(300);
    const certificates = storageDB.getCertificates();
    return certificates.find((c) => c.productId.toLowerCase() === productId.toLowerCase()) || null;
  },

  getCertificateById: async (certificateId: string): Promise<Certificate | null> => {
    await simulateNetworkDelay(200);
    const certificates = storageDB.getCertificates();
    return certificates.find((c) => c.certificateId.toLowerCase() === certificateId.toLowerCase()) || null;
  },

  verifyTransactionOnChain: async (txHash: string): Promise<{ isVerified: boolean; blockNumber: number; timestamp: string }> => {
    await simulateNetworkDelay(400);
    const isValidHash = typeof txHash === 'string' && txHash.trim().length > 0 && txHash.startsWith('0x');
    return {
      isVerified: isValidHash,
      blockNumber: isValidHash ? 4892014 : 0,
      timestamp: new Date().toISOString()
    };
  }
};
