import React from 'react';
import { ItemId } from '../data/items';

export function BackpackIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      {/* Top carry loop */}
      <path
        d="M14 9 C14 5, 22 5, 22 9"
        fill="none"
        stroke="#2B1B17"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Main canvas pack body */}
      <rect
        x="7"
        y="9"
        width="22"
        height="22"
        rx="6"
        fill="#C88B54"
        stroke="#2B1B17"
        strokeWidth="2.4"
      />
      {/* Top flap */}
      <path
        d="M7 15 C7 10, 11 9, 18 9 C25 9, 29 10, 29 15 L27 19 L9 19 Z"
        fill="#A46134"
        stroke="#2B1B17"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Brass buckle & strap */}
      <rect
        x="15.5"
        y="16.5"
        width="5"
        height="5"
        rx="1.2"
        fill="#E8B931"
        stroke="#2B1B17"
        strokeWidth="1.8"
      />
      {/* Lower front pocket */}
      <rect
        x="10.5"
        y="22.5"
        width="15"
        height="6"
        rx="2"
        fill="#DFAD76"
        stroke="#2B1B17"
        strokeWidth="1.8"
      />
    </svg>
  );
}

export function ItemIcon({
  itemId,
  className = 'h-9 w-9',
}: {
  itemId: ItemId;
  className?: string;
}) {
  switch (itemId) {
    case 'arabica_cherries':
    case 'bourbon_cherries':
    case 'geisha_cherries': {
      const golden = itemId === 'bourbon_cherries';
      const pearl = itemId === 'geisha_cherries';
      const fill = pearl ? '#F2C9D0' : golden ? '#E8B931' : '#D63C2B';
      const hi = pearl ? '#FFF7F9' : golden ? '#FFF0A8' : '#F48A78';
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Stems */}
          <path
            d="M18 8 C14 12, 12 16, 12 20 M18 8 C22 12, 24 16, 24 20"
            fill="none"
            stroke="#2B1B17"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Leaf */}
          <path
            d="M18 8 C23 5, 29 7, 27 12 C23 13, 19 11, 18 8 Z"
            fill={pearl ? '#4E9470' : '#5D8C49'}
            stroke="#2B1B17"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Cherries */}
          <circle cx="12" cy="23" r="6.5" fill={fill} stroke="#2B1B17" strokeWidth="2.2" />
          <circle cx="23.5" cy="23.5" r="6.5" fill={fill} stroke="#2B1B17" strokeWidth="2.2" />
          <circle cx="10" cy="20.5" r="1.9" fill={hi} />
          <circle cx="21.5" cy="21" r="1.9" fill={hi} />
          {(golden || pearl) && (
            <path
              d="M9 11 L10.3 13 L12.3 13.5 L10.3 14.5 L9 16.5 L7.7 14.5 L5.7 13.5 L7.7 13 Z"
              fill={pearl ? '#FFF4F7' : '#E8B931'}
              stroke="#2B1B17"
              strokeWidth="1"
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
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Burlap sack */}
          <path
            d="M13 8 L23 8 L21 12 C26 14, 29 19, 28 26 C28 30, 24 31, 18 31 C12 31, 8 30, 8 26 C7 19, 10 14, 15 12 Z"
            fill={pearl ? '#EFE1D6' : golden ? '#E8CF83' : '#D9B86A'}
            stroke="#2B1B17"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Neck tie */}
          <line
            x1="13"
            y1="12.5"
            x2="23"
            y2="12.5"
            stroke={pearl ? '#A85F6E' : '#8E4E2E'}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {/* Raw green bean emblem */}
          <ellipse
            cx="18"
            cy="22"
            rx="5.2"
            ry="6.5"
            transform="rotate(-18 18 22)"
            fill={pearl ? '#B7C7A8' : golden ? '#C8B86A' : '#9EB178'}
            stroke="#2B1B17"
            strokeWidth="1.8"
          />
          <path d="M16.5 17.5 C18.5 20.5, 17.5 23.5, 19.5 26.5" fill="none" stroke="#2B1B17" strokeWidth="1.5" strokeLinecap="round" />
          {golden && <circle cx="26" cy="12" r="3.4" fill="#E8B931" stroke="#2B1B17" strokeWidth="1.4" />}
          {pearl && <circle cx="26" cy="12" r="3.4" fill="#F2C9D0" stroke="#2B1B17" strokeWidth="1.4" />}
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
      const beanColor = itemId.endsWith('light')
        ? '#9B6535'
        : itemId.endsWith('medium')
          ? '#6E3C23'
          : '#2B1B17';
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Coffee roast pouch */}
          <path
            d="M11 7 L25 7 L27 11 L27 29 C27 30.5, 25.5 31.5, 24 31.5 L12 31.5 C10.5 31.5, 9 30.5, 9 29 L9 11 Z"
            fill={bagColor}
            stroke="#2B1B17"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <line x1="9.5" y1="11.5" x2="26.5" y2="11.5" stroke="#2B1B17" strokeWidth="1.8" />
          {/* Kraft label */}
          <rect
            x="12"
            y="14.5"
            width="12"
            height="12.5"
            rx="2.5"
            fill={isGeisha ? '#FFF3F6' : '#FBF1DE'}
            stroke="#2B1B17"
            strokeWidth="1.6"
          />
          {/* Bean inside label */}
          <ellipse
            cx="18"
            cy="20.8"
            rx="3.4"
            ry="4.5"
            transform="rotate(-18 18 20.8)"
            fill={beanColor}
            stroke="#2B1B17"
            strokeWidth="1.3"
          />
          {isBourbon && (
            <circle cx="26.5" cy="9.5" r="4" fill="#E8B931" stroke="#2B1B17" strokeWidth="1.5" />
          )}
          {isGeisha && (
            <circle cx="26.5" cy="9.5" r="4" fill="#F2C9D0" stroke="#2B1B17" strokeWidth="1.5" />
          )}
        </svg>
      );
    }

    case 'wood':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Stacked timber logs */}
          <rect x="6" y="19" width="22" height="9" rx="4.5" fill="#9E6239" stroke="#2B1B17" strokeWidth="2.2" />
          <ellipse cx="26.5" cy="23.5" rx="3.2" ry="4.4" fill="#DFBE8E" stroke="#2B1B17" strokeWidth="1.8" />
          <rect x="9" y="10" width="21" height="9" rx="4.5" fill="#B57446" stroke="#2B1B17" strokeWidth="2.2" />
          <ellipse cx="28.5" cy="14.5" rx="3.2" ry="4.4" fill="#E7C99C" stroke="#2B1B17" strokeWidth="1.8" />
          <circle cx="28.5" cy="14.5" r="1.1" fill="#7D4C2D" />
          <circle cx="26.5" cy="23.5" r="1.1" fill="#7D4C2D" />
        </svg>
      );

    case 'stone':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M7 25 L10 15 L18 12 L27 16 L29 25 L23 29 L11 29 Z"
            fill="#A6A49B"
            stroke="#2B1B17"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M10 15 L18 12 L22 18 L15 21 Z"
            fill="#C9C7BE"
          />
          <path
            d="M19 22 L27 19 L29 25 L23 29 Z"
            fill="#838179"
          />
        </svg>
      );

    case 'fiber':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <path
            d="M11 29 C12 20, 14 14, 10 8 M18 30 L18 7 M25 29 C24 20, 22 14, 26 8 M14 29 L22 9 M22 29 L14 9"
            fill="none"
            stroke="#7B9B4A"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M11 29 C12 20, 14 14, 10 8 M18 30 L18 7 M25 29 C24 20, 22 14, 26 8"
            fill="none"
            stroke="#2B1B17"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          {/* Twine tie */}
          <rect x="12" y="18" width="12" height="4.2" rx="2" fill="#C97942" stroke="#2B1B17" strokeWidth="1.8" />
        </svg>
      );

    case 'arabica_seeds':
    case 'bourbon_seeds':
    case 'geisha_seeds': {
      const golden = itemId === 'bourbon_seeds';
      const pearl = itemId === 'geisha_seeds';
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect
            x="8"
            y="6"
            width="20"
            height="24"
            rx="3.5"
            fill={pearl ? '#F6DCE1' : golden ? '#F7D774' : '#E7CBA0'}
            stroke="#2B1B17"
            strokeWidth="2.2"
          />
          <line x1="8" y1="11" x2="28" y2="11" stroke="#2B1B17" strokeWidth="1.8" />
          <ellipse
            cx="18"
            cy="20.5"
            rx="5"
            ry="6.5"
            transform="rotate(-15 18 20.5)"
            fill={pearl ? '#D68FA0' : golden ? '#D99B16' : '#8C4E32'}
            stroke="#2B1B17"
            strokeWidth="1.8"
          />
          <path d="M16.5 16.5 C18.5 19.5, 17.5 22, 19.2 24.5" fill="none" stroke="#FBF1DE" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    }

    case 'storage_chest':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="5" y="10" width="26" height="20" rx="3.5" fill="#B57544" stroke="#2B1B17" strokeWidth="2.2" />
          <rect x="5" y="10" width="26" height="8" rx="3" fill="#CE8E59" stroke="#2B1B17" strokeWidth="2" />
          {/* Iron corner bands */}
          <rect x="8.5" y="10" width="3" height="20" fill="#5D5148" stroke="#2B1B17" strokeWidth="1.4" />
          <rect x="24.5" y="10" width="3" height="20" fill="#5D5148" stroke="#2B1B17" strokeWidth="1.4" />
          {/* Brass clasp */}
          <rect x="15" y="15.5" width="6" height="6.5" rx="1.2" fill="#E8B931" stroke="#2B1B17" strokeWidth="1.6" />
        </svg>
      );

    case 'extra_drying_rack':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          {/* Legs */}
          <line x1="8" y1="22" x2="8" y2="30" stroke="#7A4C2C" strokeWidth="3" strokeLinecap="round" />
          <line x1="28" y1="22" x2="28" y2="30" stroke="#7A4C2C" strokeWidth="3" strokeLinecap="round" />
          <line x1="8" y1="22" x2="8" y2="30" stroke="#2B1B17" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="28" y1="22" x2="28" y2="30" stroke="#2B1B17" strokeWidth="1.4" strokeLinecap="round" />
          {/* Frame */}
          <rect x="4.5" y="11" width="27" height="12.5" rx="2.5" fill="#B67E4C" stroke="#2B1B17" strokeWidth="2.2" />
          {/* Mesh */}
          <rect x="7.5" y="13.5" width="21" height="7.5" rx="1.2" fill="#DFD1B5" stroke="#2B1B17" strokeWidth="1.4" />
          <path d="M12 13.5 V21 M17 13.5 V21 M22 13.5 V21 M7.5 17.2 H28.5" stroke="#8C7B65" strokeWidth="1" />
        </svg>
      );

    case 'stone_path':
      return (
        <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
          <rect x="5" y="7" width="13" height="10" rx="3.5" fill="#B7B3A7" stroke="#2B1B17" strokeWidth="2" />
          <rect x="20" y="8" width="11" height="9" rx="3" fill="#9E9B90" stroke="#2B1B17" strokeWidth="2" />
          <rect x="6" y="19" width="10" height="10" rx="3" fill="#9E9B90" stroke="#2B1B17" strokeWidth="2" />
          <rect x="18" y="19" width="13" height="10" rx="3.5" fill="#C4C0B5" stroke="#2B1B17" strokeWidth="2" />
        </svg>
      );
  }
}
