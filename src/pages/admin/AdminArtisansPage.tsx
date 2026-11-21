import React, { useState, useEffect } from 'react';
import { artisanService } from '../../services/artisanService';
import type { Artisan } from '../../types';
import { StatusBadge } from '../../components/common/Badge';
import { ErrorBoundary } from '../../components/common/ErrorBoundary';
import { Search, AlertTriangle, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button } from '../../components/common/Button';

export const AdminArtisansPageContent: React.FC = () => {
  const { t } = useAuth();
  const [artisans, setArtisans] = useState<Artisan[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isError, setIsError] = useState(false);

  const fetchArtisans = async () => {
    setIsLoading(true);
    setIsError(false);
    try {
      const list = await artisanService.getArtisans();
      setArtisans(list || []);
    } catch (err) {
      console.error('Error fetching artisans:', err);
      setIsError(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchArtisans();
  }, []);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-10 h-10 border-4 border-heritage-indigo border-t-transparent rounded-full animate-spin mx-auto"></div>
        <p className="text-xs text-slate-500 font-mono">{t('admin_loading_artisans')}</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto" />
        <h2 className="text-lg font-heritage font-bold text-slate-900">{t('admin_error_artisans')}</h2>
        <Button variant="primary" onClick={fetchArtisans} icon={<RefreshCw className="w-4 h-4" />}>
          {t('btn_retry')}
        </Button>
      </div>
    );
  }

  const filtered = (artisans || []).filter(
    (a) =>
      a &&
      (a.name?.toLowerCase().includes(search.toLowerCase()) ||
        a.artisanId?.toLowerCase().includes(search.toLowerCase()) ||
        a.craft?.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heritage font-bold text-slate-900">{t('admin_artisans_title')}</h1>
          <p className="text-xs text-slate-500">{t('admin_artisans_subtitle')}</p>
        </div>
        <div className="relative w-full sm:w-72">
          <input
            type="text"
            placeholder={t('admin_search_artisan')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-heritage-terracotta"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 font-mono">
            {t('admin_no_artisans')}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-mono border-b border-slate-200 uppercase">
                <tr>
                  <th className="p-4">{t('nav_artisans')}</th>
                  <th className="p-4">{t('auth_artisan_craft')}</th>
                  <th className="p-4">{t('auth_artisan_location')}</th>
                  <th className="p-4">{t('auth_artisan_id_proof')}</th>
                  <th className="p-4">{t('history_col_result')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {filtered.map((a) => (
                  <tr key={a.artisanId} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img src={a.profileImage} alt={a.name} className="w-10 h-10 rounded-full object-cover border-2 border-heritage-gold" />
                        <div>
                          <p className="font-heritage font-bold text-slate-900">{a.name}</p>
                          <p className="font-mono text-[10px] text-slate-400">ID: {a.artisanId}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 font-semibold text-slate-700">{a.craft}</td>
                    <td className="p-4 text-slate-600">{a.location}</td>
                    <td className="p-4 font-mono text-slate-500">{a.idProofDetails}</td>
                    <td className="p-4">
                      <StatusBadge status={a.verificationStatus} size="sm" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export const AdminArtisansPage: React.FC = () => (
  <ErrorBoundary fallbackTitle="Admin Artisan Registry Error">
    <AdminArtisansPageContent />
  </ErrorBoundary>
);
