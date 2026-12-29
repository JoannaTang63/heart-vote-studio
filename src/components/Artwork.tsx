import type { ProjectIconKey } from '../../shared/types';

const ink = '#3E3447';

export function ProjectArtwork({ iconKey }: { iconKey: ProjectIconKey }) {
  switch (iconKey) {
    case 'cloud-bed':
      return (
        <svg viewBox="0 0 120 110" className="project-svg" aria-hidden="true">
          <circle cx="93" cy="22" r="10" fill="#FFE18A" />
          <path d="M88 19c4 0 7 3 7 7" stroke={ink} strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <ellipse cx="60" cy="85" rx="39" ry="11" fill="#A8D9F0" opacity=".38" />
          <rect x="27" y="66" width="66" height="22" rx="10" fill="#FFD7A8" stroke={ink} strokeWidth="2.8" />
          <path d="M32 72c10 5 21 5 30 0 9 5 20 5 29 0" stroke="#E8A96E" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M27 64h67c9 0 14-6 14-14s-5.5-13-12.5-13c-1.5-11-10-18-21-18-10 0-18 6-20.5 14-8.5-3-17 3-17 12-6 2-10 8-10 19Z" fill="#FFFFFF" stroke={ink} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M49 44c2.5 2.5 5.5 2.5 8 0M65 44c2.5 2.5 5.5 2.5 8 0" stroke={ink} strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <path d="M59 50c1.6 1.4 3.4 1.4 5 0" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <ellipse cx="45" cy="50" rx="4" ry="2.2" fill="#FFB7C8" />
          <ellipse cx="77" cy="50" rx="4" ry="2.2" fill="#FFB7C8" />
          <path d="M92 30h7l-7 7h7" stroke="#7B8DA6" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'film':
      return (
        <svg viewBox="0 0 120 110" className="project-svg" aria-hidden="true">
          <path d="M18 88c14-5 24-5 36 0s24 5 44-1" stroke="#F3A6B8" strokeWidth="5" strokeLinecap="round" opacity=".45" />
          <rect x="23" y="36" width="74" height="57" rx="12" fill="#FFFDF9" stroke={ink} strokeWidth="2.8" />
          <path d="M21 27c0-4 3-7 7-7l64 5c4 0 7 4 6 8l-1 9-76-6Z" fill="#FF91AA" stroke={ink} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M35 21l-5 14M53 23l-5 14M71 24l-5 14M89 26l-5 13" stroke="#FFF7F9" strokeWidth="5" />
          <circle cx="48" cy="62" r="3" fill={ink} />
          <circle cx="72" cy="62" r="3" fill={ink} />
          <path d="M54 71c3 3.5 9 3.5 12 0" stroke={ink} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <ellipse cx="39" cy="69" rx="5" ry="2.6" fill="#FFC2D0" />
          <ellipse cx="81" cy="69" rx="5" ry="2.6" fill="#FFC2D0" />
          <path d="M17 45l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill="#FFD76E" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M99 62l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#FFD76E" />
        </svg>
      );
    case 'paw':
      return (
        <svg viewBox="0 0 120 110" className="project-svg" aria-hidden="true">
          <path d="M34 91c-5-20 2-43 12-48 7-3 10 7 16 7s9-10 16-7c11 5 18 28 12 48-3 11-14 10-28 7-14 3-25 4-28-7Z" fill="#F6B37E" stroke={ink} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M43 44 38 27c7-3 14 0 19 7M77 44l5-17c-7-3-14 0-19 7" fill="#E6935C" stroke={ink} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="50" cy="58" r="3" fill={ink} />
          <circle cx="70" cy="58" r="3" fill={ink} />
          <ellipse cx="60" cy="65" rx="4.5" ry="3.4" fill={ink} />
          <path d="M60 68c-2 4-6 4-8 1M60 68c2 4 6 4 8 1" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <ellipse cx="41" cy="66" rx="5" ry="2.7" fill="#FF9BA8" opacity=".7" />
          <ellipse cx="79" cy="66" rx="5" ry="2.7" fill="#FF9BA8" opacity=".7" />
          <ellipse cx="22" cy="28" rx="4" ry="5.5" transform="rotate(-20 22 28)" fill="#F2A9B6" />
          <ellipse cx="33" cy="21" rx="4" ry="5.5" fill="#F2A9B6" />
          <path d="M29 39c-4-4-4-9 0-11 4-2 8 2 8 7-2-5-5-5-8 4Z" fill="#F2A9B6" />
          <path d="M98 24c4-5 11-3 10 3-1 5-7 8-10 10-3-2-9-5-10-10-1-6 6-8 10-3Z" fill="#FF7E9B" stroke={ink} strokeWidth="2" />
        </svg>
      );
    case 'lunchbox':
      return (
        <svg viewBox="0 0 120 110" className="project-svg" aria-hidden="true">
          <path d="M45 30c0-11 30-11 30 0" stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round" />
          <rect x="19" y="31" width="82" height="60" rx="15" fill="#FFE08A" stroke={ink} strokeWidth="2.8" />
          <path d="M21 49h78" stroke={ink} strokeWidth="2.8" />
          <rect x="28" y="56" width="30" height="25" rx="8" fill="#FFF7E6" />
          <rect x="63" y="56" width="28" height="25" rx="8" fill="#FFF7E6" />
          <circle cx="38" cy="66" r="5" fill="#FF8BA3" />
          <circle cx="48" cy="70" r="4" fill="#95CBA8" />
          <path d="M70 72c3-10 9-10 14 0" stroke="#79B88D" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M60 42s-6-3.5-6-7.2c0-2 1.5-3.3 3.2-3.3 1.2 0 2.2.6 2.8 1.5.6-.9 1.6-1.5 2.8-1.5 1.7 0 3.2 1.3 3.2 3.3 0 3.7-6 7.2-6 7.2Z" fill="#FF6F90" />
          <circle cx="38" cy="40" r="2.5" fill={ink} />
          <circle cx="82" cy="40" r="2.5" fill={ink} />
          <path d="M56 40c2.5 2 5.5 2 8 0" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'palette':
      return (
        <svg viewBox="0 0 120 110" className="project-svg" aria-hidden="true">
          <path d="M83 14c3-4 8-2 7 3L62 73l-9-4 27-54Z" fill="#8FD0B2" stroke={ink} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M58 67c-2 8 2 15 10 14 7-1 8-9 2-14" fill="#FF8DA6" stroke={ink} strokeWidth="2.4" />
          <path d="M28 79c-9-22 7-48 32-50 23-2 40 13 38 30-1 10-11 12-19 11-8-1-11 5-9 11 2 8-5 16-16 15-11-1-22-8-26-17Z" fill="#FFD7A6" stroke={ink} strokeWidth="2.8" strokeLinejoin="round" />
          <circle cx="47" cy="43" r="5.5" fill="#FF7A98" />
          <circle cx="64" cy="40" r="5.5" fill="#83C7EC" />
          <circle cx="80" cy="49" r="5.5" fill="#91CDA6" />
          <circle cx="42" cy="59" r="5.5" fill="#B9A4E8" />
          <circle cx="58" cy="68" r="3" fill={ink} />
          <circle cx="72" cy="65" r="3" fill={ink} />
          <path d="M61 75c3 2 6 2 8-1" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'leaf':
      return (
        <svg viewBox="0 0 120 110" className="project-svg" aria-hidden="true">
          <path d="M60 65V31" stroke="#4F9D77" strokeWidth="4" strokeLinecap="round" />
          <path d="M59 42C39 43 30 31 32 18c15-1 28 7 27 24Z" fill="#89CFA5" stroke={ink} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M61 34c1-16 14-23 29-20 0 13-10 24-29 20Z" fill="#B4DF9C" stroke={ink} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M35 60h50l-6 33H41Z" fill="#F5B583" stroke={ink} strokeWidth="2.8" strokeLinejoin="round" />
          <rect x="31" y="55" width="58" height="12" rx="6" fill="#FFD1A6" stroke={ink} strokeWidth="2.6" />
          <circle cx="52" cy="78" r="2.8" fill={ink} />
          <circle cx="68" cy="78" r="2.8" fill={ink} />
          <path d="M56 84c2.5 2.5 5.5 2.5 8 0" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <ellipse cx="45" cy="84" rx="4" ry="2" fill="#FF9DAA" opacity=".65" />
          <ellipse cx="75" cy="84" rx="4" ry="2" fill="#FF9DAA" opacity=".65" />
          <circle cx="20" cy="68" r="3" fill="#9BD4B2" />
          <circle cx="101" cy="56" r="4" fill="#F7CA6B" />
        </svg>
      );
    case 'bear':
      return (
        <svg viewBox="0 0 120 110" className="project-svg" aria-hidden="true">
          <circle cx="34" cy="31" r="15" fill="#C99BEA" stroke={ink} strokeWidth="2.8" />
          <circle cx="86" cy="31" r="15" fill="#C99BEA" stroke={ink} strokeWidth="2.8" />
          <circle cx="34" cy="31" r="7" fill="#F2D8FF" />
          <circle cx="86" cy="31" r="7" fill="#F2D8FF" />
          <circle cx="60" cy="59" r="35" fill="#D9B7F6" stroke={ink} strokeWidth="2.8" />
          <ellipse cx="60" cy="66" rx="15" ry="12" fill="#FFF0DF" />
          <circle cx="47" cy="53" r="3.2" fill={ink} />
          <circle cx="73" cy="53" r="3.2" fill={ink} />
          <ellipse cx="60" cy="62" rx="5" ry="3.8" fill={ink} />
          <path d="M60 65v4m0 0c-2.5 3-6 2-7 0m7 0c2.5 3 6 2 7 0" stroke={ink} strokeWidth="2.1" fill="none" strokeLinecap="round" />
          <ellipse cx="38" cy="63" rx="5" ry="2.8" fill="#FF8DA8" opacity=".65" />
          <ellipse cx="82" cy="63" rx="5" ry="2.8" fill="#FF8DA8" opacity=".65" />
          <path d="M94 84c2-3 6-3 8 0 2-3 6-3 8 0 1 4-5 8-8 10-3-2-9-6-8-10Z" fill="#FF8DA8" />
        </svg>
      );
    case 'map':
      return (
        <svg viewBox="0 0 120 110" className="project-svg" aria-hidden="true">
          <path d="M22 34 46 26l28 8 24-8v58l-24 8-28-8-24 8Z" fill="#FFF5D7" stroke={ink} strokeWidth="2.8" strokeLinejoin="round" />
          <path d="M46 26v58M74 34v58" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M32 76c7-14 20-2 27-14s15-4 24-12" stroke="#F090A6" strokeWidth="3" strokeDasharray="5 5" fill="none" strokeLinecap="round" />
          <circle cx="84" cy="50" r="6" fill="#FF7997" stroke={ink} strokeWidth="2" />
          <path d="M79 47h10M84 42v10" stroke="#FFF7F8" strokeWidth="1.6" />
          <path d="M30 22V9l18 5-18 7" fill="#8ED5B2" stroke={ink} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx="30" cy="27" r="2.4" fill={ink} />
          <circle cx="91" cy="86" r="4" fill="#FFD569" />
          <circle cx="17" cy="22" r="3" fill="#FF9BB2" />
        </svg>
      );
    case 'headphones':
      return (
        <svg viewBox="0 0 120 110" className="project-svg" aria-hidden="true">
          <path d="M92 17c-8 0-13 7-11 14 2 8 11 11 17 6-8 1-12-7-6-20Z" fill="#FFD86E" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M28 61V49c0-18 14-30 32-30s32 12 32 30v12" stroke="#8B93CF" strokeWidth="10" fill="none" strokeLinecap="round" />
          <path d="M28 61V49c0-18 14-30 32-30s32 12 32 30v12" stroke="#DDE0FA" strokeWidth="5" fill="none" strokeLinecap="round" />
          <circle cx="60" cy="62" r="23" fill="#FFF8F0" stroke={ink} strokeWidth="2.6" />
          <rect x="21" y="53" width="14" height="29" rx="7" fill="#B6BCEB" stroke={ink} strokeWidth="2.6" />
          <rect x="85" y="53" width="14" height="29" rx="7" fill="#B6BCEB" stroke={ink} strokeWidth="2.6" />
          <path d="M50 59c2 2 4 2 6 0M65 59c2 2 4 2 6 0" stroke={ink} strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M57 67c2 2 4 2 6 0" stroke={ink} strokeWidth="2.1" fill="none" strokeLinecap="round" />
          <ellipse cx="46" cy="65" rx="4" ry="2" fill="#FFACBE" />
          <ellipse cx="74" cy="65" rx="4" ry="2" fill="#FFACBE" />
          <path d="M18 91c20 5 64 5 84 0" stroke="#BFC5EE" strokeWidth="4" strokeLinecap="round" opacity=".5" />
        </svg>
      );
    case 'star-jar':
      return (
        <svg viewBox="0 0 120 110" className="project-svg" aria-hidden="true">
          <rect x="35" y="17" width="50" height="12" rx="5" fill="#FF98AF" stroke={ink} strokeWidth="2.6" />
          <path d="M38 30h44c7 0 12 5 12 12v42c0 7-5 12-12 12H38c-7 0-12-5-12-12V42c0-7 5-12 12-12Z" fill="#FFFDF8" fillOpacity=".85" stroke={ink} strokeWidth="2.8" />
          <path d="M36 52h48M33 82h54" stroke="#F2D9DF" strokeWidth="2" strokeDasharray="4 5" />
          <path d="m60 44 4.5 9.2 10.2 1.5-7.4 7.1 1.8 10.1L60 67.1l-9.1 4.8 1.8-10.1-7.4-7.1 10.2-1.5Z" fill="#FFD565" stroke={ink} strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="56" cy="57" r="1.8" fill={ink} />
          <circle cx="64" cy="57" r="1.8" fill={ink} />
          <path d="M58 61c1.4 1.2 2.8 1.2 4.2 0" stroke={ink} strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <path d="m44 78 1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6Z" fill="#FFA3B8" />
          <path d="m76 75 1.6 3.2 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5Z" fill="#91CEB0" />
          <path d="M34 42c-3 8-3 16-2 23" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
  }
}

export function BallotMascot() {
  return (
    <svg viewBox="0 0 360 300" className="ballot-mascot" role="img" aria-label="抱着小心心的卡通投票箱">
      <ellipse cx="180" cy="270" rx="118" ry="16" fill="#E8CFC3" opacity=".42" />
      <path d="M70 178c-28 4-37 22-27 36 7 9 21 5 32-6M290 178c28 4 37 22 27 36-7 9-21 5-32-6" stroke={ink} strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M87 95h186l22 48H65Z" fill="#FFD9E3" stroke={ink} strokeWidth="5" strokeLinejoin="round" />
      <path d="M75 143h210v98c0 14-11 25-25 25H100c-14 0-25-11-25-25Z" fill="#FFFDF9" stroke={ink} strokeWidth="5" />
      <rect x="126" y="114" width="108" height="12" rx="6" fill={ink} />
      <path d="M148 80c-9-22 11-42 31-28 19-15 42 5 32 28-7 18-30 30-31 30s-25-12-32-30Z" fill="#FF7897" stroke={ink} strokeWidth="4.5" strokeLinejoin="round" />
      <circle cx="142" cy="182" r="6" fill={ink} />
      <circle cx="218" cy="182" r="6" fill={ink} />
      <path d="M166 195c8 8 20 8 28 0" stroke={ink} strokeWidth="5" fill="none" strokeLinecap="round" />
      <ellipse cx="122" cy="196" rx="12" ry="6" fill="#FFC0D0" />
      <ellipse cx="238" cy="196" rx="12" ry="6" fill="#FFC0D0" />
      <path d="M64 194c-20-18-39-6-34 11 4 14 21 21 36 21" fill="#C9CEF5" stroke={ink} strokeWidth="4" strokeLinejoin="round" />
      <path d="M296 194c20-18 39-6 34 11-4 14-21 21-36 21" fill="#FFC9A8" stroke={ink} strokeWidth="4" strokeLinejoin="round" />
      <path d="m49 40 5 11 12 2-9 8 2 12-10-6-11 6 3-12-9-8 12-2Z" fill="#FFD66B" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="m305 47 4 8 9 1-6.5 6 1.5 9-8-4.5-8 4.5 1.5-9-6.5-6 9-1Z" fill="#A8DDBF" stroke={ink} strokeWidth="3" strokeLinejoin="round" />
      <circle cx="302" cy="22" r="6" fill="#FF9BB3" />
      <circle cx="42" cy="111" r="5" fill="#9BC8EE" />
    </svg>
  );
}
