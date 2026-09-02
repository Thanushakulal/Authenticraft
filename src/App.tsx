import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { ToastContainer } from './components/common/Toast';

// Pages
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';

import { ArtisanDashboardPage } from './pages/artisan/ArtisanDashboardPage';
import { AddProductPage } from './pages/artisan/AddProductPage';
import { MyProductsPage } from './pages/artisan/MyProductsPage';
import { ArtisanProductDetailPage } from './pages/artisan/ArtisanProductDetailPage';
import { ArtisanProfilePage } from './pages/artisan/ArtisanProfilePage';

import { BuyerHomePage } from './pages/buyer/BuyerHomePage';
import { VerificationPage } from './pages/buyer/VerificationPage';
import { BuyerHistoryPage } from './pages/buyer/BuyerHistoryPage';
import { CertificatePage } from './pages/buyer/CertificatePage';
import { ReportProductPage } from './pages/buyer/ReportProductPage';
import { AboutGIPage } from './pages/buyer/AboutGIPage';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminArtisansPage } from './pages/admin/AdminArtisansPage';
import { AdminProductsPage } from './pages/admin/AdminProductsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';

const AppContent: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-heritage-silk text-slate-800">
      <Navbar />
      <main className="flex-1">
        <Routes>
          {/* Public & Buyer Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/verify" element={<VerificationPage />} />
          <Route path="/buyer/home" element={<BuyerHomePage />} />
          <Route path="/buyer/history" element={<BuyerHistoryPage />} />
          <Route path="/buyer/report" element={<ReportProductPage />} />
          <Route path="/certificate/:certificateId" element={<CertificatePage />} />
          <Route path="/about-gi" element={<AboutGIPage />} />

          {/* Artisan Routes */}
          <Route path="/artisan/dashboard" element={<ArtisanDashboardPage />} />
          <Route path="/artisan/add-product" element={<AddProductPage />} />
          <Route path="/artisan/my-products" element={<MyProductsPage />} />
          <Route path="/artisan/product/:productId" element={<ArtisanProductDetailPage />} />
          <Route path="/artisan/profile" element={<ArtisanProfilePage />} />

          {/* Admin Routes */}
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/artisans" element={<AdminArtisansPage />} />
          <Route path="/admin/products" element={<AdminProductsPage />} />
          <Route path="/admin/reports" element={<AdminReportsPage />} />
          <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
      <ToastContainer />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
        <NotificationProvider>
          <AppContent />
        </NotificationProvider>
      </AuthProvider>
    </Router>
  );
};

export default App;
