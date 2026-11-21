import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'primary' | 'danger' | 'gold';
  isLoading?: boolean;
}

export const ConfirmationDialog: React.FC<ConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  variant = 'primary',
  isLoading = false
}) => {
  const { t } = useAuth();
  const effectiveConfirmText = confirmText || t('btn_confirm');
  const effectiveCancelText = cancelText || t('btn_cancel');
  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="sm">
      <div className="text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 mx-auto flex items-center justify-center">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-lg font-heritage font-bold text-slate-900">{title}</h3>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">{message}</p>
        </div>
        <div className="flex gap-3 pt-3">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            {effectiveCancelText}
          </Button>
          <Button variant={variant} onClick={onConfirm} isLoading={isLoading} className="flex-1">
            {effectiveConfirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
