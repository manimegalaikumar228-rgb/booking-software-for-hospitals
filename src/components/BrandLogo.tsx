import React from 'react';

interface BrandLogoProps {
  inverted?: boolean;
  className?: string;
}

const CLINIC_LOGO_SRC = '/assets/aistudio/20261127_092612_0000_bfbe4d2d.png';

export const BrandLogo: React.FC<BrandLogoProps> = ({ inverted = false, className = '' }) => {
  return (
    <span
      className={`inline-flex items-center shrink-0 rounded-lg transition-colors ${
        inverted
          ? 'bg-white px-2.5 py-1'
          : 'dark:bg-white dark:px-2 dark:py-0.5'
      } ${className}`}
    >
      <img
        src={CLINIC_LOGO_SRC}
        alt="Just Smile Dental & ENT Specialities"
        className="h-10 sm:h-11 w-auto max-w-[190px] object-contain block"
      />
    </span>
  );
};
