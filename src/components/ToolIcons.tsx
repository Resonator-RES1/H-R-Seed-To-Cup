import React from 'react';
import { ToolId, WeatherType } from '../engine/worldConfig';

interface IconProps {
  className?: string;
  active?: boolean;
  golden?: boolean;
  pearl?: boolean;
}

const INK = '#2B1B17';

export function ToolIcon({
  id,
  className = 'w-8 h-8',
  active = false,
  golden = false,
  pearl = false,
}: IconProps & { id: ToolId }) {
  switch (id) {
    case 'pickaxe':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M8 29L23 14"
            stroke={INK}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d="M8 29L23 14"
            stroke="#B6804E"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M12 9C17 7 23 10 27 16L24 18C21 14 17 12 13 12L12 9Z"
            fill="#8D959E"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M20 11L25 16L28 24L23 19L18 14L20 11Z"
            fill="#6E767E"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'hoe':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M8 29L24 13" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M8 29L24 13" stroke="#B6804E" strokeWidth="2.6" strokeLinecap="round" />
          <path
            d="M20 9L28 17L24 23L19 16L20 9Z"
            fill="#8D959E"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'watering_can':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M10 16C7 16 6 12 9 10C12 8 17 10 17 14"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M22 20L30 14L31 17L23 24Z"
            fill={active ? '#FBF1DE' : '#C4512D'}
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <ellipse
            cx="30.5"
            cy="15.5"
            rx="1.8"
            ry="3.2"
            transform="rotate(-25 30.5 15.5)"
            fill={active ? '#F0DFC2' : '#9E3C1E'}
            stroke={INK}
            strokeWidth="1.8"
          />
          <rect
            x="9"
            y="14"
            width="14"
            height="13"
            rx="4"
            fill={active ? '#FBF1DE' : '#C4512D'}
            stroke={INK}
            strokeWidth="2.1"
          />
          <ellipse cx="16" cy="14.5" rx="4.5" ry="2" fill={active ? '#D9C2A0' : '#852E15'} stroke={INK} strokeWidth="1.6" />
        </svg>
      );

    case 'harvest_basket':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M10 16C10 9 26 9 26 16"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M7 16H29L26 28C25.5 29.5 24 30 22 30H14C12 30 10.5 29.5 10 28L7 16Z"
            fill="#CFA068"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M9 20H27M10 24.5H26M14 16L15 30M22 16L21 30" stroke={INK} strokeWidth="1.5" />
          <rect x="6" y="14.5" width="24" height="3.5" rx="1.7" fill="#E2B880" stroke={INK} strokeWidth="1.8" />
        </svg>
      );

    case 'arabica_seeds':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M11 8L25 8L27 28C27 29.5 25.5 30 24 30H12C10.5 30 9 29.5 9 28L11 8Z"
            fill={pearl ? '#F6DCE1' : golden ? '#F5D678' : '#DFC498'}
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M11 11.5H25" stroke={INK} strokeWidth="1.8" />
          <ellipse
            cx="18"
            cy="21"
            rx="4.2"
            ry="5.5"
            transform="rotate(-18 18 21)"
            fill={pearl ? '#D68FA0' : golden ? '#E8B931' : '#6E4730'}
            stroke={INK}
            strokeWidth="1.8"
          />
          <path
            d="M16.5 16.5C18.5 19.5 18 22.5 19.5 25.5"
            stroke={pearl ? '#FFF7F9' : golden ? '#FFF7D0' : '#FBF1DE'}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'shears':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path d="M16 17L26 7C28 9 26 14 21 18L16 17Z" fill="#B5BDC4" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M18 19L29 12C29 16 25 20 20 22L18 19Z" fill="#8D959E" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="11.5" cy="23.5" r="4.2" fill="#C4512D" stroke={INK} strokeWidth="2" />
          <circle cx="11.5" cy="23.5" r="1.6" fill="#FBF1DE" />
          <circle cx="18.5" cy="27.5" r="4.2" fill="#C4512D" stroke={INK} strokeWidth="2" />
          <circle cx="18.5" cy="27.5" r="1.6" fill="#FBF1DE" />
          <circle cx="18" cy="18" r="1.8" fill={INK} />
        </svg>
      );
  }
}

export function SunIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4.5" fill="#F2BE49" stroke={INK} strokeWidth="1.9" />
      <path
        d="M12 2.5V5M12 19V21.5M2.5 12H5M19 12H21.5M5.3 5.3L7.1 7.1M16.9 16.9L18.7 18.7M18.7 5.3L16.9 7.1M7.1 16.9L5.3 18.7"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function MistIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M6.5 13H17.5C19.2 13 20.5 11.7 20.5 10C20.5 8.4 19.3 7.2 17.7 7C17.1 5 15.2 3.5 13 3.5C10.5 3.5 8.5 5.4 8.3 7.8C6.6 8 5.2 9.4 5.2 11.1C5.2 12.2 5.8 13 6.5 13Z"
        fill="#E9E0CE"
        stroke={INK}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M4 16.5H18M6.5 20H20"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function RainIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M6.5 13.5H17.5C19.2 13.5 20.5 12.2 20.5 10.5C20.5 8.9 19.3 7.7 17.7 7.5C17.1 5.5 15.2 4 13 4C10.5 4 8.5 5.9 8.3 8.3C6.6 8.5 5.2 9.9 5.2 11.6C5.2 12.7 5.8 13.5 6.5 13.5Z"
        fill="#A4C4DC"
        stroke={INK}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 16.5L7.3 19.8M13 16.5L11.8 19.8M17.5 16.5L16.3 19.8"
        stroke="#2E75A8"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WeatherIcon({
  weather,
  className = 'w-5 h-5',
}: IconProps & { weather: WeatherType }) {
  if (weather === 'rainy') return <RainIcon className={className} />;
  if (weather === 'misty') return <MistIcon className={className} />;
  return <SunIcon className={className} />;
}

export function CoffeeCupIcon({ className = 'w-6 h-6' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M4.5 9H16.5V15C16.5 18.3 13.8 20.5 10.5 20.5C7.2 20.5 4.5 18.3 4.5 15V9Z"
        fill="#FBF1DE"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M16.5 10.5H18.5C19.9 10.5 21 11.6 21 13C21 14.4 19.9 15.5 18.5 15.5H16.5" stroke={INK} strokeWidth="1.9" strokeLinecap="round" />
      <ellipse cx="10.5" cy="9" rx="6" ry="2" fill="#6E4730" stroke={INK} strokeWidth="1.6" />
      <path d="M8.5 5.2C8.5 4 9.5 3.5 9.5 2.5M12 5.2C12 4 13 3.5 13 2.5" stroke={INK} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function CoinIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="#F2BE49" stroke={INK} strokeWidth="2" />
      <circle cx="12" cy="12" r="5.5" stroke="#B68023" strokeWidth="1.5" />
      <path d="M12 8.5V15.5" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function HarvestSackIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M9 5L12 7L15 5L14 9C17 10.5 18.5 13.5 18.5 16.5C18.5 19.3 16.2 21 12 21C7.8 21 5.5 19.3 5.5 16.5C5.5 13.5 7 10.5 10 9L9 5Z"
        fill="#CFA672"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M9.5 9.2H14.5" stroke="#C4512D" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function TitleBannerEmblem() {
  return (
    <svg
      viewBox="0 0 560 148"
      className="w-full max-w-[500px] h-auto drop-shadow-[0_6px_0_rgba(43,27,23,0.45)]"
      fill="none"
      role="img"
      aria-label="Hearth and Roast: Seed-to-Cup"
    >
      {/* Left ribbon tail */}
      <path
        d="M16 42L82 42L82 104L16 104L36 73L16 42Z"
        fill="#E8D4B2"
        stroke={INK}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Right ribbon tail */}
      <path
        d="M544 42L478 42L478 104L544 104L524 73L544 42Z"
        fill="#E8D4B2"
        stroke={INK}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      {/* Ribbon fold shadows */}
      <path d="M68 94L82 104L82 86L68 94Z" fill="#B69974" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M492 94L478 104L478 86L492 94Z" fill="#B69974" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />

      {/* Main parchment banner plaque */}
      <rect
        x="68"
        y="22"
        width="424"
        height="76"
        rx="14"
        fill="#FBF1DE"
        stroke={INK}
        strokeWidth="3.8"
      />
      <rect
        x="76"
        y="30"
        width="408"
        height="60"
        rx="9"
        stroke="#D4BC96"
        strokeWidth="2"
      />

      {/* Coffee cherry sprig accent top center */}
      <g transform="translate(280, 20)">
        <path d="M-26 2Q-12 -12 0 0Q-12 6 -26 2Z" fill="#4E9455" stroke={INK} strokeWidth="2.2" />
        <path d="M26 2Q12 -12 0 0Q12 6 26 2Z" fill="#4E9455" stroke={INK} strokeWidth="2.2" />
        <circle cx="-6" cy="-1" r="6" fill="#C4512D" stroke={INK} strokeWidth="2.2" />
        <circle cx="6" cy="-1" r="6" fill="#D63C2B" stroke={INK} strokeWidth="2.2" />
        <circle cx="0" cy="-7" r="6.2" fill="#D63C2B" stroke={INK} strokeWidth="2.2" />
        <circle cx="-1.5" cy="-9" r="1.8" fill="#F8A89A" />
      </g>

      {/* Main display lettering */}
      <text
        x="280"
        y="68"
        textAnchor="middle"
        fill={INK}
        fontFamily="Bricolage Grotesque, system-ui, sans-serif"
        fontWeight="800"
        fontSize="40"
        letterSpacing="0.5"
      >
        HEARTH &amp; ROAST
      </text>

      {/* Subtitle plaque */}
      <rect
        x="170"
        y="96"
        width="220"
        height="34"
        rx="10"
        fill="#C4512D"
        stroke={INK}
        strokeWidth="3"
      />
      <text
        x="280"
        y="118"
        textAnchor="middle"
        fill="#FBF1DE"
        fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
        fontWeight="800"
        fontSize="15"
        letterSpacing="2.4"
      >
        SEED-TO-CUP
      </text>
    </svg>
  );
}
