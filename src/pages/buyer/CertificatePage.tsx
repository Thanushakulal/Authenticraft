import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { blockchainService } from '../../services/blockchainService';
import { productService } from '../../services/productService';
import type { Certificate, Product } from '../../types';
import { DigitalCertificateCard } from '../../components/buyer/DigitalCertificateCard';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

import { API_BASE_URL } from '../../services/apiConfig';

export const CertificatePage: React.FC = () => {
  const { t } = useAuth();
  const { certificateId } = useParams<{ certificateId: string }>();
  const navigate = useNavigate();
  const [certificate, setCertificate] = useState<Certificate | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchCert = async () => {
      setIsLoading(true);
      try {
        const targetId = certificateId || 'CERT-AC-2024-1001';
        const cert = await blockchainService.getCertificateById(targetId);
        setCertificate(cert);
        if (cert) {
          const prod = await productService.getProductById(cert.productId);
          setProduct(prod);
        } else {
          // If not in local demo storage, query backend verification endpoint
          try {
            const cleanId = targetId.startsWith('CERT-') ? targetId.replace('CERT-', '') : targetId;
            const res = await fetch(`${API_BASE_URL}/verification/${encodeURIComponent(cleanId)}`);
            const data = await res.json();
            if (res.ok && data.success && data.product) {
              const p = data.product;
              setProduct({
                productId: p.productId,
                productName: p.productName,
                giCategory: p.giCategory,
                origin: p.placeOfOrigin || p.origin,
                description: p.description,
                creationDate: p.creationDate,
                productImages: p.images && p.images.length > 0 ? p.images : [],
                artisanId: 'artisan',
                artisanName: p.artisanName,
                verificationStatus: p.status === 'approved' ? 'Approved' : 'Pending',
                status: p.status,
                blockchainStatus: data.blockchain?.registered ? 'registered' : 'not_registered',
                blockchainTransactionId: data.blockchain?.transactionHash || undefined,
                blockchainTransactionHash: data.blockchain?.transactionHash || undefined,
                blockchainContractAddress: data.blockchain?.contractAddress || undefined,
                blockchainBlockNumber: data.blockchain?.blockNumber || undefined,
                blockchainProductHash: data.blockchain?.onChainHash || data.blockchain?.expectedHash || undefined,
                blockchainRegisteredAt: data.blockchain?.registeredAt || undefined,
                createdAt: new Date().toISOString()
              });
            }
          } catch (e) {
            console.error('Failed to fetch product verification for certificate:', e);
          }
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
        {t('cert_fetching')}
      </div>
    );
  }

  if (!certificate && !product) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <p className="text-sm font-semibold text-slate-800">{t('cert_not_found')}</p>
        <button onClick={() => navigate(-1)} className="text-xs text-heritage-terracotta underline">{t('cert_back_to_verify')}</button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-heritage-terracotta"
      >
        <ArrowLeft className="w-4 h-4" /> {t('cert_back_to_verify')}
      </button>

      <DigitalCertificateCard certificate={certificate} product={product} />
    </div>
  );
};
