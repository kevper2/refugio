import React from 'react';

export function CheckerboardGrid({
  rows = 2,
  cols = 5,
  className = '',
}: {
  rows?: number;
  cols?: number;
  className?: string;
}) {
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isRed = (r + c) % 2 === 0;
      cells.push(
        <span
          key={`${r}-${c}`}
          className={`block w-3 h-3 ${isRed ? 'bg-[#BA1F16]' : 'bg-transparent'}`}
        />
      );
    }
  }
  return (
    <div
      className={`grid shrink-0 ${className}`}
      style={{ gridTemplateColumns: `repeat(${cols}, 0.75rem)` }}
      aria-hidden="true"
    >
      {cells}
    </div>
  );
}

export function MascotSandwichSVG({ className = 'w-28 h-24' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 180 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Mascota de El Refugio"
    >
      {/* Action rays */}
      <path d="M22 34L8 22M30 22L24 8M136 22L146 10" stroke="#BA1F16" strokeWidth="4" strokeLinecap="round" />
      {/* Back leg & shoe */}
      <path d="M62 96C56 108 46 116 38 118" stroke="#BA1F16" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="34" cy="122" rx="14" ry="8" fill="#FBF7EC" stroke="#BA1F16" strokeWidth="4" />
      {/* Front leg & shoe */}
      <path d="M98 96C106 108 114 114 116 122" stroke="#BA1F16" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="122" cy="126" rx="15" ry="8" fill="#FBF7EC" stroke="#BA1F16" strokeWidth="4" />
      {/* Sandwich bottom bread */}
      <path
        d="M36 74C36 88 54 98 84 98C114 98 134 86 134 74L126 68H44L36 74Z"
        fill="#FBF7EC"
        stroke="#BA1F16"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Wavy filling (lettuce, tomato, cheese) */}
      <path
        d="M30 66C40 58 50 74 62 66C74 58 84 74 96 66C108 58 118 74 132 64C140 58 144 68 136 73C124 80 112 72 98 76C84 80 72 72 58 76C44 80 34 74 30 66Z"
        fill="#BA1F16"
      />
      {/* Sandwich top bun */}
      <path
        d="M34 62C32 42 54 24 86 24C118 24 138 40 136 60C122 65 46 65 34 62Z"
        fill="#FBF7EC"
        stroke="#BA1F16"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {/* Sesame / focaccia herbs */}
      <circle cx="58" cy="36" r="2.2" fill="#BA1F16" />
      <circle cx="110" cy="38" r="2.2" fill="#BA1F16" />
      <circle cx="122" cy="48" r="2" fill="#BA1F16" />
      {/* Vintage cartoon eyes */}
      <ellipse cx="78" cy="46" rx="5.5" ry="7.5" fill="#FBF7EC" stroke="#BA1F16" strokeWidth="3" />
      <ellipse cx="94" cy="46" rx="5.5" ry="7.5" fill="#FBF7EC" stroke="#BA1F16" strokeWidth="3" />
      <circle cx="80" cy="47" r="2.3" fill="#BA1F16" />
      <circle cx="96" cy="47" r="2.3" fill="#BA1F16" />
      {/* Smile */}
      <path d="M74 56C81 62 93 62 100 56" stroke="#BA1F16" strokeWidth="3" strokeLinecap="round" />
      {/* Arms & gloves */}
      <path d="M36 64C20 66 18 78 26 84" stroke="#BA1F16" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="28" cy="87" r="7" fill="#FBF7EC" stroke="#BA1F16" strokeWidth="3.5" />
      <path d="M134 62C148 64 156 72 148 80" stroke="#BA1F16" strokeWidth="4.5" strokeLinecap="round" />
      <circle cx="145" cy="82" r="7" fill="#FBF7EC" stroke="#BA1F16" strokeWidth="3.5" />
    </svg>
  );
}

export function MountainPeaksSVG({ className = 'w-20 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M6 42L34 12L54 32L76 8L114 42"
        stroke="#0D4D2C"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25 22L34 26L43 21M66 19L76 24L86 18"
        stroke="#0D4D2C"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M2 42H118" stroke="#0D4D2C" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function MiniPeakSVG({ className = 'w-10 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 60 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4 24L20 7L32 18L42 10L56 24"
        stroke="#0D4D2C"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PizzaSliceArt({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <path d="M26 12L20 4M40 10V2M54 14L62 6" stroke="#BA1F16" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M16 32C30 22 50 22 64 32L40 72L16 32Z"
        fill="#FBF7EC"
        stroke="#BA1F16"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M16 32C30 24 50 24 64 32" stroke="#BA1F16" strokeWidth="5" strokeLinecap="round" />
      <circle cx="34" cy="40" r="3.5" fill="#BA1F16" />
      <circle cx="46" cy="44" r="3.5" fill="#BA1F16" />
      <circle cx="39" cy="54" r="3" fill="#BA1F16" />
    </svg>
  );
}

export function PapasArt({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <path d="M26 14L20 6M40 12V3M54 14L60 6" stroke="#BA1F16" strokeWidth="3" strokeLinecap="round" />
      <path d="M26 42L22 22H29L32 42M36 42V19H43V42M48 42L51 22H58L54 42" stroke="#BA1F16" strokeWidth="2.8" fill="#FBF7EC" />
      <path
        d="M22 42H58L52 68H28L22 42Z"
        fill="#FBF7EC"
        stroke="#BA1F16"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M32 54H48" stroke="#BA1F16" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function BebidaCanArt({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <path d="M24 14L18 6M40 12V3M56 14L62 6" stroke="#BA1F16" strokeWidth="3" strokeLinecap="round" />
      <rect x="25" y="22" width="30" height="46" rx="6" fill="#FBF7EC" stroke="#BA1F16" strokeWidth="3" />
      <path d="M25 32H55M25 58H55" stroke="#BA1F16" strokeWidth="2.5" />
      <path d="M30 50L38 39L43 45L49 40L52 50" stroke="#BA1F16" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ClassicSandwichArt({ className = 'w-16 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 90 70" fill="none" className={className} aria-hidden="true">
      <path d="M30 12L24 4M45 10V2M60 12L66 4" stroke="#BA1F16" strokeWidth="3" strokeLinecap="round" />
      <path d="M16 34C16 22 74 22 74 34H16Z" fill="#FBF7EC" stroke="#BA1F16" strokeWidth="3" strokeLinejoin="round" />
      <path d="M14 40C24 35 34 45 45 40C56 35 66 45 76 40" stroke="#BA1F16" strokeWidth="4" strokeLinecap="round" />
      <rect x="16" y="46" width="58" height="10" rx="5" fill="#FBF7EC" stroke="#BA1F16" strokeWidth="3" />
    </svg>
  );
}

export function MilanesaNapoArt({ className = 'w-16 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 90 70" fill="none" className={className} aria-hidden="true">
      <path d="M32 12L26 4M46 10V2M60 12L66 4" stroke="#BA1F16" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="45" cy="44" rx="34" ry="18" fill="#FBF7EC" stroke="#BA1F16" strokeWidth="3" />
      <path
        d="M22 44C24 34 38 31 54 34C66 36 72 44 66 50C58 55 34 55 24 50C20 48 20 46 22 44Z"
        fill="#BA1F16"
        fillOpacity="0.14"
        stroke="#BA1F16"
        strokeWidth="2.8"
      />
      <circle cx="38" cy="42" r="2.5" fill="#BA1F16" />
      <circle cx="50" cy="45" r="2.5" fill="#BA1F16" />
      <circle cx="44" cy="39" r="2" fill="#BA1F16" />
    </svg>
  );
}
