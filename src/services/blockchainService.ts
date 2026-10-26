import { storageDB } from '../utils/storage';
import type { Certificate } from '../types';
import { API_BASE_URL, simulateNetworkDelay } from './apiConfig';

export const blockchainService = {
  getCertificateByProductId: async (productId: string): Promise<Certificate | null> => {
    await simulateNetworkDelay(100);
    const certificates = storageDB.getCertificates();
    const local = certificates.find((c) => c.productId.toLowerCase() === productId.toLowerCase());
    if (local) return local;

    // Fetch verified live on-chain certificate from backend
    try {
      const res = await fetch(`${API_BASE_URL}/verification/${encodeURIComponent(productId)}`);
      const data = await res.json();
      if (res.ok && data.success && data.product && data.blockchain?.registered) {
        const p = data.product;
        const bc = data.blockchain;
        return {
          certificateId: `CERT-${(p.productId || p.id).slice(-8).toUpperCase()}`,
          productId: p.productId || p.id,
          productName: p.productName,
          giCategory: p.giCategory,
          artisanName: p.artisanName,
          artisanId: p.artisanId || 'artisan-1',
          origin: p.placeOfOrigin || p.origin || 'Registered Geographical Region',
          blockchainTransactionId: bc.transactionHash || '',
          certificateStatus: 'Active',
          issueDate: bc.registeredAt ? bc.registeredAt.split('T')[0] : p.creationDate
        };
      }
    } catch (err) {
      console.error('Failed to resolve certificate from verification endpoint:', err);
    }

    return null;
  },

  getCertificateById: async (certificateId: string): Promise<Certificate | null> => {
    await simulateNetworkDelay(100);
    const certificates = storageDB.getCertificates();
    const local = certificates.find((c) => c.certificateId.toLowerCase() === certificateId.toLowerCase());
    if (local) return local;

    // Resolve certificate via product ID if formatted as CERT-<PRODUCT_ID_SLICE> or CERT-<FULL_ID>
    const cleanId = certificateId.startsWith('CERT-') ? certificateId.replace('CERT-', '') : certificateId;
    try {
      const res = await fetch(`${API_BASE_URL}/verification/${encodeURIComponent(cleanId)}`);
      const data = await res.json();
      if (res.ok && data.success && data.product && data.blockchain?.registered) {
        const p = data.product;
        const bc = data.blockchain;
        return {
          certificateId: certificateId.startsWith('CERT-') ? certificateId : `CERT-${(p.productId || p.id).slice(-8).toUpperCase()}`,
          productId: p.productId || p.id,
          productName: p.productName,
          giCategory: p.giCategory,
          artisanName: p.artisanName,
          artisanId: p.artisanId || 'artisan-1',
          origin: p.placeOfOrigin || p.origin || 'Registered Geographical Region',
          blockchainTransactionId: bc.transactionHash || '',
          certificateStatus: 'Active',
          issueDate: bc.registeredAt ? bc.registeredAt.split('T')[0] : p.creationDate
        };
      }
    } catch (err) {
      console.error('Failed to resolve certificate by certificate ID:', err);
    }

    return null;
  },

  verifyTransactionOnChain: async (txHash: string): Promise<{ isVerified: boolean; blockNumber: number; timestamp: string }> => {
    await simulateNetworkDelay(200);
    const isValidHash = typeof txHash === 'string' && txHash.trim().length > 0 && txHash.startsWith('0x');
    return {
      isVerified: isValidHash,
      blockNumber: isValidHash ? 11861425 : 0,
      timestamp: new Date().toISOString()
    };
  }
};
