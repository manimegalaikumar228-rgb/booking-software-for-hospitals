import React, { useState } from 'react';
import { Building2 } from 'lucide-react';

interface ClinicImageProps {
  src: string;
  alt: string;
  fallbackTitle?: string;
  className?: string;
}

export const ClinicImage: React.FC<ClinicImageProps> = ({
  src,
  alt,
  fallbackTitle = 'Just Smile Dental & ENT Specialities',
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 via-teal-50/60 to-slate-200 dark:from-slate-900 dark:via-teal-950/40 dark:to-slate-950 text-slate-600 dark:text-slate-300 p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="w-10 h-10 text-teal-600 dark:text-teal-400 mb-3" />
        <p className="text-sm font-medium">{fallbackTitle}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Madipakkam, Chennai
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
