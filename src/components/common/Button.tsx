import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'gold';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  icon,
  className = '',
  disabled,
  ...props
}) => {
  const baseClasses = 'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 active:scale-95 disabled:opacity-50 disabled:pointer-events-none shadow-sm';

  const variants = {
    primary: 'bg-heritage-terracotta text-white hover:bg-heritage-terracotta-dark focus:ring-heritage-terracotta shadow-heritage-terracotta/20',
    secondary: 'bg-heritage-indigo text-white hover:bg-heritage-indigo-light focus:ring-heritage-indigo',
    gold: 'bg-heritage-gold text-slate-900 hover:bg-heritage-gold-light focus:ring-heritage-gold font-semibold shadow-heritage-gold/20',
    outline: 'border-2 border-heritage-terracotta text-heritage-terracotta hover:bg-heritage-terracotta/10 focus:ring-heritage-terracotta',
    ghost: 'text-slate-700 hover:bg-slate-100 focus:ring-slate-400 border border-transparent shadow-none',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-500'
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-xs gap-1.5',
    md: 'px-4 py-2 text-sm gap-2',
    lg: 'px-6 py-3 text-base gap-2.5 font-semibold'
  };

  return (
    <button
      className={`${baseClasses} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : icon ? (
        <span className="shrink-0">{icon}</span>
      ) : null}
      {children}
    </button>
  );
};
