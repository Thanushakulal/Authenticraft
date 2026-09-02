import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { blockchainService } from '../../services/blockchainService';
import { productService } from '../../services/productService';
import type { Certificate, Product } from '../../types';
import { DigitalCertificateCard } from '../../components/buyer/DigitalCertificateCard';
import { ArrowLeft } from 'lucide-react';

export const CertificatePage: React.FC = () => {
  const { certificateId } = useParams<{ certificateId: string }>();
  const navigate = useNavigate();
  const [certificate, setCertificate] = useState<Certificate | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchCert = async () => {
      setIsLoading(true);
      try {
        const cert = await blockchainService.getCertificateById(certificateId || 'CERT-AC-2024-1001');
        setCertificate(cert);
        if (cert) {
          const prod = await productService.getProductById(cert.productId);
          setProduct(prod);
        }
      } finally {
        setIsLoading(false);
      }
    };
    fetchCert();
  }, [certificateId]);

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-xs font-mono text-slate-500">
        Fetching Certificate from Polygon Blockchain...
      </div>
    );
  }

  if (!certificate) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <p className="text-sm font-semibold text-slate-800">Certificate Not Found</p>
        <button onClick={() => navigate(-1)} className="text-xs text-heritage-terracotta underline">Go Back</button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-heritage-terracotta"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Verification
      </button>

      <DigitalCertificateCard certificate={certificate} product={product} />
    </div>
  );
};
