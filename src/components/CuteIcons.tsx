import type { ReactNode } from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

export function HeartFace({
  size = 24,
  className,
  filled = false,
  fillColor,
  strokeColor = '#3E3447',
}: IconProps & { filled?: boolean; fillColor?: string; strokeColor?: string }) {
  const fill = fillColor ?? (filled ? '#FF7898' : '#FFE7EE');
  const line = fillColor ? strokeColor : filled ? strokeColor : '#B98A99';
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 27.2S3.5 20.1 3.5 11.2C3.5 6.9 6.7 4 10.5 4c2.5 0 4.3 1.3 5.5 3 1.2-1.7 3-3 5.5-3 3.8 0 7 2.9 7 7.2C28.5 20.1 16 27.2 16 27.2Z"
        fill={fill}
        stroke={line}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="12.3" cy="12.4" r="1.25" fill={line} />
      <circle cx="19.7" cy="12.4" r="1.25" fill={line} />
      <path d="M14 15.4c1.1 1 2.9 1 4 0" stroke={line} strokeWidth="1.7" strokeLinecap="round" />
      <ellipse cx="9.8" cy="15.2" rx="1.8" ry="1" fill="#FF8AA5" opacity=".65" />
      <ellipse cx="22.2" cy="15.2" rx="1.8" ry="1" fill="#FF8AA5" opacity=".65" />
    </svg>
  );
}

export function CloudFace({
  size = 26,
  className,
  filled = false,
  fillColor,
  strokeColor,
}: IconProps & { filled?: boolean; fillColor?: string; strokeColor?: string }) {
  const fill = fillColor ?? (filled ? '#B5BDF2' : '#F6F6FF');
  const line = strokeColor ?? (filled ? '#3E3447' : '#AEB5D9');
  return (
    <svg width={size} height={size} viewBox="0 0 36 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M9.2 24.5h18.1c3.7 0 6.2-2.4 6.2-5.8 0-3.1-2.2-5.3-5.1-5.5-.7-4-3.8-6.8-7.9-6.8-3.8 0-6.8 2.3-7.8 5.6-3.4.1-6 2.6-6 6 0 3.7 2.9 6.5 6.5 6.5Z"
        fill={fill}
        stroke={line}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M13.5 15.4c.7.6 1.5.6 2.2 0M21.2 15.4c.7.6 1.5.6 2.2 0" stroke={line} strokeWidth="1.7" strokeLinecap="round" />
      <path d="M17.2 18.4c.5.5 1.4.5 1.9 0" stroke={line} strokeWidth="1.5" strokeLinecap="round" />
      <ellipse cx="12" cy="17.8" rx="1.7" ry=".9" fill="#9CA6E6" opacity=".65" />
      <ellipse cx="25" cy="17.8" rx="1.7" ry=".9" fill="#9CA6E6" opacity=".65" />
    </svg>
  );
}

export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <rect x="3" y="4" width="38" height="38" rx="13" fill="#FF7A98" />
      <path d="M22 30.5s-10-5.7-10-12.3c0-3.2 2.3-5.5 5.2-5.5 2 0 3.6 1 4.8 2.6 1.2-1.6 2.8-2.6 4.8-2.6 2.9 0 5.2 2.3 5.2 5.5 0 6.6-10 12.3-10 12.3Z" fill="#FFF9F4" />
      <circle cx="11" cy="12" r="2.2" fill="#FFC4D2" />
      <circle cx="34" cy="31" r="2.5" fill="#FFC4D2" />
    </svg>
  );
}

export function ParticleGlyph({ kind }: { kind: 'heart' | 'cloud' }): ReactNode {
  return kind === 'heart' ? (
    <svg viewBox="0 0 20 20" width="100%" height="100%" aria-hidden="true">
      <path d="M10 17S2.5 12.8 2.5 7.6C2.5 5 4.4 3.2 6.7 3.2c1.5 0 2.6.8 3.3 1.8.7-1 1.8-1.8 3.3-1.8 2.3 0 4.2 1.8 4.2 4.4C17.5 12.8 10 17 10 17Z" fill="currentColor" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 18" width="100%" height="100%" aria-hidden="true">
      <path d="M6 15h12.5a4 4 0 0 0 .2-8A5.8 5.8 0 0 0 7.6 6.4 4.4 4.4 0 0 0 6 15Z" fill="currentColor" />
    </svg>
  );
}
