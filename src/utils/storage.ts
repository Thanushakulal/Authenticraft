import { DEMO_USERS, DEMO_ARTISANS, DEMO_PRODUCTS, DEMO_VERIFICATIONS, DEMO_REPORTS, DEMO_CERTIFICATES } from '../data/seedData';
import type { Artisan, Product, Verification, Report, Certificate, User } from '../types';

const STORAGE_KEYS = {
  USERS: 'authenticraft_users',
  ARTISANS: 'authenticraft_artisans',
  PRODUCTS: 'authenticraft_products',
  VERIFICATIONS: 'authenticraft_verifications',
  REPORTS: 'authenticraft_reports',
  CERTIFICATES: 'authenticraft_certificates',
  CURRENT_USER: 'authenticraft_current_user',
  LANGUAGE: 'authenticraft_selected_language',
  DEMO_MODE: 'authenticraft_demo_mode_active'
};

// Initialize localStorage: Production mode starts EMPTY by default.
export const initializeStorage = () => {
  if (localStorage.getItem(STORAGE_KEYS.USERS) === null) {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify([]));
  }
  if (localStorage.getItem(STORAGE_KEYS.ARTISANS) === null) {
    localStorage.setItem(STORAGE_KEYS.ARTISANS, JSON.stringify([]));
  }
  if (localStorage.getItem(STORAGE_KEYS.PRODUCTS) === null) {
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify([]));
  }
  if (localStorage.getItem(STORAGE_KEYS.VERIFICATIONS) === null) {
    localStorage.setItem(STORAGE_KEYS.VERIFICATIONS, JSON.stringify([]));
  }
  if (localStorage.getItem(STORAGE_KEYS.REPORTS) === null) {
    localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify([]));
  }
  if (localStorage.getItem(STORAGE_KEYS.CERTIFICATES) === null) {
    localStorage.setItem(STORAGE_KEYS.CERTIFICATES, JSON.stringify([]));
  }
  if (localStorage.getItem(STORAGE_KEYS.LANGUAGE) === null) {
    localStorage.setItem(STORAGE_KEYS.LANGUAGE, 'English');
  }
};

export const getCollection = <T>(key: string): T[] => {
  try {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : [];
  } catch (err) {
    console.error(`Error reading ${key} from storage:`, err);
    return [];
  }
};

export const saveCollection = <T>(key: string, data: T[]): void => {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (err) {
    console.error(`Error saving ${key} to storage:`, err);
  }
};

export const storageDB = {
  KEYS: STORAGE_KEYS,

  getUsers: (): User[] => getCollection<User>(STORAGE_KEYS.USERS),
  saveUsers: (users: User[]) => saveCollection(STORAGE_KEYS.USERS, users),

  getArtisans: (): Artisan[] => getCollection<Artisan>(STORAGE_KEYS.ARTISANS),
  saveArtisans: (artisans: Artisan[]) => saveCollection(STORAGE_KEYS.ARTISANS, artisans),

  getProducts: (): Product[] => getCollection<Product>(STORAGE_KEYS.PRODUCTS),
  saveProducts: (products: Product[]) => saveCollection(STORAGE_KEYS.PRODUCTS, products),

  getVerifications: (): Verification[] => getCollection<Verification>(STORAGE_KEYS.VERIFICATIONS),
  saveVerifications: (verifications: Verification[]) => saveCollection(STORAGE_KEYS.VERIFICATIONS, verifications),

  getReports: (): Report[] => getCollection<Report>(STORAGE_KEYS.REPORTS),
  saveReports: (reports: Report[]) => saveCollection(STORAGE_KEYS.REPORTS, reports),

  getCertificates: (): Certificate[] => getCollection<Certificate>(STORAGE_KEYS.CERTIFICATES),
  saveCertificates: (certificates: Certificate[]) => saveCollection(STORAGE_KEYS.CERTIFICATES, certificates),

  getCurrentUser: (): User | null => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },
  setCurrentUser: (user: User | null) => {
    if (user) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  },

  getLanguage: (): string => localStorage.getItem(STORAGE_KEYS.LANGUAGE) || 'English',
  setLanguage: (lang: string) => localStorage.setItem(STORAGE_KEYS.LANGUAGE, lang),

  isDemoMode: (): boolean => localStorage.getItem(STORAGE_KEYS.DEMO_MODE) === 'true',
  
  toggleDemoMode: (enable: boolean) => {
    if (enable) {
      localStorage.setItem(STORAGE_KEYS.DEMO_MODE, 'true');
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(DEMO_USERS));
      localStorage.setItem(STORAGE_KEYS.ARTISANS, JSON.stringify(DEMO_ARTISANS));
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(DEMO_PRODUCTS));
      localStorage.setItem(STORAGE_KEYS.VERIFICATIONS, JSON.stringify(DEMO_VERIFICATIONS));
      localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify(DEMO_REPORTS));
      localStorage.setItem(STORAGE_KEYS.CERTIFICATES, JSON.stringify(DEMO_CERTIFICATES));
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(DEMO_USERS[0]));
    } else {
      localStorage.setItem(STORAGE_KEYS.DEMO_MODE, 'false');
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.ARTISANS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.VERIFICATIONS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.REPORTS, JSON.stringify([]));
      localStorage.setItem(STORAGE_KEYS.CERTIFICATES, JSON.stringify([]));
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
    }
  },

  resetAllData: () => {
    localStorage.clear();
    initializeStorage();
  }
};

initializeStorage();
