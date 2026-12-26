import { useEffect, useRef, useState, type ReactNode } from 'react';

export const CARD_WIDTH = 360;
export const CARD_HEIGHT = 640;

interface CardFrameProps {
  children: ReactNode;
  className?: string;
  background: string;
  surfaceTone?: 'dark' | 'light';
  showGrain?: boolean;
  fixedSize?: boolean;
  padded?: boolean;
}

export function CardCanvas({
  children,
  className = '',
  background,
  surfaceTone = 'dark',
  showGrain = true,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  background: string;
  surfaceTone?: 'dark' | 'light';
  showGrain?: boolean;
  padded?: boolean;
}) {
  return (
    <div
      style={{
        width: `${CARD_WIDTH}px`,
        height: `${CARD_HEIGHT}px`,
        background,
      }}
      className={`relative overflow-hidden select-none flex flex-col justify-between ${
        padded ? 'p-6' : ''
      } ${surfaceTone === 'light' ? 'poster-bezel-light' : 'poster-bezel'} ${className}`}
    >
      {showGrain && (
        <div
          aria-hidden="true"
          className="poster-grain absolute inset-0 z-[1]"
        />
      )}
      {children}
    </div>
  );
}

export function CardFrame({
  children,
  className = '',
  background,
  surfaceTone = 'dark',
  showGrain = true,
  fixedSize = false,
  padded = true,
}: CardFrameProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (fixedSize) return;
    const el = outerRef.current;
    if (!el) return;

    const updateScale = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width > 0 && height > 0) {
        const nextScale = Math.min(width / CARD_WIDTH, height / CARD_HEIGHT);
        setScale(nextScale);
      }
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fixedSize]);

  if (fixedSize) {
    return (
      <CardCanvas
        background={background}
        surfaceTone={surfaceTone}
        showGrain={showGrain}
        padded={padded}
        className={className}
      >
        {children}
      </CardCanvas>
    );
  }

  return (
    <div ref={outerRef} className="relative w-full h-full flex items-center justify-center">
      <div
        style={{
          width: `${CARD_WIDTH}px`,
          height: `${CARD_HEIGHT}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
        className="shrink-0 rounded-[22px] overflow-hidden shadow-[0_28px_80px_rgba(0,0,0,0.58)]"
      >
        <CardCanvas
          background={background}
          surfaceTone={surfaceTone}
          showGrain={showGrain}
          padded={padded}
          className={className}
        >
          {children}
        </CardCanvas>
      </div>
    </div>
  );
}
