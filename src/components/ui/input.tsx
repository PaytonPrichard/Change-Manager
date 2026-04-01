import { type InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
}

export function Input({ label, id, className = "", ...props }: InputProps) {
  return (
    <div>
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-sm font-medium text-bone-100"
        >
          {label}
        </label>
      )}
      <input
        id={id}
        className={`block w-full rounded border border-navy-700 bg-navy-800 px-3 py-2 text-sm text-bone-50 placeholder:text-bone-200/40 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 ${className}`}
        {...props}
      />
    </div>
  );
}
