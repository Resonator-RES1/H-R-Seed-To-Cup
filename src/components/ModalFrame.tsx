import React from 'react';
import { canDismissActiveModal, useGameStore } from '../state/gameStore';
import { CloseIcon } from './MenuIcons';

interface ModalFrameProps {
  titleId: string;
  title: string;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerRight?: React.ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  closeTestId?: string;
  maxWidthClass?: string;
  dialogTestId?: string;
  /** Render inline (e.g., inside TitleScreen subview) instead of full-screen dark backdrop. */
  inline?: boolean;
  children: React.ReactNode;
}

/**
 * Shared Botanical Field Journal modal shell:
 * Roasted-walnut header plaque with brass corner pins + airy cream parchment body
 * separated by hairline rules instead of nested dark-bordered boxes.
 */
export function ModalFrame({
  titleId,
  title,
  subtitle,
  icon,
  headerRight,
  onClose,
  closeLabel = 'Close',
  closeTestId,
  maxWidthClass = 'max-w-lg',
  dialogTestId,
  inline = false,
  children,
}: ModalFrameProps) {
  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const sheet = (
    <div
      onPointerDown={stopProp}
      onTouchStart={stopProp}
      className={`modal-pop-in relative flex max-h-[90vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-2xl border-2 border-[#2B1B17] bg-[#FBF3E2] text-[#2B1B17] shadow-[0_8px_0_#2B1B17,0_22px_48px_rgba(24,14,10,0.45)]`}
    >
      {/* Carved Roasted-Walnut Header Bar */}
      <header className="walnut-tray relative flex shrink-0 items-center justify-between gap-3 rounded-none border-x-0 border-t-0 border-b-2 border-[#2B1B17] px-4 py-3 text-[#FBF3E2] shadow-none sm:px-5 sm:py-3.5">
        <span aria-hidden="true" className="brass-pin absolute top-2 left-2 opacity-90" />
        <span aria-hidden="true" className="brass-pin absolute bottom-2 left-2 opacity-75" />
        <span aria-hidden="true" className="brass-pin absolute top-2 right-2 opacity-90" />
        <span aria-hidden="true" className="brass-pin absolute right-2 bottom-2 opacity-75" />

        <div className="flex min-w-0 items-center gap-2.5 pl-1.5">
          {icon && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#2B1B17] bg-[#FBF3E2] shadow-[0_2px_0_#2B1B17]">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-display truncate text-xl font-bold leading-tight tracking-wide text-[#FBF3E2] sm:text-2xl"
            >
              {title}
            </h2>
            {subtitle && (
              <div className="mt-0.5 truncate text-xs font-semibold text-[#F1DEC0]">
                {subtitle}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 pr-1.5">
          {headerRight}
          {onClose && (
            <button
              type="button"
              aria-label={closeLabel}
              data-testid={closeTestId}
              onClick={onClose}
              className="parchment-btn flex min-h-[42px] min-w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#2B1B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CF7A]"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {/* Airy Cream Parchment Body */}
      <div className="flex flex-1 flex-col overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
        {children}
      </div>
    </div>
  );

  if (inline) {
    return (
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid={dialogTestId}
        className="pointer-events-auto flex w-full justify-center"
      >
        {sheet}
      </section>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid={dialogTestId}
      onPointerDown={stopProp}
      onTouchStart={stopProp}
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#2B1B17]/58 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={(e) => {
        if (
          onClose &&
          e.target === e.currentTarget &&
          canDismissActiveModal(useGameStore.getState().modalOpenedAtMs)
        ) {
          onClose();
        }
      }}
    >
      {sheet}
    </div>
  );
}
