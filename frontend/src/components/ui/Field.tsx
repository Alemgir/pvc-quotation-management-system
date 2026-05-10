import React from "react";

interface FieldProps {
  label: string;
  help?: string;
  children: React.ReactNode;
  error?: string;
  className?: string;
}

export function Field({ label, help, children, error, className = "" }: FieldProps) {
  return (
    <div className={className}>
      <label className="block text-sm font-semibold text-gray-700 mb-2">{label}</label>
      {children}
      {help && <p className="mt-1 text-xs text-gray-500">{help}</p>}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
