import React from 'react';
import { ItemId } from '../data/items';
import { ToolIcon } from './ToolIcons';

const INK = '#2B1B17';

/** Stitched botanical field journal satchel icon with brass buckle. */
export function BackpackIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <path d="M13.5 9.5C13.5 5.2 22.5 5.2 22.5 9.5" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      <rect x="6.5" y="9" width="23" height="22" rx="5.5" fill="#BA7B45" stroke={INK} strokeWidth="2.3" />
      <path d="M9 11.5V28" stroke="#DEAC75" strokeWidth="1.4" strokeLinecap="round" opacity="0.65" />
      <path
        d="M6.5 15.2C6.5 10.2 10.6 9 18 9C25.4 9 29.5 10.2 29.5 15.2L27.2 19.4H8.8L6.5 15.2Z"
        fill="#8E522B"
        stroke={INK}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Stitched leather trim */}
      <path d="M10.5 17H25.5" stroke="#DFB480" strokeWidth="1.0" strokeDasharray="2 2" />
      {/* Brass clasp */}
      <rect x="15.2" y="16.4" width="5.6" height="5.4" rx="1.4" fill="#E8B931" stroke={INK} strokeWidth="1.8" />
      <circle cx="18" cy="19.1" r="1.0" fill={INK} />
      {/* Front botanical pocket */}
      <rect x="10.2" y="23" width="15.6" height="5.6" rx="2" fill="#D9A36B" stroke={INK} strokeWidth="1.6" />
    </svg>
  );
}

export function ItemIcon({
  itemId,
  className = 'h-9 w-9',
  copperCan = false,
  active = false,
}: {
  itemId: ItemId;
  className?: string;
  copperCan?: boolean;
  active?: boolean;
}) {
  switch (itemId) {
    // Unified first-class core farm tools
    case 'tool_pickaxe':
      return <ToolIcon id="pickaxe" className={className} active={active} />;
    case 'tool_hoe':
      return <ToolIcon id="hoe" className={className} active={active} />;
    case 'tool_watering_can':
      return <ToolIcon id="watering_can" className={className} active={active} copper={copperCan} />;
    case 'tool_basket':
      return <ToolIcon id="harvest_basket" className={className} active={active} />;
    case 'tool_shears':
      return <ToolIcon id="shears" className={className} active={active} />;

    case 'arabica_cherries':
    case 'bourbon_cherries':
    case 'geisha_cherries': {
      const golden = itemId === 'bourbon_cherries';
      const pearl = itemId === 'geisha_cherries';
      const fill = pearl ? '#F2C9D0' : golden ? '#E8B931' : '#D63C2B';
      const shade = pearl ? '#C98F9D' : golden ? '#BD8917' : '#9B2418';
      const hi = pearl ? '#FFF8FA' : golden ? '#FFF4BD' : '#F99D8C';
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M18 7.5C14.2 11.4 12.2 15.6 12 20M18 7.5C21.8 11.4 23.8 15.6 24 20"
            stroke="#5C3D25"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <path
            d="M18 7.8C23.4 4.6 29.4 6.8 27.4 12.2C23.2 13.4 19.2 11.2 18 7.8Z"
            fill={pearl ? '#4E9470' : '#528748'}
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M19.8 8.8L25.4 10.6" stroke="#85BD78" strokeWidth="1.0" strokeLinecap="round" />
          {/* Left cherry */}
          <circle cx="12" cy="23.2" r="6.6" fill={fill} stroke={INK} strokeWidth="2.1" />
          <path d="M15.4 26.8A5 5 0 0 1 9 27" stroke={shade} strokeWidth="2.0" strokeLinecap="round" />
          <circle cx="9.8" cy="20.6" r="1.9" fill={hi} />
          {/* Right cherry */}
          <circle cx="23.6" cy="23.6" r="6.6" fill={fill} stroke={INK} strokeWidth="2.1" />
          <path d="M27 27.2A5 5 0 0 1 20.6 27.4" stroke={shade} strokeWidth="2.0" strokeLinecap="round" />
          <circle cx="21.4" cy="21" r="1.9" fill={hi} />
          {(golden || pearl) && (
            <path
              d="M8.8 10.5L10.1 12.6L12.2 13.1L10.1 14.1L8.8 16.2L7.5 14.1L5.4 13.1L7.5 12.6Z"
              fill={pearl ? '#FFF4F7' : '#F4CE5C'}
              stroke={INK}
              strokeWidth="1.0"
            />
          )}
        </svg>
      );
    }

    case 'green_beans':
    case 'bourbon_green_beans':
    case 'geisha_green_beans': {
      const golden = itemId === 'bourbon_green_beans';
      const pearl = itemId === 'geisha_green_beans';
      const sackFill = pearl ? '#EFE2D8' : golden ? '#E9CF84' : '#D9B972';
      const sackShade = pearl ? '#D4BEB0' : golden ? '#C9A54F' : '#B7914B';
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M12.5 7.5L23.5 7.5L21.2 12C26.2 14.2 29 19.2 28.2 26.2C27.8 29.8 24 31.2 18 31.2C12 31.2 8.2 29.8 7.8 26.2C7 19.2 9.8 14.2 14.8 12Z"
            fill={sackFill}
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M23.5 15C26 18 26.6 22.8 25.4 27.6C24.2 29 21.8 29.6 19.4 29.6" stroke={sackShade} strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
          <line x1="12.8" y1="12.2" x2="23.2" y2="12.2" stroke={pearl ? '#A85F6E' : '#8E4E2E'} strokeWidth="2.6" strokeLinecap="round" />
          {/* Raw green bean emblem */}
          <ellipse
            cx="18"
            cy="22"
            rx="5.2"
            ry="6.6"
            transform="rotate(-18 18 22)"
            fill={pearl ? '#B9CBA8' : golden ? '#C7B86A' : '#96AE72'}
            stroke={INK}
            strokeWidth="1.8"
          />
          <path d="M16.5 17.5C18.5 20.5 17.5 23.5 19.5 26.5" stroke="#53663B" strokeWidth="1.5" strokeLinecap="round" />
          {golden && <circle cx="26.2" cy="11.8" r="3.4" fill="#E8B931" stroke={INK} strokeWidth="1.4" />}
          {pearl && <circle cx="26.2" cy="11.8" r="3.4" fill="#F2C9D0" stroke={INK} strokeWidth="1.4" />}
        </svg>
      );
    }

    case 'roast_light':
    case 'roast_medium':
    case 'roast_dark':
    case 'bourbon_roast_light':
    case 'bourbon_roast_medium':
    case 'bourbon_roast_dark':
    case 'geisha_roast_light':
    case 'geisha_roast_medium':
    case 'geisha_roast_dark': {
      const isBourbon = itemId.startsWith('bourbon_');
      const isGeisha = itemId.startsWith('geisha_');
      const bagColor = itemId.endsWith('light')
        ? '#E5BC74'
        : itemId.endsWith('medium')
          ? '#C96838'
          : '#5B3526';
      const bagHi = itemId.endsWith('light')
        ? '#F6DC9E'
        : itemId.endsWith('medium')
          ? '#E38A58'
          : '#7B4E3C';
      const beanColor = itemId.endsWith('light')
        ? '#9B6535'
        : itemId.endsWith('medium')
          ? '#6E3C23'
          : '#2B1B17';
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M11 6.8L25 6.8L27 11L27 29.2C27 30.6 25.6 31.6 24 31.6H12C10.4 31.6 9 30.6 9 29.2V11Z"
            fill={bagColor}
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M11.2 13V29" stroke={bagHi} strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
          <line x1="9.5" y1="11.2" x2="26.5" y2="11.2" stroke={INK} strokeWidth="1.8" />
          {/* Botanical kraft label */}
          <rect
            x="12"
            y="14.4"
            width="12"
            height="12.8"
            rx="2.2"
            fill={isGeisha ? '#FFF3F6' : '#FBF3E2'}
            stroke={INK}
            strokeWidth="1.6"
          />
          <ellipse
            cx="18"
            cy="20.8"
            rx="3.4"
            ry="4.6"
            transform="rotate(-18 18 20.8)"
            fill={beanColor}
            stroke={INK}
            strokeWidth="1.3"
          />
          <path d="M17.2 17.6C18.4 19.6 17.8 21.8 18.8 23.8" stroke="#FBF3E2" strokeWidth="0.9" strokeLinecap="round" opacity="0.75" />
          {isBourbon && <circle cx="26.5" cy="9.4" r="3.9" fill="#E8B931" stroke={INK} strokeWidth="1.5" />}
          {isGeisha && <circle cx="26.5" cy="9.4" r="3.9" fill="#F2C9D0" stroke={INK} strokeWidth="1.5" />}
        </svg>
      );
    }

    case 'house_blend':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M10.5 6.8L25.5 6.8L27.5 11.2L27.5 29.2C27.5 30.6 26.1 31.6 24.4 31.6H11.6C9.9 31.6 8.5 30.6 8.5 29.2V11.2Z"
            fill="#6E3E26"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M10.8 13V29" stroke="#9C603E" strokeWidth="1.6" strokeLinecap="round" opacity="0.72" />
          <line x1="9" y1="11.2" x2="27" y2="11.2" stroke="#E8B931" strokeWidth="2.1" />
          <rect
            x="11.5"
            y="14.2"
            width="13"
            height="13.2"
            rx="2.4"
            fill="#FBF3E2"
            stroke={INK}
            strokeWidth="1.6"
          />
          {/* Twin interlocking blend beans */}
          <ellipse
            cx="15.7"
            cy="21.0"
            rx="2.8"
            ry="4.0"
            transform="rotate(-22 15.7 21.0)"
            fill="#9B5A2E"
            stroke={INK}
            strokeWidth="1.2"
          />
          <ellipse
            cx="20.4"
            cy="20.6"
            rx="2.8"
            ry="4.0"
            transform="rotate(18 20.4 20.6)"
            fill="#4A291B"
            stroke={INK}
            strokeWidth="1.2"
          />
          <circle cx="26.4" cy="9.2" r="3.8" fill="#E8B931" stroke={INK} strokeWidth="1.4" />
        </svg>
      );

    case 'wood':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="19" width="22" height="9.2" rx="4.6" fill="#9E6239" stroke={INK} strokeWidth="2.1" />
          <path d="M9.5 21.4H21.5" stroke="#C58B5E" strokeWidth="1.2" strokeLinecap="round" />
          <ellipse cx="26.5" cy="23.6" rx="3.2" ry="4.4" fill="#DFBE8E" stroke={INK} strokeWidth="1.8" />
          <rect x="9" y="9.8" width="21" height="9.2" rx="4.6" fill="#B67647" stroke={INK} strokeWidth="2.1" />
          <path d="M12.5 12.2H24" stroke="#DDA574" strokeWidth="1.3" strokeLinecap="round" />
          <ellipse cx="28.5" cy="14.4" rx="3.2" ry="4.4" fill="#E9CBA0" stroke={INK} strokeWidth="1.8" />
          <circle cx="28.5" cy="14.4" r="1.2" fill="#7D4C2D" />
          <circle cx="26.5" cy="23.6" r="1.2" fill="#7D4C2D" />
        </svg>
      );

    case 'stone':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M7 25L10 14.5L18 11.5L27 15.8L29.2 25L23 29.2H11Z"
            fill="#A6A49B"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M10.4 15L18 12.2L22 18L15 20.8Z" fill="#D2CFC6" />
          <path d="M19 22L27 19L28.6 24.8L23 28.6Z" fill="#7F7C74" />
          <path d="M14.5 22L19 24.5" stroke="#615E56" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      );

    case 'fiber':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M11 29C12 20 14 14 10 8M18 30V7M25 29C24 20 22 14 26 8M14 29L22 9M22 29L14 9"
            stroke="#7B9B4A"
            strokeWidth="3.3"
            strokeLinecap="round"
          />
          <path
            d="M11 29C12 20 14 14 10 8M18 30V7M25 29C24 20 22 14 26 8"
            stroke="#425C25"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <rect x="11.8" y="18" width="12.4" height="4.4" rx="2" fill="#C97942" stroke={INK} strokeWidth="1.8" />
          <path d="M14 19.6H22" stroke="#ECC093" strokeWidth="0.9" strokeLinecap="round" />
        </svg>
      );

    case 'arabica_seeds':
    case 'bourbon_seeds':
    case 'geisha_seeds': {
      const golden = itemId === 'bourbon_seeds';
      const pearl = itemId === 'geisha_seeds';
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect
            x="8"
            y="6"
            width="20"
            height="24.5"
            rx="3.4"
            fill={pearl ? '#F6DCE1' : golden ? '#F6D97C' : '#E7CBA0'}
            stroke={INK}
            strokeWidth="2.1"
          />
          <rect
            x="10.2"
            y="12.6"
            width="15.6"
            height="15.4"
            rx="1.8"
            fill="#FBF3E2"
            stroke={pearl ? '#B97888' : golden ? '#BA8B21' : '#A98456'}
            strokeWidth="1.1"
          />
          <line x1="8" y1="10.8" x2="28" y2="10.8" stroke={INK} strokeWidth="1.8" />
          <ellipse
            cx="18"
            cy="20.4"
            rx="4.6"
            ry="6.0"
            transform="rotate(-16 18 20.4)"
            fill={pearl ? '#D68FA0' : golden ? '#D99B16' : '#8C4E32'}
            stroke={INK}
            strokeWidth="1.7"
          />
          <path d="M16.5 16.5C18.5 19.4 17.6 21.8 19.2 24.4" stroke="#FBF3E2" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    }

    case 'storage_chest':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect x="5" y="10" width="26" height="20" rx="3.4" fill="#B57544" stroke={INK} strokeWidth="2.1" />
          <rect x="5" y="10" width="26" height="8" rx="3" fill="#D1945E" stroke={INK} strokeWidth="2.0" />
          <path d="M8 12.2H24" stroke="#F0CC9A" strokeWidth="1.3" strokeLinecap="round" opacity="0.75" />
          <rect x="8.5" y="10" width="3" height="20" fill="#635B53" stroke={INK} strokeWidth="1.4" />
          <rect x="24.5" y="10" width="3" height="20" fill="#635B53" stroke={INK} strokeWidth="1.4" />
          <rect x="15" y="15.4" width="6" height="6.6" rx="1.2" fill="#E8B931" stroke={INK} strokeWidth="1.6" />
          <circle cx="18" cy="18.8" r="1.0" fill={INK} />
        </svg>
      );

    case 'extra_drying_rack':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <line x1="8" y1="22" x2="8" y2="30" stroke="#7A4C2C" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="28" y1="22" x2="28" y2="30" stroke="#7A4C2C" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="8" y1="22" x2="8" y2="30" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
          <line x1="28" y1="22" x2="28" y2="30" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
          <rect x="4.5" y="11" width="27" height="12.5" rx="2.5" fill="#B8804E" stroke={INK} strokeWidth="2.1" />
          <rect x="7.5" y="13.5" width="21" height="7.5" rx="1.2" fill="#DFD1B5" stroke={INK} strokeWidth="1.4" />
          <path d="M12 13.5V21M17 13.5V21M22 13.5V21M7.5 17.2H28.5" stroke="#8C7B65" strokeWidth="1.0" />
        </svg>
      );

    case 'stone_path':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect x="5" y="7" width="13" height="10" rx="3.4" fill="#B9B5A9" stroke={INK} strokeWidth="1.9" />
          <rect x="20" y="8" width="11" height="9" rx="3" fill="#9E9B90" stroke={INK} strokeWidth="1.9" />
          <rect x="6" y="19" width="10" height="10" rx="3" fill="#9E9B90" stroke={INK} strokeWidth="1.9" />
          <rect x="18" y="19" width="13" height="10" rx="3.4" fill="#C6C2B7" stroke={INK} strokeWidth="1.9" />
          <circle cx="17.5" cy="18.2" r="1.5" fill="#6F8F44" />
        </svg>
      );
  }
}
