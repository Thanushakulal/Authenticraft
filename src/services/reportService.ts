import { storageDB } from '../utils/storage';
import type { Report, ReportStatus } from '../types';
import { simulateNetworkDelay } from './apiConfig';
import { productService } from './productService';

export interface SubmitReportPayload {
  productId: string;
  productName?: string;
  reason: string;
  description: string;
  reportImage?: string;
}

export const reportService = {
  getCounterfeitReports: async (): Promise<Report[]> => {
    await simulateNetworkDelay(300);
    return storageDB.getReports();
  },

  getReports: async (): Promise<Report[]> => {
    return reportService.getCounterfeitReports();
  },

  getReportById: async (reportId: string): Promise<Report | null> => {
    await simulateNetworkDelay(200);
    const reports = storageDB.getReports();
    return reports.find((r) => r.reportId === reportId) || null;
  },

  submitCounterfeitReport: async (payload: SubmitReportPayload): Promise<Report> => {
    await simulateNetworkDelay(600);
    const reports = storageDB.getReports();
    const product = await productService.getProductById(payload.productId);

    const newReport: Report = {
      reportId: `REP-2024-${Math.floor(100 + Math.random() * 900)}`,
      productId: payload.productId,
      productName: payload.productName || product?.productName || 'Handicraft Product',
      reason: payload.reason,
      description: payload.description,
      reportImage: payload.reportImage || 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&q=80&w=600',
      date: new Date().toISOString(),
      status: 'Under Review',
      aiSimilarityScore: Math.floor(30 + Math.random() * 30),
      qrStatus: product ? 'Valid' : 'Invalid',
      blockchainStatus: product?.verificationStatus === 'Approved' ? 'Verified' : 'Not Verified'
    };

    reports.unshift(newReport);
    storageDB.saveReports(reports);
    return newReport;
  },

  submitReport: async (payload: SubmitReportPayload): Promise<Report> => {
    return reportService.submitCounterfeitReport(payload);
  },

  updateReportStatus: async (reportId: string, status: ReportStatus, adminNotes?: string): Promise<Report> => {
    await simulateNetworkDelay(400);
    const reports = storageDB.getReports();
    const index = reports.findIndex((r) => r.reportId === reportId);
    if (index === -1) throw new Error('Report not found');

    const updated = {
      ...reports[index],
      status,
      adminNotes: adminNotes || reports[index].adminNotes
    };

    reports[index] = updated;
    storageDB.saveReports(reports);
    return updated;
  }
};
