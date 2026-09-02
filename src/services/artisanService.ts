import { storageDB } from '../utils/storage';
import type { Artisan, VerificationStatus } from '../types';
import { simulateNetworkDelay } from './apiConfig';

export const artisanService = {
  getArtisans: async (): Promise<Artisan[]> => {
    await simulateNetworkDelay(300);
    return storageDB.getArtisans();
  },

  getArtisanById: async (artisanId: string): Promise<Artisan | null> => {
    await simulateNetworkDelay(200);
    const artisans = storageDB.getArtisans();
    return artisans.find((a) => a.artisanId === artisanId) || null;
  },

  getArtisanProfile: async (artisanId: string): Promise<Artisan | null> => {
    return artisanService.getArtisanById(artisanId);
  },

  updateArtisanProfile: async (artisanId: string, updates: Partial<Artisan>): Promise<Artisan> => {
    await simulateNetworkDelay(400);
    const artisans = storageDB.getArtisans();
    const index = artisans.findIndex((a) => a.artisanId === artisanId);
    if (index === -1) throw new Error('Artisan not found');

    const updated = { ...artisans[index], ...updates };
    artisans[index] = updated;
    storageDB.saveArtisans(artisans);
    return updated;
  },

  updateVerificationStatus: async (artisanId: string, status: VerificationStatus): Promise<Artisan> => {
    return artisanService.updateArtisanProfile(artisanId, { verificationStatus: status });
  },

  approveArtisan: async (artisanId: string): Promise<Artisan> => {
    return artisanService.updateVerificationStatus(artisanId, 'Approved');
  },

  rejectArtisan: async (artisanId: string): Promise<Artisan> => {
    return artisanService.updateVerificationStatus(artisanId, 'Rejected');
  }
};
