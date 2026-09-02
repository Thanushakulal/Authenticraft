import { simulateNetworkDelay } from './apiConfig';
import { productService } from './productService';
import type { Product } from '../types';

export interface NfcScanResult {
  detected: boolean;
  tagUid: string;
  productId: string;
  product?: Product | null;
  blockchainVerified: boolean;
  nfcChipType: string;
  readTimestamp: string;
}

export const iotService = {
  scanPhysicalTag: async (sampleProductId?: string): Promise<NfcScanResult> => {
    await simulateNetworkDelay(1200); // Simulate ESP32 NFC Reader RFID query

    const targetProductId = sampleProductId || 'AC-KA-1001';
    const product = await productService.getProductById(targetProductId);

    return {
      detected: true,
      tagUid: 'NFC-ESP32-04-A9-81-F2-3B',
      productId: targetProductId,
      product,
      blockchainVerified: !!product && product.verificationStatus === 'Approved',
      nfcChipType: 'NTAG216 High-Security Crypto-NFC',
      readTimestamp: new Date().toLocaleTimeString()
    };
  }
};
