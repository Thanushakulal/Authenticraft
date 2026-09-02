import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { QRScannerModal } from '../../components/buyer/QRScannerModal';
import { productService } from '../../services/productService';
import type { Product } from '../../types';
import { storageDB } from '../../utils/storage';
import { QrCode, Search, ShieldCheck, ArrowRight, Award, Package, ToggleRight } from 'lucide-react';

export const BuyerHomePage: React.FC = () => {
  const navigate = useNavigate();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [productIdInput, setProductIdInput] = useState('');
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    const fetchList = async () => {
      const list = await productService.getProducts();
      setProducts(list);
    };
    fetchList();
  }, []);

  const handleManualSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (productIdInput.trim()) {
      navigate(`/verify?productId=${encodeURIComponent(productIdInput.trim())}`);
    }
  };

  const isDemo = storageDB.isDemoMode();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Prominent Verification Hero Banner */}
      <div className="relative rounded-3xl bg-gradient-to-br from-heritage-indigo via-slate-900 to-heritage-indigo text-white p-8 sm:p-14 overflow-hidden shadow-2xl border border-amber-500/20">
        <div className="absolute -right-12 -bottom-12 opacity-10 pointer-events-none">
          <ShieldCheck className="w-96 h-96 text-heritage-gold" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-6 text-center sm:text-left">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-mono">
            <Award className="w-3.5 h-3.5" /> Official GI Authenticity Verification Portal
          </div>

          <h1 className="text-3xl sm:text-5xl font-heritage font-bold tracking-tight">
            Verify a GI Handicraft
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-sans">
            “Verify the origin, artisan, GI information and physical authenticity of a handicraft before you buy.”
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-4 pt-2">
            <Button
              variant="gold"
              size="lg"
              onClick={() => setScannerOpen(true)}
              icon={<QrCode className="w-5 h-5 text-slate-900" />}
              className="w-full sm:w-auto shadow-lg"
            >
              Scan QR Code
            </Button>

            <form onSubmit={handleManualSearch} className="w-full sm:w-auto flex-1 max-w-md">
              <div className="flex gap-2 p-1.5 bg-slate-800/90 rounded-2xl border border-slate-700">
                <input
                  type="text"
                  placeholder="Enter Product ID (e.g. AC-KA-1001)..."
                  value={productIdInput}
                  onChange={(e) => setProductIdInput(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-mono text-white bg-transparent focus:outline-none placeholder-slate-400"
                />
                <Button type="submit" size="sm" variant="primary" icon={<Search className="w-3.5 h-3.5" />}>
                  Inspect
                </Button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* Registered Handicrafts Collection */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-heritage font-bold text-slate-900">
            Registered GI Handicrafts ({products.length})
          </h3>
          <span className="text-xs text-slate-400 font-mono">
            {isDemo ? 'Demo Mode Active' : 'Production Mode (Real DB Data)'}
          </span>
        </div>

        {products.length === 0 ? (
          <div className="p-8 rounded-3xl bg-white border border-slate-200 text-center space-y-4 shadow-sm">
            <Package className="w-12 h-12 text-slate-300 mx-auto" />
            <h4 className="text-base font-heritage font-bold text-slate-900">No products registered yet</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Scan a product QR code above, register as an artisan to submit products, or enable Demo Mode in the header to preview sample data.
            </p>
            <div className="pt-2">
              <Button
                variant="gold"
                size="sm"
                onClick={() => {
                  storageDB.toggleDemoMode(true);
                  window.location.reload();
                }}
              >
                <ToggleRight className="w-4 h-4 mr-1" /> Load Demo Data Mode
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((p) => (
              <div
                key={p.productId}
                onClick={() => navigate(`/verify?productId=${p.productId}`)}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-all cursor-pointer space-y-3 group"
              >
                <div className="aspect-square rounded-xl overflow-hidden bg-slate-900 relative">
                  <img src={p.productImages[0]} alt={p.productName} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                  <span className="absolute top-2 left-2 bg-slate-900/80 text-amber-300 text-[10px] font-mono px-2 py-0.5 rounded-full">
                    {p.productId}
                  </span>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-mono text-heritage-terracotta">{p.giCategory}</span>
                  <h4 className="text-sm font-heritage font-bold text-slate-900 line-clamp-1">{p.productName}</h4>
                  <p className="text-xs text-slate-500">{p.artisanName}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-bold text-heritage-terracotta">
                  <span>Start Inspection</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <QRScannerModal isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
    </div>
  );
};
