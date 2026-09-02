import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User, Role } from '../types';
import { authService, type RegisterArtisanPayload } from '../services/authService';
import { storageDB } from '../utils/storage';
import { translateUI, type TranslationKey } from '../translations';

interface AuthContextType {
  user: User | null;
  role: Role;
  isAuthenticated: boolean;
  isLoading: boolean;
  selectedLanguage: string;
  setLanguage: (lang: string) => void;
  t: (key: TranslationKey) => string;
  login: (email: string, role: Role) => Promise<void>;
  registerArtisan: (payload: RegisterArtisanPayload) => Promise<void>;
  logout: () => Promise<void>;
  switchRole: (role: Role) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedLanguage, setSelectedLanguageState] = useState<string>('English');

  useEffect(() => {
    const currentUser = storageDB.getCurrentUser();
    const lang = storageDB.getLanguage();
    setUser(currentUser);
    setSelectedLanguageState(lang);
    setIsLoading(false);
  }, []);

  const setLanguage = (lang: string) => {
    setSelectedLanguageState(lang);
    storageDB.setLanguage(lang);
  };

  const t = (key: TranslationKey): string => {
    return translateUI(key, selectedLanguage);
  };

  const login = async (email: string, role: Role) => {
    setIsLoading(true);
    try {
      const res = await authService.loginUser(email, role);
      setUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const registerArtisan = async (payload: RegisterArtisanPayload) => {
    setIsLoading(true);
    try {
      const res = await authService.registerArtisan(payload);
      setUser(res.user);
      if (payload.language) {
        setLanguage(payload.language);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await authService.logoutUser();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  const switchRole = async (targetRole: Role) => {
    setIsLoading(true);
    try {
      const updatedUser = await authService.switchRole(targetRole);
      setUser(updatedUser);
    } finally {
      setIsLoading(false);
    }
  };

  const role: Role = user?.role || 'buyer';

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isAuthenticated: !!user,
        isLoading,
        selectedLanguage,
        setLanguage,
        t,
        login,
        registerArtisan,
        logout,
        switchRole
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
