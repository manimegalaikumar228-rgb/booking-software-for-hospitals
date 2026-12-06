import React from 'react';
import { CLINIC_INFO } from '../data/clinicData';

interface BrandLogoProps {
  inverted?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ inverted = false, className = '' }) => {
  return (
    <span
      className={`font-display inline-block text-[13px] sm:text-base lg:text-lg font-bold tracking-tight leading-tight whitespace-nowrap truncate max-w-full transition-colors ${
        inverted ? 'text-white' : 'text-slate-900 dark:text-white'
      } ${className}`}
    >
      {CLINIC_INFO.name}
    </span>
  );
};
