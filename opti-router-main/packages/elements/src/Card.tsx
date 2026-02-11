import type { ReactNode } from 'react';

type CardProps = {
  children?: ReactNode;
  className?: string;
};

export const Card = ({ children, className = '' }: CardProps) => (
  <div className={`bg-white rounded-xl shadow-sm border border-slate-200 p-4 md:p-6 ${className}`}>
    {children}
  </div>
);
