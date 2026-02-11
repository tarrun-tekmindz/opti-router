import type { ChangeEvent } from 'react';

type TextAreaProps = {
  label?: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder?: string;
  className?: string;
  rows?: number;
};

export const TextArea = ({
  label,
  value,
  onChange,
  placeholder = '',
  className = '',
  rows = 3
}: TextAreaProps) => (
  <div className={`flex flex-col ${className}`}>
    {label && <label className="mb-1 text-sm font-semibold text-slate-700">{label}</label>}
    <textarea
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      rows={rows}
      className="px-3 py-2 bg-white text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-shadow resize-none"
    />
  </div>
);
