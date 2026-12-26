import { useEffect, useRef, useState, type ReactNode } from 'react';

export const CARD_WIDTH = 360;
export const CARD_HEIGHT = 640;

interface CardFrameProps {
  children: ReactNode;
  className?: string;
  background: string;
  fixedSize?: boolean;
}

export function CardCanvas({
  children,
  className = '',
  background,
}: {
  children: ReactNode;
  className?: string;
  background: string;
}) {
  return (
    <div
      style={{
        width: `${CARD_WIDTH}px`,
        height: `${CARD_HEIGHT}px`,
        background,
      }}
      className={`relative overflow-hidden select-none flex flex-col justify-between p-6 ${className}`}
    >
      {children}
    </div>
  );
}

export function CardFrame({ children, className = '', background, fixedSize = false }: CardFrameProps) {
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
      <CardCanvas background={background} className={className}>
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
        className="shrink-0 rounded-[20px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.45)]"
      >
        <CardCanvas background={background} className={className}>
          {children}
        </CardCanvas>
      </div>
    </div>
  );
}
