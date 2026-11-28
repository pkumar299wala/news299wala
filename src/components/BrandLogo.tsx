import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md' }) => {
  const iconClass =
    size === 'sm' ? 'w-10 h-10' : size === 'lg' ? 'w-16 h-16' : 'w-12 h-12';

  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <svg
        viewBox="0 0 120 120"
        className={`${iconClass} shrink-0`}
        aria-label="News299wala Eye in Crowd Logo"
        role="img"
      >
        <rect width="120" height="120" rx="18" fill="#0A0A0A" />
        {/* Crowd silhouettes standing around the base */}
        <g fill="#FFFFFF" opacity="0.92">
          <circle cx="16" cy="86" r="5" />
          <path d="M9 112 C9 98, 23 98, 23 112 Z" />
          <circle cx="30" cy="82" r="5.5" />
          <path d="M22 112 C22 96, 38 96, 38 112 Z" />
          <circle cx="44" cy="85" r="5" />
          <path d="M37 112 C37 98, 51 98, 51 112 Z" />
          <circle cx="76" cy="85" r="5" />
          <path d="M69 112 C69 98, 83 98, 83 112 Z" />
          <circle cx="90" cy="82" r="5.5" />
          <path d="M82 112 C82 96, 98 96, 98 112 Z" />
          <circle cx="104" cy="86" r="5" />
          <path d="M97 112 C97 98, 111 98, 111 112 Z" />
        </g>
        {/* Central standing pillar / pedestal supporting the Eye in crowd */}
        <path d="M52 112 L55 72 L65 72 L68 112 Z" fill="#DC2626" />
        {/* Large standing Eye */}
        <path
          d="M12 46 C28 20, 92 20, 108 46 C92 72, 28 72, 12 46 Z"
          fill="#FFFFFF"
          stroke="#DC2626"
          strokeWidth="4.5"
        />
        {/* Red Iris */}
        <circle cx="60" cy="46" r="22" fill="#DC2626" />
        {/* Black Pupil Ring */}
        <circle cx="60" cy="46" r="18" fill="#0A0A0A" />
        {/* Bold 299 inside Eye */}
        <text
          x="60"
          y="52"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="17"
          fontWeight="800"
          fontFamily="Oswald, Arial, sans-serif"
          letterSpacing="0.5"
        >
          299
        </text>
      </svg>
      <div className="flex flex-col leading-none whitespace-nowrap">
        <span className="font-display text-xl sm:text-2xl font-bold tracking-tight text-neutral-950">
          News<span className="text-red-600">299</span>wala
        </span>
      </div>
    </div>
  );
};
