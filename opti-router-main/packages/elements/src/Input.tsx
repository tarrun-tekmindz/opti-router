import type { ChangeEvent } from 'react';

type InputProps = {
  label?: string;
  type?: string;
  value: string | number;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  className?: string;
  min?: number | string;
  max?: number | string;
  step?: number | string;
};

export const Input = ({
  label,
  type = 'text',
  value,
  onChange,
  placeholder = '',
  className = '',
  min,
  max,
  step
}: InputProps) => (
  <div className={`flex flex-col ${className}`}>
    {label && <label className="mb-1 text-sm font-semibold text-slate-700">{label}</label>}
    <input
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      min={min}
      max={max}
      step={step}
      className="px-3 py-2 bg-white text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-shadow"
    />
  </div>
);
