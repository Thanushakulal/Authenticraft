import { storageDB } from '../utils/storage';
import type { User, Role, Artisan } from '../types';
import { simulateNetworkDelay } from './apiConfig';

export interface RegisterArtisanPayload {
  name: string;
  email?: string;
  password?: string;
  phone: string;
  location: string;
  craft: string;
  giCategory: string;
  identificationDetails?: string;
  idProofDetails?: string;
  profileImage?: string;
  language?: string;
}

export const authService = {
  loginUser: async (email: string, role: Role): Promise<{ user: User; token: string }> => {
    await simulateNetworkDelay(500);
    const users = storageDB.getUsers();
    let existingUser = users.find((u) => u.email.toLowerCase() === email.toLowerCase() || u.role === role);

    if (!existingUser) {
      existingUser = {
        id: `usr-${Date.now()}`,
        name: role === 'artisan' ? 'Registered Artisan' : role === 'admin' ? 'GI Authority Officer' : 'Buyer Account',
        email,
        role,
        artisanId: role === 'artisan' ? 'ART-NEW-99' : undefined,
        avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=300'
      };
      users.push(existingUser);
      storageDB.saveUsers(users);
    }

    storageDB.setCurrentUser(existingUser);
    return {
      user: existingUser,
      token: `mock-jwt-token-${existingUser.id}-${Date.now()}`
    };
  },

  registerArtisan: async (payload: RegisterArtisanPayload): Promise<{ user: User; artisan: Artisan }> => {
    await simulateNetworkDelay(600);
    const users = storageDB.getUsers();
    const artisans = storageDB.getArtisans();

    const newArtisanId = `ART-${payload.giCategory.substring(0, 2).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newArtisan: Artisan = {
      artisanId: newArtisanId,
      name: payload.name,
      phone: payload.phone,
      location: payload.location,
      craft: payload.craft,
      giCategory: payload.giCategory,
      profileImage: payload.profileImage || 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=400',
      verificationStatus: 'Approved',
      createdAt: new Date().toISOString().split('T')[0],
      language: payload.language || 'English',
      idProofDetails: payload.idProofDetails || payload.identificationDetails || 'Aadhaar Verified'
    };

    const newUser: User = {
      id: `usr-${Date.now()}`,
      name: payload.name,
      email: payload.email || `${payload.name.toLowerCase().replace(/\s+/g, '')}@authenticraft.org`,
      role: 'artisan',
      artisanId: newArtisanId,
      phone: payload.phone,
      avatar: newArtisan.profileImage
    };

    artisans.unshift(newArtisan);
    users.unshift(newUser);

    storageDB.saveArtisans(artisans);
    storageDB.saveUsers(users);
    storageDB.setCurrentUser(newUser);

    return { user: newUser, artisan: newArtisan };
  },

  logoutUser: async (): Promise<void> => {
    await simulateNetworkDelay(200);
    storageDB.setCurrentUser(null);
  },

  getCurrentUser: (): User | null => {
    return storageDB.getCurrentUser();
  },

  switchRole: async (targetRole: Role): Promise<User> => {
    await simulateNetworkDelay(300);
    const users = storageDB.getUsers();
    const targetUser = users.find((u) => u.role === targetRole) || {
      id: `usr-${targetRole}-${Date.now()}`,
      name: targetRole === 'admin' ? 'Dr. Rajeshwar Rao' : targetRole === 'artisan' ? 'Ramappa Gowda' : 'Ananya Sharma',
      email: `${targetRole}@authenticraft.org`,
      role: targetRole,
      artisanId: targetRole === 'artisan' ? 'ART-KA-1001' : undefined
    };

    storageDB.setCurrentUser(targetUser);
    return targetUser;
  },

  forgotPassword: async (email: string): Promise<boolean> => {
    await simulateNetworkDelay(400);
    return !!email && email.includes('@');
  },

  resetPassword: async (token: string, newPassword: string): Promise<boolean> => {
    await simulateNetworkDelay(400);
    return !!token && !!newPassword && newPassword.length >= 6;
  }
};
