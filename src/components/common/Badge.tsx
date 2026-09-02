import React from 'react';
import type { VerificationStatus, ReportStatus, FinalVerificationResult } from '../../types';
import { CheckCircle2, Clock, XCircle, AlertCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface BadgeProps {
  status: VerificationStatus | ReportStatus | FinalVerificationResult | string;
  size?: 'sm' | 'md' | 'lg';
}

export const StatusBadge: React.FC<BadgeProps> = ({ status, size = 'md' }) => {
  const { t } = useAuth();

  const getStatusConfig = () => {
    switch (status) {
      case 'Approved':
      case 'Verified':
        return {
          bg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />,
          label: t('badge_approved')
        };
      case 'Pending':
        return {
          bg: 'bg-amber-100 text-amber-800 border-amber-300',
          icon: <Clock className="w-3.5 h-3.5 text-amber-600" />,
          label: t('badge_pending')
        };
      case 'Rejected':
        return {
          bg: 'bg-red-100 text-red-800 border-red-300',
          icon: <XCircle className="w-3.5 h-3.5 text-red-600" />,
          label: t('badge_rejected')
        };
      case 'Likely Authentic':
        return {
          bg: 'bg-emerald-100 text-emerald-900 border-emerald-400 font-bold',
          icon: <ShieldCheck className="w-4 h-4 text-emerald-600" />,
          label: t('badge_likely_authentic')
        };
      case 'Possible Mismatch':
        return {
          bg: 'bg-orange-100 text-orange-900 border-orange-400 font-bold',
          icon: <AlertCircle className="w-4 h-4 text-orange-600" />,
          label: t('badge_possible_mismatch')
        };
      case 'Under Review':
        return {
          bg: 'bg-blue-100 text-blue-800 border-blue-300',
          icon: <Clock className="w-3.5 h-3.5 text-blue-600" />,
          label: t('badge_under_review')
        };
      case 'Confirmed Suspicious':
        return {
          bg: 'bg-rose-100 text-rose-800 border-rose-300 font-bold',
          icon: <XCircle className="w-3.5 h-3.5 text-rose-600" />,
          label: t('badge_confirmed_suspicious')
        };
      case 'Resolved':
        return {
          bg: 'bg-slate-100 text-slate-800 border-slate-300',
          icon: <CheckCircle2 className="w-3.5 h-3.5 text-slate-600" />,
          label: t('badge_resolved')
        };
      default:
        return {
          bg: 'bg-slate-100 text-slate-700 border-slate-300',
          icon: <Clock className="w-3.5 h-3.5 text-slate-500" />,
          label: status
        };
    }
  };

  const config = getStatusConfig();

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-[10px]',
    md: 'px-2.5 py-1 text-xs',
    lg: 'px-3.5 py-1.5 text-sm font-semibold'
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-mono ${config.bg} ${sizeClasses[size]}`}
    >
      {config.icon}
      <span>{config.label}</span>
    </span>
  );
};
