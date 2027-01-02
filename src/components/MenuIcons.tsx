import React from 'react';

const INK = '#2B1B17';

interface IconProps {
  className?: string;
}

export function CloseIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PlayIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M7.5 5.2L18.5 12L7.5 18.8V5.2Z"
        fill="currentColor"
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SproutIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path d="M12 20V11.5" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
      <path
        d="M12 13C12 8.2 16 5.5 20 6C20 10.5 16.5 13 12 13Z"
        fill="#7EA954"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M12 14.5C12 10.2 8.4 7.5 4.5 8C4.8 12.2 8 14.5 12 14.5Z"
        fill="#9BB068"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path d="M7.5 20H16.5" stroke="#7B502E" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function GearIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 8.4A3.6 3.6 0 1 0 12 15.6A3.6 3.6 0 1 0 12 8.4Z"
        fill="#E8B931"
        stroke={INK}
        strokeWidth="1.8"
      />
      <path
        d="M10.4 3.5H13.6L14.2 5.9C14.9 6.1 15.6 6.5 16.2 7L18.5 6.3L20.1 9.1L18.3 10.8C18.4 11.6 18.4 12.4 18.3 13.2L20.1 14.9L18.5 17.7L16.2 17C15.6 17.5 14.9 17.9 14.2 18.1L13.6 20.5H10.4L9.8 18.1C9.1 17.9 8.4 17.5 7.8 17L5.5 17.7L3.9 14.9L5.7 13.2C5.6 12.4 5.6 11.6 5.7 10.8L3.9 9.1L5.5 6.3L7.8 7C8.4 6.5 9.1 6.1 9.8 5.9L10.4 3.5Z"
        fill="#C8A26A"
        fillOpacity="0.32"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.7" fill="#FBF1DE" stroke={INK} strokeWidth="1.8" />
    </svg>
  );
}

export function DoorExitIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="4" y="3.5" width="11" height="17" rx="2" fill="#A97449" stroke={INK} strokeWidth="2" />
      <circle cx="12" cy="12" r="1.2" fill="#E8B931" />
      <path d="M13.5 12H20.5M17.5 9L20.5 12L17.5 15" stroke={INK} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function SaveQuillIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="4.5" y="4" width="15" height="16" rx="2.5" fill="#F5E5C8" stroke={INK} strokeWidth="2" />
      <path d="M8 8.5H16M8 12H16M8 15.5H12.5" stroke="#8C6239" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="15.5" cy="16" r="2.2" fill="#C4512D" stroke={INK} strokeWidth="1.5" />
    </svg>
  );
}

export function SpeakerIcon({
  muted = false,
  className = 'h-4 w-4',
}: IconProps & { muted?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M4.5 9.2H8.5L13.5 5V19L8.5 14.8H4.5V9.2Z"
        fill={muted ? '#C7B8A4' : '#E8B931'}
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {muted ? (
        <path
          d="M16.5 9.2L21 14.8M21 9.2L16.5 14.8"
          stroke="#C4512D"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M16.5 8.8C17.8 10.4 17.8 13.6 16.5 15.2M19 6.5C21.3 9.4 21.3 14.6 19 17.5"
          stroke={INK}
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function KeyboardIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" fill="#FBF1DE" stroke={INK} strokeWidth="2" />
      <path
        d="M6 9.5H8M11 9.5H13M16 9.5H18M6 12.8H8M11 12.8H13M16 12.8H18M8 15.5H16"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SparkClockIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="#FBF1DE" stroke={INK} strokeWidth="2" />
      <path d="M12 7.5V12L15.2 13.8" stroke="#C4512D" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CheckSealIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="#2D7D5E" stroke={INK} strokeWidth="1.9" />
      <path
        d="M8.3 12.3L10.9 14.9L15.9 9.5"
        stroke="#FBF1DE"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MoonRestIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M17.8 14.6A6.8 6.8 0 0 1 9.4 6.2A7 7 0 1 0 17.8 14.6Z"
        fill="#E8B931"
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="16.8" cy="7.2" r="1.2" fill="#FFF4C2" stroke={INK} strokeWidth="1.1" />
    </svg>
  );
}

export function CabinIcon({ className = 'h-6 w-6' }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
      <rect x="6" y="13" width="16" height="11" rx="1.8" fill="#A97449" stroke={INK} strokeWidth="2.1" />
      <path
        d="M3.5 14L14 5L24.5 14H3.5Z"
        fill="#C4512D"
        stroke={INK}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <rect x="11.5" y="17.5" width="5" height="6.5" rx="1" fill="#5B3A29" stroke={INK} strokeWidth="1.7" />
      <rect x="18" y="6.5" width="3.2" height="5" fill="#9E9A90" stroke={INK} strokeWidth="1.6" />
    </svg>
  );
}

export function MarketStallIcon({ className = 'h-6 w-6' }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
      <rect x="5" y="12.5" width="18" height="11" rx="1.5" fill="#C99463" stroke={INK} strokeWidth="2" />
      <rect x="4" y="11" width="20" height="3.2" rx="1" fill="#A97449" stroke={INK} strokeWidth="1.8" />
      <path
        d="M3.5 11L5.8 5.2H22.2L24.5 11H3.5Z"
        fill="#C4512D"
        stroke={INK}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M9.6 5.5L8.6 10.8M14 5.5V10.8M18.4 5.5L19.4 10.8" stroke="#FBF1DE" strokeWidth="2.2" />
    </svg>
  );
}

export function SupplyCrateIcon({ className = 'h-6 w-6' }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
      <rect x="4.5" y="8" width="19" height="14.5" rx="2" fill="#B88250" stroke={INK} strokeWidth="2.1" />
      <path d="M4.5 13H23.5M14 8V22.5" stroke="#7B502E" strokeWidth="1.8" />
      <rect x="11.5" y="11.2" width="5" height="3.6" rx="1" fill="#E8B931" stroke={INK} strokeWidth="1.6" />
      <path d="M9.5 8C9.5 5.6 11.4 4.5 14 4.5C16.6 4.5 18.5 5.6 18.5 8" stroke={INK} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function StarEmblemIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 3.2L14.7 8.8L20.8 9.6L16.3 13.9L17.4 20L12 17L6.6 20L7.7 13.9L3.2 9.6L9.3 8.8L12 3.2Z"
        fill="#E8B931"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChevronIcon({
  up = false,
  className = 'h-4 w-4',
}: IconProps & { up?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} transition-transform duration-150 ${up ? 'rotate-180' : ''}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6.5 9.5L12 15L17.5 9.5"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
