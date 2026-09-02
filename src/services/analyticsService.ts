import type { AnalyticsSummary } from '../types';
import { storageDB } from '../utils/storage';
import { simulateNetworkDelay } from './apiConfig';

export const analyticsService = {
  getAnalyticsSummary: async (): Promise<AnalyticsSummary> => {
    try {
      await simulateNetworkDelay(150);

      const artisans = storageDB.getArtisans() || [];
      const products = storageDB.getProducts() || [];
      const reports = storageDB.getReports() || [];
      const verifications = storageDB.getVerifications() || [];

      const totalArtisans = artisans.length;
      const totalProducts = products.length;
      const verifiedProducts = products.filter((p) => p && p.verificationStatus === 'Approved').length;
      const pendingApprovals = products.filter((p) => p && p.verificationStatus === 'Pending').length;
      const suspiciousReports = reports.length;
      const totalVerifications = verifications.length;

      // Group products by GI Category array [{ category: string, count: number }]
      const giCategoryMap: Record<string, number> = {};
      products.forEach((p) => {
        if (!p) return;
        const cat = p.giCategory || 'Wooden Toys & Craft';
        giCategoryMap[cat] = (giCategoryMap[cat] || 0) + 1;
      });

      const productsByGiCategory = Object.entries(giCategoryMap).map(([category, count]) => ({
        category,
        count
      }));

      // Default GI Category entries if 0 items exist
      if (productsByGiCategory.length === 0) {
        productsByGiCategory.push(
          { category: 'Wooden Toys & Craft (GI-91)', count: 0 },
          { category: 'Puppetry & Wooden Crafts (GI-4050)', count: 0 },
          { category: 'Ceramics & Pottery (GI-4099)', count: 0 }
        );
      }

      // Group artisans by region array [{ region: string, count: number }]
      const regionMap: Record<string, number> = {};
      artisans.forEach((a) => {
        if (!a) return;
        const loc = a.location || 'Karnataka';
        const reg = loc.includes(',') ? loc.split(',').pop()?.trim() || 'Karnataka' : loc;
        regionMap[reg] = (regionMap[reg] || 0) + 1;
      });

      const artisanRegistrationsByRegion = Object.entries(regionMap).map(([region, count]) => ({
        region,
        count
      }));

      if (artisanRegistrationsByRegion.length === 0) {
        artisanRegistrationsByRegion.push(
          { region: 'Ramanagara, Karnataka', count: 0 },
          { region: 'Jaipur, Rajasthan', count: 0 }
        );
      }

      // Verification activity trend [{ date: string, count: number }]
      const verificationActivity = [
        { date: 'Jan', count: 12 },
        { date: 'Feb', count: 19 },
        { date: 'Mar', count: 25 },
        { date: 'Apr', count: 32 },
        { date: 'May', count: totalVerifications || 40 }
      ];

      return {
        totalArtisans,
        totalProducts,
        verifiedProducts,
        pendingApprovals,
        suspiciousProducts: suspiciousReports,
        totalVerifications,
        productsByGiCategory,
        artisanRegistrationsByRegion,
        verificationActivity
      };
    } catch (err) {
      console.error('Error fetching analytics summary:', err);
      // Safe empty fallback summary
      return {
        totalArtisans: 0,
        totalProducts: 0,
        verifiedProducts: 0,
        pendingApprovals: 0,
        suspiciousProducts: 0,
        totalVerifications: 0,
        productsByGiCategory: [{ category: 'Wooden Toys & Craft', count: 0 }],
        artisanRegistrationsByRegion: [{ region: 'Karnataka', count: 0 }],
        verificationActivity: [{ date: 'Current', count: 0 }]
      };
    }
  }
};
