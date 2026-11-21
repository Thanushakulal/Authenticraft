import { storageDB } from '../utils/storage';
import type { User, Role, Artisan } from '../types';
import { API_BASE_URL } from './apiConfig';

export interface RegisterArtisanPayload {
  name: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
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
  loginUser: async (email: string, passwordOrRole?: string | Role, role: Role = 'artisan'): Promise<{ user: User; token: string }> => {
    // If second arg is password, call backend API
    const password = typeof passwordOrRole === 'string' && passwordOrRole !== 'artisan' && passwordOrRole !== 'buyer' && passwordOrRole !== 'admin'
      ? passwordOrRole
      : 'password123';
    
    const targetRole = typeof passwordOrRole === 'string' && (passwordOrRole === 'artisan' || passwordOrRole === 'buyer' || passwordOrRole === 'admin')
      ? passwordOrRole
      : role;

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Invalid email or password');
      }

      const token = data.token;
      localStorage.setItem('authenticraft_token', token);

      const user: User = {
        id: data.artisan.id,
        name: data.artisan.fullName,
        email: data.artisan.email,
        role: (data.artisan.role || targetRole) as Role,
        artisanId: data.artisan.id,
        phone: data.artisan.phone,
        avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=400'
      };

      storageDB.setCurrentUser(user);

      // Save corresponding artisan profile for artisan role
      if (user.role === 'artisan') {
        const artisan: Artisan = {
          artisanId: user.artisanId || user.id,
          name: user.name,
          phone: user.phone || '',
          location: 'Karnataka',
          craft: 'Handicraft',
          giCategory: 'Wooden Toys & Craft',
          profileImage: user.avatar || '',
          verificationStatus: 'Approved',
          createdAt: new Date().toISOString().split('T')[0],
          language: data.artisan.preferredLanguage || 'English'
        };
        const artisans = storageDB.getArtisans();
        if (!artisans.some(a => a.artisanId === artisan.artisanId)) {
          artisans.unshift(artisan);
          storageDB.saveArtisans(artisans);
        }
      }

      return { user, token };
    } catch (error: any) {
      if (error.message.includes('Failed to fetch') || error.name === 'TypeError') {
        throw new Error('Backend server is unavailable. Please make sure port 5000 is running.');
      }
      throw error;
    }
  },

  registerArtisan: async (payload: RegisterArtisanPayload): Promise<{ user: User; artisan: Artisan }> => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: payload.name,
          email: payload.email,
          phone: payload.phone,
          password: payload.password || 'password123',
          confirmPassword: payload.confirmPassword,
          preferredLanguage: payload.language || 'English'
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Artisan registration failed');
      }

      const token = data.token;
      localStorage.setItem('authenticraft_token', token);

      const user: User = {
        id: data.artisan.id,
        name: data.artisan.fullName,
        email: data.artisan.email,
        role: 'artisan',
        artisanId: data.artisan.id,
        phone: data.artisan.phone,
        avatar: payload.profileImage || 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=400'
      };

      const artisan: Artisan = {
        artisanId: data.artisan.id,
        name: data.artisan.fullName,
        phone: data.artisan.phone,
        location: payload.location,
        craft: payload.craft,
        giCategory: payload.giCategory,
        profileImage: user.avatar || '',
        verificationStatus: 'Approved',
        createdAt: new Date().toISOString().split('T')[0],
        language: data.artisan.preferredLanguage || 'English',
        idProofDetails: payload.idProofDetails || payload.identificationDetails || 'Aadhaar Verified'
      };

      const artisans = storageDB.getArtisans();
      artisans.unshift(artisan);
      storageDB.saveArtisans(artisans);
      storageDB.setCurrentUser(user);

      return { user, artisan };
    } catch (error: any) {
      if (error.message.includes('Failed to fetch') || error.name === 'TypeError') {
        throw new Error('Backend server is unavailable. Please make sure port 5000 is running.');
      }
      throw error;
    }
  },

  getCurrentUserFromToken: async (): Promise<User | null> => {
    const token = localStorage.getItem('authenticraft_token');
    if (!token) return null;

    try {
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.artisan) {
        localStorage.removeItem('authenticraft_token');
        storageDB.setCurrentUser(null);
        return null;
      }

      const user: User = {
        id: data.artisan.id,
        name: data.artisan.fullName,
        email: data.artisan.email,
        role: (data.artisan.role || 'artisan') as Role,
        artisanId: data.artisan.id,
        phone: data.artisan.phone,
        avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=400'
      };

      storageDB.setCurrentUser(user);
      return user;
    } catch (error) {
      localStorage.removeItem('authenticraft_token');
      storageDB.setCurrentUser(null);
      return null;
    }
  },

  logoutUser: async (): Promise<void> => {
    localStorage.removeItem('authenticraft_token');
    storageDB.setCurrentUser(null);
  },

  getCurrentUser: (): User | null => {
    return storageDB.getCurrentUser();
  },

  switchRole: async (targetRole: Role): Promise<User> => {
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
    return !!email && email.includes('@');
  },

  resetPassword: async (token: string, newPassword: string): Promise<boolean> => {
    return !!token && !!newPassword && newPassword.length >= 6;
  }
};
