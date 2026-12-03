import type { SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
  surface?: 'canvas' | 'soft';
}

export function SelectField({
  wrapperClassName = '',
  className = '',
  surface = 'canvas',
  children,
  ...props
}: SelectFieldProps) {
  const bgClass = surface === 'soft' ? 'bg-surface-soft' : 'bg-canvas';

  return (
    <div className={`relative inline-flex items-center min-w-0 ${wrapperClassName}`}>
      <select
        {...props}
        className={`w-full appearance-none h-[36px] pl-sm pr-[30px] rounded-sm border border-hairline ${bgClass} hover:border-hairline-strong focus:bg-canvas focus:border-ink focus-visible:outline-2 focus-visible:outline-accent text-caption-md font-medium text-ink outline-none cursor-pointer transition-colors truncate ${className}`}
      >
        {children}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-[8px] flex items-center text-mute"
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </span>
    </div>
  );
}
