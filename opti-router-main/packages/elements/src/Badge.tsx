import type { ReactNode } from 'react';

type BadgeProps = {
  children?: ReactNode;
  color?: 'blue' | 'green' | 'yellow' | 'red';
};

export const Badge = ({ children, color = 'blue' }: BadgeProps) => {
  const colors = {
    blue: 'bg-blue-100 text-blue-800',
    green: 'bg-green-100 text-green-800',
    yellow: 'bg-yellow-100 text-yellow-800',
    red: 'bg-red-100 text-red-800',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colors[color]}`}>
      {children}
    </span>
  );
};
