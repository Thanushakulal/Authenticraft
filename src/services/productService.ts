import { storageDB } from '../utils/storage';
import type { Product, VerificationStatus } from '../types';
import { simulateNetworkDelay } from './apiConfig';

export interface CreateProductPayload {
  productName: string;
  giCategory: string;
  origin: string;
  description: string;
  creationDate: string;
  productImages: string[];
  artisanId: string;
  artisanName?: string;
  artisanCraft?: string;
}

export const productService = {
  getProducts: async (filters?: { giCategory?: string; status?: VerificationStatus; artisanId?: string; search?: string }): Promise<Product[]> => {
    await simulateNetworkDelay(300);
    let products = storageDB.getProducts();

    if (filters) {
      if (filters.artisanId) {
        products = products.filter((p) => p.artisanId === filters.artisanId);
      }
      if (filters.status) {
        products = products.filter((p) => p.verificationStatus === filters.status);
      }
      if (filters.giCategory && filters.giCategory !== 'All') {
        products = products.filter((p) => p.giCategory.toLowerCase().includes(filters.giCategory!.toLowerCase()));
      }
      if (filters.search) {
        const query = filters.search.toLowerCase();
        products = products.filter((p) => 
          p.productName.toLowerCase().includes(query) ||
          p.productId.toLowerCase().includes(query) ||
          p.giCategory.toLowerCase().includes(query) ||
          p.origin.toLowerCase().includes(query)
        );
      }
    }

    return products;
  },

  getProductById: async (productId: string): Promise<Product | null> => {
    await simulateNetworkDelay(200);
    const products = storageDB.getProducts();
    return products.find((p) => p.productId.toLowerCase() === productId.toLowerCase()) || null;
  },

  createProduct: async (payload: CreateProductPayload): Promise<Product> => {
    await simulateNetworkDelay(600);
    const products = storageDB.getProducts();

    const categoryCode = payload.giCategory.substring(0, 2).toUpperCase() || 'GI';
    const newProductId = `AC-${categoryCode}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newProduct: Product = {
      productId: newProductId,
      artisanId: payload.artisanId,
      artisanName: payload.artisanName || 'Master Artisan',
      artisanCraft: payload.artisanCraft || 'Handicraft Artisan',
      productName: payload.productName,
      giCategory: payload.giCategory,
      origin: payload.origin,
      description: payload.description,
      creationDate: payload.creationDate,
      productImages: payload.productImages,
      verificationStatus: 'Pending', // Pending Admin Verification
      createdAt: new Date().toISOString().split('T')[0],
      qrCodeData: `https://authenticraft.org/verify/${newProductId}`
    };

    products.unshift(newProduct);
    storageDB.saveProducts(products);

    return newProduct;
  },

  updateProduct: async (productId: string, updates: Partial<Product>): Promise<Product> => {
    await simulateNetworkDelay(400);
    const products = storageDB.getProducts();
    const index = products.findIndex((p) => p.productId === productId);
    if (index === -1) throw new Error('Product not found');

    const updated = { ...products[index], ...updates };
    products[index] = updated;
    storageDB.saveProducts(products);
    return updated;
  },

  uploadProductImages: async (files: File[]): Promise<string[]> => {
    await simulateNetworkDelay(500);
    // Convert files to Data URLs or realistic preview URLs for frontend testing
    const readAsDataUrl = (file: File): Promise<string> => {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
    };

    const imageUrls = await Promise.all(files.map((file) => readAsDataUrl(file)));
    return imageUrls;
  },

  getAdminProducts: async (): Promise<Product[]> => {
    return productService.getProducts();
  },

  approveProduct: async (productId: string): Promise<Product> => {
    const certId = `CERT-AC-2024-${Math.floor(1000 + Math.random() * 9000)}`;
    const txHash = `0x${Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join('')}`;

    const updated = await productService.updateProduct(productId, {
      verificationStatus: 'Approved',
      certificateId: certId,
      blockchainTransactionId: txHash,
    });

    // Also auto-generate Certificate record in DB
    const certificates = storageDB.getCertificates();
    certificates.unshift({
      certificateId: certId,
      productId: updated.productId,
      artisanId: updated.artisanId,
      artisanName: updated.artisanName || 'Registered Artisan',
      productName: updated.productName,
      giCategory: updated.giCategory,
      origin: updated.origin,
      blockchainTransactionId: txHash,
      certificateStatus: 'Active',
      issueDate: new Date().toISOString().split('T')[0]
    });
    storageDB.saveCertificates(certificates);

    return updated;
  },

  rejectProduct: async (productId: string, reason?: string): Promise<Product> => {
    return productService.updateProduct(productId, {
      verificationStatus: 'Rejected',
      rejectionReason: reason || 'Product details or origin documentation requires further verification.'
    });
  },

  requestProductCorrection: async (productId: string, notes?: string): Promise<Product> => {
    return productService.updateProduct(productId, {
      verificationStatus: 'Correction Requested',
      rejectionReason: notes || 'Please re-upload higher clarity detail images showing the GI trademark mark.'
    });
  }
};
