import { useEffect, useRef, useState, type ReactNode } from 'react';

interface HoldToConfirmButtonProps {
  label: string;
  holdingLabel?: string;
  holdDurationMs?: number;
  onConfirm: () => void;
  className?: string;
  icon?: ReactNode;
}

export function HoldToConfirmButton({
  label,
  holdingLabel = 'Keep holding…',
  holdDurationMs = 1500,
  onConfirm,
  className = '',
  icon,
}: HoldToConfirmButtonProps) {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef<number | null>(null);
  const firedRef = useRef(false);

  const clearHold = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
  };

  useEffect(() => clearHold, []);

  const startHold = () => {
    if (timerRef.current !== null) return;
    firedRef.current = false;
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      firedRef.current = true;
      setHolding(false);
      onConfirm();
    }, holdDurationMs);
  };

  return (
    <button
      type="button"
      data-holding={holding ? 'true' : 'false'}
      aria-label={`${label} — hold for ${(holdDurationMs / 1000).toFixed(1)} seconds to confirm`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        startHold();
      }}
      onPointerUp={clearHold}
      onPointerLeave={clearHold}
      onPointerCancel={clearHold}
      onBlur={clearHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          clearHold();
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={`press-scale relative overflow-hidden inline-flex items-center justify-center gap-1.5 rounded-full border border-coral/40 bg-coral/12 px-3.5 py-1.5 text-[11px] font-bold text-coral select-none cursor-pointer touch-none ${className}`}
    >
      <span
        aria-hidden="true"
        style={{
          transitionDuration: holding ? `${holdDurationMs}ms` : '200ms',
        }}
        className="hold-wipe-overlay absolute inset-0 bg-coral"
      />
      <span
        className={`relative z-10 inline-flex items-center gap-1.5 transition-colors duration-150 ${
          holding ? 'text-[#2A0505]' : 'text-coral'
        }`}
      >
        {icon}
        <span>{holding ? holdingLabel : label}</span>
      </span>
    </button>
  );
}
