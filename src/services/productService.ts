import { storageDB } from '../utils/storage';
import type { Product, VerificationStatus } from '../types';
import { API_BASE_URL, simulateNetworkDelay } from './apiConfig';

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
    const token = localStorage.getItem('authenticraft_token');
    if (token) {
      try {
        const response = await fetch(`${API_BASE_URL}/products/my-products`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        const data = await response.json();
        if (response.ok && data.success && Array.isArray(data.products)) {
          let products: Product[] = data.products;
          if (filters) {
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
                (p.origin && p.origin.toLowerCase().includes(query))
              );
            }
          }
          return products;
        }
      } catch (err) {
        console.error('Failed to fetch products from API:', err);
      }
    }
    return [];
  },

  getProductById: async (productId: string): Promise<Product | null> => {
    const token = localStorage.getItem('authenticraft_token');
    if (token) {
      try {
        const response = await fetch(`${API_BASE_URL}/products/${productId}`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        const data = await response.json();
        if (response.ok && data.success && data.product) {
          return data.product;
        }
      } catch (err) {
        console.error('Failed to fetch product by ID from authenticated API:', err);
      }
    }

    // Public verification fallback: If unauthenticated, token expired, or viewed as public buyer
    try {
      const pubRes = await fetch(`${API_BASE_URL}/verification/${encodeURIComponent(productId)}`);
      const pubData = await pubRes.json();
      if (pubRes.ok && pubData.success && pubData.product) {
        const p = pubData.product;
        const bc = pubData.blockchain;
        return {
          id: p.id || p.productId,
          productId: p.productId || p.id,
          productName: p.productName,
          giCategory: p.giCategory,
          origin: p.placeOfOrigin || p.origin,
          placeOfOrigin: p.placeOfOrigin || p.origin,
          description: p.description,
          creationDate: p.creationDate,
          images: p.images || [],
          productImages: p.images || [],
          artisanId: p.artisanId || 'artisan',
          artisanName: p.artisanName || 'Master Artisan',
          status: p.status,
          verificationStatus: p.status === 'approved' ? 'Approved' : p.status === 'rejected' ? 'Rejected' : 'Pending',
          blockchainStatus: bc?.registered ? 'registered' : (p.status === 'approved' ? 'pending' : 'not_registered'),
          blockchainProductHash: bc?.onChainHash || bc?.expectedHash,
          blockchainTransactionHash: bc?.transactionHash || undefined,
          blockchainTransactionId: bc?.transactionHash || undefined,
          blockchainContractAddress: bc?.contractAddress,
          blockchainBlockNumber: bc?.blockNumber || undefined,
          blockchainRegisteredAt: bc?.registeredAt || undefined,
          createdAt: p.createdAt || new Date().toISOString()
        } as Product;
      }
    } catch (pubErr) {
      console.error('Failed to fetch product from verification API fallback:', pubErr);
    }

    // Fall back to local demo storage as last resort for offline demo mode
    const demoProducts = storageDB.getProducts();
    const demoItem = demoProducts.find((p) => p.productId.toLowerCase() === productId.toLowerCase());
    if (demoItem) return demoItem;

    return null;
  },

  createProduct: async (formData: FormData): Promise<Product> => {
    const token = localStorage.getItem('authenticraft_token');
    if (!token) {
      throw new Error('Authentication required. Please log in as an artisan.');
    }

    const response = await fetch(`${API_BASE_URL}/products`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
        // Do NOT set Content-Type header when sending FormData; browser automatically sets boundary.
      },
      body: formData
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Failed to submit product for verification.');
    }

    return data.product;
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

  getPendingProducts: async (): Promise<Product[]> => {
    const token = localStorage.getItem('authenticraft_token');
    if (token) {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/products/pending`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        const data = await response.json();
        if (response.ok && data.success && Array.isArray(data.products)) {
          return data.products;
        }
      } catch (err) {
        console.error('Failed to fetch pending products from API:', err);
      }
    }
    return [];
  },

  getAdminProducts: async (status: 'pending' | 'approved' | 'correction_requested' | 'rejected' | 'all' = 'pending'): Promise<Product[]> => {
    const token = localStorage.getItem('authenticraft_token');
    if (token) {
      try {
        const response = await fetch(`${API_BASE_URL}/admin/products?status=${encodeURIComponent(status)}`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        const data = await response.json();
        if (response.ok && data.success && Array.isArray(data.products)) {
          return data.products;
        }
      } catch (err) {
        console.error(`Failed to fetch admin products (status: ${status}) from API:`, err);
      }
    }
    return [];
  },

  approveProduct: async (
    productId: string,
    overrideJustification?: string,
    decisionReason?: string,
    exceptionalReview?: boolean
  ): Promise<Product> => {
    const token = localStorage.getItem('authenticraft_token');
    if (!token) {
      throw new Error('Authentication required');
    }

    const response = await fetch(`${API_BASE_URL}/admin/products/${productId}/approve`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        overrideJustification: overrideJustification || undefined,
        decisionReason: decisionReason || undefined,
        exceptionalReview: exceptionalReview || undefined
      })
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Failed to approve product');
    }

    return data.product;
  },

  rejectProduct: async (productId: string, reason?: string): Promise<Product> => {
    const token = localStorage.getItem('authenticraft_token');
    if (!token) {
      throw new Error('Authentication required');
    }

    const response = await fetch(`${API_BASE_URL}/admin/products/${productId}/reject`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ reason: reason || 'Product details require further verification.' })
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Failed to reject product');
    }

    return data.product;
  },

  requestProductCorrection: async (productId: string, notes?: string): Promise<Product> => {
    const token = localStorage.getItem('authenticraft_token');
    if (!token) {
      throw new Error('Authentication required');
    }

    const response = await fetch(`${API_BASE_URL}/admin/products/${productId}/request-correction`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ notes: notes || 'Please re-upload clearer reference photos.' })
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Failed to request correction');
    }

    return data.product;
  },

  reanalyzeProduct: async (productId: string): Promise<Product> => {
    const token = localStorage.getItem('authenticraft_token');
    if (!token) {
      throw new Error('Authentication required');
    }

    const response = await fetch(`${API_BASE_URL}/admin/products/${productId}/reanalyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Failed to re-analyze product');
    }

    return data.product;
  },

  resubmitProduct: async (productId: string, formData: FormData): Promise<Product> => {
    const token = localStorage.getItem('authenticraft_token');
    if (!token) {
      throw new Error('Authentication required');
    }

    const response = await fetch(`${API_BASE_URL}/products/${productId}`, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Failed to resubmit product for verification');
    }

    return data.product;
  }
};


