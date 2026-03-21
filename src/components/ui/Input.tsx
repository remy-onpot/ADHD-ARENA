import { forwardRef, InputHTMLAttributes } from 'react';
import { cn } from '@/utils/cn';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  label?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, label, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-sm font-medium text-slate-300 mb-1">
            {label}
          </label>
        )}
        <input
          className={cn(
            'w-full px-4 py-2 bg-slate-800 border rounded-lg text-slate-200',
            'placeholder-slate-500',
            'focus:outline-none focus:ring-2 focus:ring-indigo-500/50',
            'transition-all duration-200',
            error 
              ? 'border-rose-500 focus:border-rose-500' 
              : 'border-slate-700 focus:border-indigo-500',
            className
          )}
          ref={ref}
          {...props}
        />
        {error && (
          <p className="mt-1 text-sm text-rose-400">{error}</p>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';
