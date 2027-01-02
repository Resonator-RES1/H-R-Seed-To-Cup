import React from 'react';
import { SeasonType, ToolId, WeatherType } from '../engine/worldConfig';

interface IconProps {
  className?: string;
  active?: boolean;
  golden?: boolean;
  pearl?: boolean;
  copper?: boolean;
}

const INK = '#2B1B17';

export function ToolIcon({
  id,
  className = 'w-8 h-8',
  active = false,
  golden = false,
  pearl = false,
  copper = false,
}: IconProps & { id: ToolId }) {
  switch (id) {
    case 'pickaxe':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          {/* Hickory haft with warm top-left highlight & leather grip wrap */}
          <path d="M7.5 29.5L23 14" stroke={INK} strokeWidth="5.4" strokeLinecap="round" />
          <path d="M7.5 29.5L23 14" stroke="#B9824D" strokeWidth="3.0" strokeLinecap="round" />
          <path d="M8.5 28.2L22 14.7" stroke="#DFB17B" strokeWidth="1.0" strokeLinecap="round" />
          {/* Leather grip wraps */}
          <path d="M9.5 24.5L12.5 27.5M12 22L15 25" stroke="#6E3B20" strokeWidth="1.4" strokeLinecap="round" />
          {/* Forged iron collar */}
          <rect
            x="17.8"
            y="12.2"
            width="5.6"
            height="5.6"
            rx="1.2"
            transform="rotate(45 20.6 15)"
            fill="#666E77"
            stroke={INK}
            strokeWidth="1.8"
          />
          {/* Curved double-taper alpine pick head */}
          <path
            d="M11.5 9.5C16.5 6.8 23.2 9.4 27.8 15.6C29.4 18.8 29.6 22.8 28.2 25.4C26.4 22.4 24.5 19.6 21.8 17C19 14.3 15.6 12.6 12.4 12.2L11.5 9.5Z"
            fill="#8F98A2"
            stroke={INK}
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
          {/* Sunlit forged bevel along top-left steel edge */}
          <path
            d="M13 10.2C17.2 8.4 22.5 10.8 26.2 15.4"
            stroke="#D6DFE7"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
          {/* Cool bottom-right bevel shade */}
          <path
            d="M21.2 16.4L27.2 23.5"
            stroke="#59616A"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'hoe':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          {/* Ash wood handle */}
          <path d="M7.5 29.5L24.2 12.8" stroke={INK} strokeWidth="5.4" strokeLinecap="round" />
          <path d="M7.5 29.5L24.2 12.8" stroke="#C08952" strokeWidth="3.0" strokeLinecap="round" />
          <path d="M8.5 28.3L23.2 13.6" stroke="#E5BA85" strokeWidth="1.0" strokeLinecap="round" />
          {/* Forged iron socket */}
          <circle cx="22.8" cy="14.2" r="2.7" fill="#68707A" stroke={INK} strokeWidth="1.8" />
          {/* Broad bevel-edged field blade */}
          <path
            d="M21.5 9.2L29.2 16.9L25.4 24.4L19.4 17.6L21.5 9.2Z"
            fill="#949DA6"
            stroke={INK}
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
          {/* Sharp sunlit digging edge */}
          <path d="M22.2 11.2L27.7 16.7" stroke="#DDE4EC" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M24.8 22.8L27.8 17.4" stroke="#5B636C" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'watering_can': {
      const bodyFill = copper
        ? '#D98646'
        : active
          ? '#FBF3E2'
          : '#C4512D';
      const bodyShade = copper
        ? '#A45724'
        : active
          ? '#E4D0AE'
          : '#933519';
      const bodyHi = copper
        ? '#F7C98F'
        : active
          ? '#FFFFFF'
          : '#E88360';
      const roseFill = copper ? '#F2BE49' : bodyShade;
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          {/* Arched back-to-top handle */}
          <path
            d="M10.5 16.5C6.8 16.5 5.6 12.2 8.8 9.6C12 7.2 17.4 9.5 17.4 13.8"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <path
            d="M10.2 16C7.2 15.8 6.4 12.2 9.1 10.1"
            stroke={bodyHi}
            strokeWidth="1.0"
            strokeLinecap="round"
          />
          {/* Long spout */}
          <path
            d="M21.8 20.5L29.6 13.8L31.4 16.6L22.8 24.4Z"
            fill={bodyFill}
            stroke={INK}
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
          {/* Brass / enamel sprinkler rose */}
          <ellipse
            cx="30.8"
            cy="15.1"
            rx="2.1"
            ry="3.6"
            transform="rotate(-28 30.8 15.1)"
            fill={roseFill}
            stroke={INK}
            strokeWidth="1.8"
          />
          {/* Main vessel body */}
          <rect
            x="8.8"
            y="13.8"
            width="14.4"
            height="13.6"
            rx="3.8"
            fill={bodyFill}
            stroke={INK}
            strokeWidth="2.1"
          />
          {/* Left sunlit curve & right shade band */}
          <path d="M11.2 16.2V25" stroke={bodyHi} strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
          <path d="M20.8 16.2V25.2" stroke={bodyShade} strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
          {/* Top fill rim */}
          <ellipse
            cx="16"
            cy="14.4"
            rx="4.8"
            ry="2.0"
            fill={bodyShade}
            stroke={INK}
            strokeWidth="1.6"
          />
          {/* Copper band detail on upgraded 1x3 can */}
          {copper && (
            <path d="M9.6 21.6H22.4" stroke="#F7D58B" strokeWidth="1.5" strokeLinecap="round" />
          )}
        </svg>
      );
    }

    case 'harvest_basket':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          {/* Arched woven rattan handle */}
          <path
            d="M10 15.5C10 8.2 26 8.2 26 15.5"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <path
            d="M10 15.5C10 8.2 26 8.2 26 15.5"
            stroke="#DFB176"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Basket body */}
          <path
            d="M6.8 16H29.2L26.2 28.2C25.7 29.8 24.1 30.5 22 30.5H14C11.9 30.5 10.3 29.8 9.8 28.2L6.8 16Z"
            fill="#CFA068"
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Right shadow & weave crosshatch (Tier 2 warm brown) */}
          <path d="M23.5 16.8L25.4 28.5L21 29.5L20 16.8Z" fill="#B27E46" opacity="0.55" />
          <path
            d="M9 20.2H27M10 24.6H26M14 16.5L15 29.8M22 16.5L21 29.8"
            stroke="#7C4E28"
            strokeWidth="1.35"
            strokeLinecap="round"
          />
          {/* Rolled rim lip */}
          <rect
            x="5.6"
            y="14.2"
            width="24.8"
            height="3.8"
            rx="1.9"
            fill="#E6BE86"
            stroke={INK}
            strokeWidth="1.9"
          />
          <path d="M8 15.6H21" stroke="#FAF0D8" strokeWidth="1.0" strokeLinecap="round" opacity="0.8" />
        </svg>
      );

    case 'arabica_seeds':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M10.5 7.5L25.5 7.5L27.2 28.2C27.2 29.6 25.8 30.4 24.2 30.4H11.8C10.2 30.4 8.8 29.6 8.8 28.2L10.5 7.5Z"
            fill={pearl ? '#F6DCE1' : golden ? '#F6D97C' : '#E3C79A'}
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path d="M10.6 11.4H25.4" stroke="#8C6740" strokeWidth="1.5" />
          <ellipse
            cx="18"
            cy="21"
            rx="4.4"
            ry="5.8"
            transform="rotate(-18 18 21)"
            fill={pearl ? '#D68FA0' : golden ? '#DF9E1A' : '#6E4730'}
            stroke={INK}
            strokeWidth="1.8"
          />
          <path
            d="M16.5 16.5C18.5 19.5 18 22.5 19.5 25.5"
            stroke={pearl ? '#FFF7F9' : golden ? '#FFF7D0' : '#FBF3E2'}
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'shears':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          {/* Upper forged steel pruning blade */}
          <path
            d="M15.8 17.2L26.2 6.8C28.4 9.2 26.2 14.4 21 18.4L15.8 17.2Z"
            fill="#C2CBD2"
            stroke={INK}
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
          <path d="M18.2 15.2L25.4 8.4" stroke="#EFF5F9" strokeWidth="1.1" strokeLinecap="round" />
          {/* Lower counter blade */}
          <path
            d="M17.8 19L29.4 11.8C29.4 16 25.4 20.2 20 22.2L17.8 19Z"
            fill="#8D969F"
            stroke={INK}
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
          {/* Terracotta enameled grip rings */}
          <circle cx="11.4" cy="23.4" r="4.4" fill="#C4512D" stroke={INK} strokeWidth="2.0" />
          <circle cx="11.4" cy="23.4" r="1.7" fill="#FBF3E2" stroke={INK} strokeWidth="1.2" />
          <circle cx="18.6" cy="27.6" r="4.4" fill="#B24322" stroke={INK} strokeWidth="2.0" />
          <circle cx="18.6" cy="27.6" r="1.7" fill="#FBF3E2" stroke={INK} strokeWidth="1.2" />
          {/* Brass pivot rivet */}
          <circle cx="18" cy="18.2" r="2.2" fill="#E8B931" stroke={INK} strokeWidth="1.4" />
        </svg>
      );
  }
}

export function SunIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="4.8" fill="#F4C54C" stroke={INK} strokeWidth="1.85" />
      <circle cx="10.7" cy="10.7" r="1.4" fill="#FFF3C4" />
      <path
        d="M12 2.4V4.8M12 19.2V21.6M2.4 12H4.8M19.2 12H21.6M5.2 5.2L7 7M17 17L18.8 18.8M18.8 5.2L17 7M7 17L5.2 18.8"
        stroke="#C47C22"
        strokeWidth="2.0"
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
        fill="#E5E9ED"
        stroke={INK}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M4.2 16.5H17.8" stroke="#6B7E91" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M6.8 19.8H19.8" stroke="#8A9CAC" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function RainIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M6.5 13.5H17.5C19.2 13.5 20.5 12.2 20.5 10.5C20.5 8.9 19.3 7.7 17.7 7.5C17.1 5.5 15.2 4 13 4C10.5 4 8.5 5.9 8.3 8.3C6.6 8.5 5.2 9.9 5.2 11.6C5.2 12.7 5.8 13.5 6.5 13.5Z"
        fill="#9CC0DA"
        stroke={INK}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 16.5L7.3 19.8M13 16.5L11.8 19.8M17.5 16.5L16.3 19.8"
        stroke="#2E75A8"
        strokeWidth="2.0"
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

export function SeasonEmblem({
  season,
  className = 'w-4 h-4',
}: IconProps & { season: SeasonType }) {
  if (season === 'summer') {
    return (
      <svg viewBox="0 0 20 20" className={className} fill="none" aria-hidden="true">
        <circle cx="10" cy="10" r="4.5" fill="#F2BE49" stroke={INK} strokeWidth="1.6" />
        <path
          d="M10 2V4M10 16V18M2 10H4M16 10H18M4.3 4.3L5.8 5.8M14.2 14.2L15.7 15.7M15.7 4.3L14.2 5.8M5.8 14.2L4.3 15.7"
          stroke="#C47C22"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (season === 'autumn') {
    return (
      <svg viewBox="0 0 20 20" className={className} fill="none" aria-hidden="true">
        <path
          d="M10 2.5C14.5 5 16 9.2 14.2 13.4C12.8 15 11.4 15.6 10 15.8C8.6 15.6 7.2 15 5.8 13.4C4 9.2 5.5 5 10 2.5Z"
          fill="#D96B2B"
          stroke={INK}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M10 5.5V17.8" stroke="#6E3114" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }
  // Spring pressed coffee blossom
  return (
    <svg viewBox="0 0 20 20" className={className} fill="none" aria-hidden="true">
      <circle cx="10" cy="5.5" r="3" fill="#FFF8EA" stroke={INK} strokeWidth="1.4" />
      <circle cx="14.3" cy="8.6" r="3" fill="#FFF8EA" stroke={INK} strokeWidth="1.4" />
      <circle cx="12.6" cy="13.5" r="3" fill="#FFF8EA" stroke={INK} strokeWidth="1.4" />
      <circle cx="7.4" cy="13.5" r="3" fill="#FFF8EA" stroke={INK} strokeWidth="1.4" />
      <circle cx="5.7" cy="8.6" r="3" fill="#FFF8EA" stroke={INK} strokeWidth="1.4" />
      <circle cx="10" cy="10" r="2.5" fill="#E8B931" stroke={INK} strokeWidth="1.3" />
    </svg>
  );
}

export function CoffeeCupIcon({ className = 'w-6 h-6' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M4.5 9H16.5V15C16.5 18.3 13.8 20.5 10.5 20.5C7.2 20.5 4.5 18.3 4.5 15V9Z"
        fill="#FBF3E2"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M6.8 11.2V16" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
      <path
        d="M16.5 10.5H18.5C19.9 10.5 21 11.6 21 13C21 14.4 19.9 15.5 18.5 15.5H16.5"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <ellipse cx="10.5" cy="9" rx="6" ry="2.1" fill="#6E4730" stroke={INK} strokeWidth="1.6" />
      <path
        d="M8.5 5.2C8.5 4 9.5 3.5 9.5 2.5M12 5.2C12 4 13 3.5 13 2.5"
        stroke="#8B6349"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function CoinIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.6" fill="#E8B931" stroke={INK} strokeWidth="2.0" />
      <circle cx="12" cy="12" r="5.8" fill="#F4CE5C" stroke="#A6721D" strokeWidth="1.4" />
      <path d="M9.4 9.4C10.4 8.3 12 8.2 13.2 8.6" stroke="#FFF4C2" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M12 8.6V15.4" stroke={INK} strokeWidth="1.6" strokeLinecap="round" />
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

export function TitleBannerEmblem({ className }: { className?: string } = {}) {
  return (
    <svg
      viewBox="0 0 580 162"
      className={
        className
          ? `h-auto ${className}`
          : 'h-auto w-full max-w-[520px] drop-shadow-[0_7px_0_rgba(43,27,23,0.48)]'
      }
      fill="none"
      role="img"
      aria-label="Hearth and Roast: Seed-to-Cup"
    >
      {/* Left ribbon tail */}
      <path
        d="M16 48L86 48L86 112L16 112L38 80L16 48Z"
        fill="#E5D0AC"
        stroke={INK}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      {/* Right ribbon tail */}
      <path
        d="M564 48L494 48L494 112L564 112L542 80L564 48Z"
        fill="#E5D0AC"
        stroke={INK}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      {/* Ribbon fold shadows */}
      <path d="M70 100L86 112L86 92L70 100Z" fill="#AE906A" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M510 100L494 112L494 92L510 100Z" fill="#AE906A" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />

      {/* Outer roasted walnut plaque border */}
      <rect
        x="66"
        y="24"
        width="448"
        height="88"
        rx="16"
        fill="#5B3A29"
        stroke={INK}
        strokeWidth="3.8"
      />
      {/* Inner cream Field Journal parchment sheet */}
      <rect
        x="75"
        y="33"
        width="430"
        height="70"
        rx="10"
        fill="#FBF3E2"
        stroke={INK}
        strokeWidth="2.2"
      />
      <rect
        x="81"
        y="39"
        width="418"
        height="58"
        rx="6"
        stroke="#D4B98F"
        strokeWidth="1.6"
        strokeDasharray="4 3"
      />

      {/* Brass corner rivets */}
      <circle cx="88" cy="46" r="3.4" fill="#E8B931" stroke={INK} strokeWidth="1.4" />
      <circle cx="492" cy="46" r="3.4" fill="#E8B931" stroke={INK} strokeWidth="1.4" />
      <circle cx="88" cy="90" r="3.4" fill="#E8B931" stroke={INK} strokeWidth="1.4" />
      <circle cx="492" cy="90" r="3.4" fill="#E8B931" stroke={INK} strokeWidth="1.4" />

      {/* Botanical Coffee Cherry & Leaf Crest top center */}
      <g transform="translate(290, 22)">
        <path d="M-36 5Q-18 -13 0 2Q-16 10 -36 5Z" fill="#3E7C52" stroke={INK} strokeWidth="2.2" />
        <path d="M36 5Q18 -13 0 2Q16 10 36 5Z" fill="#3E7C52" stroke={INK} strokeWidth="2.2" />
        <path d="M-24 2Q-10 -6 -2 1" stroke="#75B57D" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M24 2Q10 -6 2 1" stroke="#75B57D" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="-7" cy="0" r="6.2" fill="#C4512D" stroke={INK} strokeWidth="2.1" />
        <circle cx="7" cy="0" r="6.2" fill="#D63C2B" stroke={INK} strokeWidth="2.1" />
        <circle cx="0" cy="-7" r="6.6" fill="#D63C2B" stroke={INK} strokeWidth="2.1" />
        <circle cx="-1.8" cy="-9.2" r="2.0" fill="#FAC1B4" />
      </g>

      {/* Main Fraunces editorial lettering */}
      <text
        x="290"
        y="79"
        textAnchor="middle"
        fill={INK}
        fontFamily="Fraunces, Georgia, serif"
        fontWeight="800"
        fontSize="41"
        letterSpacing="0.4"
      >
        HEARTH &amp; ROAST
      </text>

      {/* Subtitle terracotta wax plaque */}
      <rect
        x="180"
        y="104"
        width="220"
        height="34"
        rx="10"
        fill="#C4512D"
        stroke={INK}
        strokeWidth="3"
      />
      <text
        x="290"
        y="126"
        textAnchor="middle"
        fill="#FBF3E2"
        fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
        fontWeight="800"
        fontSize="14.5"
        letterSpacing="2.8"
      >
        SEED-TO-CUP
      </text>
    </svg>
  );
}
