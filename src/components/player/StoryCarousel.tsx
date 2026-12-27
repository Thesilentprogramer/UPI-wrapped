import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type PanInfo,
} from 'framer-motion';
import confetti from 'canvas-confetti';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FolderArchive,
  Loader2,
  Music2,
  Pause,
  Play,
  Share2,
} from 'lucide-react';
import type { WrappedSummary } from '../../types/wrapped';
import { STITCH_CARDS, StitchStoryCard, type RoastLevel } from '../cards/stitchCards';
import { getSpendingAnthem } from '../../engine/soundtrackEngine';
import {
  bundlePngBlobsAsZip,
  renderNodeToPngBlob,
  shareOrDownloadBlob,
  triggerDownload,
} from '../../utils/exportImage';

interface StoryCarouselProps {
  summary: WrappedSummary;
  hideAmounts: boolean;
  hideNames: boolean;
  roastLevel: RoastLevel;
  onRoastLevelChange: (level: RoastLevel) => void;
  initialIndex?: number;
}

type NavSource = 'pointer' | 'keyboard' | 'flick';

const SLIDE_DURATION_MS = 5500;

// Apple WWDC Designing Fluid Interfaces momentum projection
function projectMomentum(velocityPxPerSec: number, decelerationRate = 0.994): number {
  return (velocityPxPerSec / 1000) * (decelerationRate / (1 - decelerationRate));
}

export function StoryCarousel({
  summary,
  hideAmounts,
  hideNames,
  roastLevel,
  onRoastLevelChange,
  initialIndex = 0,
}: StoryCarouselProps) {
  const shouldReduceMotion = useReducedMotion();
  const [index, setIndex] = useState(initialIndex);
  const [navDirection, setNavDirection] = useState<1 | -1>(1);
  const [navSource, setNavSource] = useState<NavSource>('pointer');
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exportState, setExportState] = useState<'idle' | 'single' | 'zip' | 'share'>('idle');
  // True while an in-card detail panel is open (e.g. holding a face on the circle).
  const [isInspecting, setIsInspecting] = useState(false);
  // The anthem starts itself on the verdict card. anthemStopped records a
  // deliberate Stop so it does not restart every time that card comes back.
  const [anthemPlaying, setAnthemPlaying] = useState(false);
  const [anthemStopped, setAnthemStopped] = useState(false);

  const dragX = useMotionValue(0);
  const dragRotate = useTransform(dragX, [-180, 0, 180], [-5, 0, 5]);
  const [isFinePointer, setIsFinePointer] = useState(false);
  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);
  const tiltX = useSpring(rawTiltX, { stiffness: 140, damping: 18 });
  const tiltY = useSpring(rawTiltY, { stiffness: 140, damping: 18 });
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const glareOpacity = useMotionValue(0);
  const glareSpringOpacity = useSpring(glareOpacity, { stiffness: 180, damping: 24 });
  const glareBg = useTransform(
    [glareX, glareY],
    ([gx, gy]: number[]) =>
      `radial-gradient(circle 220px at ${gx}% ${gy}%, rgba(255,255,255,0.16), transparent 72%)`
  );
  const confettiFiredRef = useRef(false);
  const exportRefs = useRef<Array<HTMLDivElement | null>>([]);
  const total = STITCH_CARDS.length;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setIsFinePointer(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // One-time celebratory confetti burst on reaching Card 14 (Final Verdict)
  useEffect(() => {
    const activeCard = STITCH_CARDS[index];
    if (activeCard?.id === '14-verdict' && !confettiFiredRef.current && !shouldReduceMotion) {
      confettiFiredRef.current = true;
      try {
        void confetti({
          particleCount: 34,
          spread: 58,
          startVelocity: 28,
          origin: { y: 0.56 },
          colors: ['#A3F738', '#F9E836', '#A5EAFF', '#F1F1EF'],
          disableForReducedMotion: true,
        });
      } catch {
        // Ignore canvas restrictions in headless browsers
      }
    }
  }, [index, shouldReduceMotion]);

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isFinePointer || shouldReduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawTiltY.set((px - 0.5) * 9);
    rawTiltX.set((0.5 - py) * 9);
    glareX.set(px * 100);
    glareY.set(py * 100);
    glareOpacity.set(1);
  };

  const handleCardPointerLeave = () => {
    rawTiltX.set(0);
    rawTiltY.set(0);
    glareOpacity.set(0);
  };

  useEffect(() => {
    setIndex(Math.max(0, Math.min(total - 1, initialIndex)));
    setProgress(0);
  }, [initialIndex, total]);

  const next = useCallback(
    (source: NavSource = 'pointer') => {
      setNavDirection(1);
      setNavSource(source);
      setIndex((i) => (i + 1) % total);
      setProgress(0);
    },
    [total]
  );

  const prev = useCallback(
    (source: NavSource = 'pointer') => {
      setNavDirection(-1);
      setNavSource(source);
      setIndex((i) => (i - 1 + total) % total);
      setProgress(0);
    },
    [total]
  );

  const goTo = useCallback(
    (targetIdx: number, source: NavSource = 'pointer') => {
      const clamped = Math.max(0, Math.min(total - 1, targetIdx));
      setNavDirection(clamped >= index ? 1 : -1);
      setNavSource(source);
      setIndex(clamped);
      setProgress(0);
    },
    [index, total]
  );

  useEffect(() => {
    // A 5.5s slide would cut the anthem off a few bars in, so hold on it.
    if (!isAutoPlaying || isInspecting || anthemPlaying) return;
    let rafId = 0;
    let last = performance.now();
    let elapsed = (progress / 100) * SLIDE_DURATION_MS;

    const tick = (now: number) => {
      if (document.hidden) {
        last = now;
        rafId = requestAnimationFrame(tick);
        return;
      }
      elapsed += now - last;
      last = now;
      const pct = Math.min(100, (elapsed / SLIDE_DURATION_MS) * 100);
      setProgress(pct);
      if (pct >= 100) {
        next('pointer');
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, isAutoPlaying, isInspecting, anthemPlaying]);

  // A detail panel never survives a slide change. The anthem, by contrast,
  // arms itself on the verdict card and tears down on every other one.
  useEffect(() => {
    setIsInspecting(false);
    setAnthemPlaying(STITCH_CARDS[index]?.id === '14-verdict' && !anthemStopped);
  }, [index, anthemStopped]);

  // Keyboard navigation skips slide animations (high-frequency action)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'ArrowRight') next('keyboard');
      else if (e.key === 'ArrowLeft') prev('keyboard');
      else if (e.key === ' ') {
        e.preventDefault();
        setIsAutoPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [next, prev]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const projected = info.offset.x + projectMomentum(info.velocity.x);
    dragX.set(0);
    if (projected < -85) next('flick');
    else if (projected > 85) prev('flick');
  };

  const handleDownloadCurrent = async () => {
    const node = exportRefs.current[index];
    if (!node || exportState !== 'idle') return;
    setExportState('single');
    try {
      const blob = await renderNodeToPngBlob(node);
      const name = `rupeestory-${STITCH_CARDS[index].id}.png`;
      triggerDownload(blob, name);
      toast.success(`Saved ${name} (1080×1920)`);
    } catch {
      toast.error('Could not export card image. Try again.');
    } finally {
      setExportState('idle');
    }
  };

  const handleShareCurrent = async () => {
    const node = exportRefs.current[index];
    if (!node || exportState !== 'idle') return;
    setExportState('share');
    try {
      const blob = await renderNodeToPngBlob(node);
      const name = `rupeestory-${STITCH_CARDS[index].id}.png`;
      const result = await shareOrDownloadBlob(blob, name, `My UPI Wrapped — ${STITCH_CARDS[index].title}`);
      if (result === 'downloaded') toast.success(`Saved ${name} (ready for Stories)`);
    } catch {
      toast.error('Could not share card right now.');
    } finally {
      setExportState('idle');
    }
  };

  const handleDownloadAllZip = async () => {
    if (exportState !== 'idle') return;
    setExportState('zip');
    try {
      const items: Array<{ fileName: string; blob: Blob }> = [];
      for (let i = 0; i < STITCH_CARDS.length; i++) {
        const node = exportRefs.current[i];
        if (!node) continue;
        const blob = await renderNodeToPngBlob(node);
        items.push({ fileName: `rupeestory-${STITCH_CARDS[i].id}.png`, blob });
      }
      await bundlePngBlobsAsZip(items, `rupeestory-upi-wrapped-${summary.periodLabel.replace(/\s+/g, '-')}.zip`);
      toast.success(`Downloaded all ${items.length} cards as ZIP`);
    } catch {
      toast.error('ZIP export failed. Try downloading individual cards.');
    } finally {
      setExportState('idle');
    }
  };

  const active = STITCH_CARDS[index];
  const prevCard = STITCH_CARDS[(index - 1 + total) % total];
  const nextCard = STITCH_CARDS[(index + 1) % total];
  const PrevIcon = prevCard.Icon;
  const NextIcon = nextCard.Icon;

  const isInstant = navSource === 'keyboard' || shouldReduceMotion;
  const slideTransition = isInstant
    ? { duration: 0.08 }
    : navSource === 'flick'
      ? { type: 'spring' as const, bounce: 0.16, duration: 0.38 }
      : { type: 'spring' as const, bounce: 0, duration: 0.34 };

  return (
    <div className="relative flex-1 flex flex-col items-center justify-center px-4 py-6 gap-6 overflow-hidden">
      {/* Ambient stage spotlight tinted to active card */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full blur-3xl transition-colors duration-300 ${active.glowClass}`}
      />

      {/* Roast & Auto-Play toolbar */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => setIsAutoPlaying((p) => !p)}
          className={`press-scale inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold cursor-pointer ${
            isAutoPlaying
              ? 'border-primary bg-surface-container-high text-primary'
              : 'border-outline-variant bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
          }`}
        >
          {isAutoPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {isAutoPlaying ? 'Playing' : 'Auto-Play'}
        </button>

        <div
          className="inline-flex rounded-full bg-surface-container border border-outline-variant p-1 gap-1"
          role="group"
          aria-label="Roast Level"
        >
          {(['gentle', 'savage'] as const).map((lvl) => {
            const isSelected = roastLevel === lvl;
            return (
              <button
                key={lvl}
                type="button"
                onClick={() => onRoastLevelChange(lvl)}
                className={`relative press-scale rounded-full px-3.5 py-1 text-xs font-semibold cursor-pointer transition-colors ${
                  isSelected
                    ? lvl === 'gentle'
                      ? 'text-on-primary'
                      : 'text-on-coral'
                    : 'text-on-surface-variant hover:text-white'
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId="roast-level-pill"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0.1 }
                        : { type: 'spring', bounce: 0, duration: 0.3 }
                    }
                    className={`absolute inset-0 rounded-full ${lvl === 'gentle' ? 'bg-primary' : 'bg-coral'}`}
                  />
                )}
                <span className="relative z-10 capitalize">{lvl}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3D Peek Stage */}
      <div className="relative z-10 flex items-center justify-center gap-5 w-full max-w-6xl">
        {/* Left Peek Card (Desktop, high-contrast matched poster stock) */}
        <aside
          role="button"
          tabIndex={0}
          onClick={() => prev('pointer')}
          onKeyDown={(e) => e.key === 'Enter' && prev('keyboard')}
          aria-label={`Jump to previous card: ${prevCard.title}`}
          style={{
            background: prevCard.posterBg,
            color: prevCard.posterFg,
            borderColor: prevCard.ruleColor,
          }}
          className="peek-card-left hidden lg:flex flex-col justify-between w-56 min-h-[410px] rounded-[22px] p-5 border cursor-pointer select-none shrink-0 relative overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
        >
          <div className="poster-grain absolute inset-0" aria-hidden="true" />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span style={{ color: prevCard.mutedFg }} className="text-[10px] font-mono uppercase tracking-wider">Previous</span>
            <span
              style={{ backgroundColor: prevCard.accentHex, color: prevCard.surfaceTone === 'light' ? '#FFFFFF' : '#101210' }}
              className="w-8 h-8 rounded-full flex items-center justify-center"
            >
              <PrevIcon className="h-4 w-4" />
            </span>
          </div>
          <div className="relative z-10 space-y-1.5 my-auto">
            <p style={{ color: prevCard.mutedFg }} className="text-[10px] font-mono lowercase">{prevCard.kicker}</p>
            <p className="font-display text-2xl font-black tabular-nums leading-tight">
              {prevCard.getMetric(summary, hideAmounts, hideNames)}
            </p>
            <p style={{ color: prevCard.mutedFg }} className="text-xs line-clamp-2">{prevCard.getSub(summary, hideAmounts, hideNames)}</p>
          </div>
          <div style={{ borderColor: prevCard.ruleColor, color: prevCard.mutedFg }} className="relative z-10 pt-3 border-t flex items-center justify-between text-[10px] font-mono">
            <span>{prevCard.badgeText}</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </div>
        </aside>

        {/* Prev Arrow */}
        <button
          type="button"
          onClick={() => prev('pointer')}
          aria-label="Previous story card"
          className="press-scale hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-high text-on-surface hover:bg-surface-container-highest cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        {/* Center Active 9:16 Card + GPU-only scaleX 15-segment progress bar */}
        <div className="w-full max-w-[360px] flex flex-col gap-2 shrink-0">
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}>
            {STITCH_CARDS.map((card, i) => {
              const scale = i < index ? 1 : i === index ? (isAutoPlaying ? progress / 100 : 1) : 0;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => goTo(i, 'pointer')}
                  aria-label={`Jump to ${card.title}`}
                  className="py-2 -my-1 flex items-center cursor-pointer focus:outline-none"
                >
                  <span className="h-1.5 w-full rounded-full bg-surface-container-highest overflow-hidden">
                    <span
                      style={{
                        transform: `scaleX(${scale})`,
                        transformOrigin: 'left center',
                      }}
                      className="block h-full w-full rounded-full bg-primary"
                    />
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className="relative w-full h-[min(72vh,640px)] aspect-[9/16]"
            style={{ perspective: isFinePointer && !shouldReduceMotion ? '1100px' : undefined }}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
          >
            <motion.div
              style={
                isFinePointer && !shouldReduceMotion
                  ? { rotateX: tiltX, rotateY: tiltY, transformStyle: 'preserve-3d' }
                  : undefined
              }
              className="relative w-full h-full"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={active.id}
                  initial={
                    isInstant
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          filter: 'blur(2px)',
                          transform: `translateX(${navDirection > 0 ? 26 : -26}px) scale(0.96)`,
                        }
                  }
                  animate={
                    isInstant
                      ? { opacity: 1 }
                      : {
                          opacity: 1,
                          filter: 'blur(0px)',
                          transform: 'translateX(0px) scale(1)',
                        }
                  }
                  exit={
                    isInstant
                      ? { opacity: 0 }
                      : {
                          opacity: 0,
                          filter: 'blur(2px)',
                          transform: `translateX(${navDirection > 0 ? -24 : 24}px) scale(0.96)`,
                        }
                  }
                  transition={slideTransition}
                  style={shouldReduceMotion ? undefined : { x: dragX, rotate: dragRotate }}
                  drag={shouldReduceMotion ? false : 'x'}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.22}
                  onDragEnd={handleDragEnd}
                  className={`relative w-full h-full cursor-grab active:cursor-grabbing touch-pan-y ${
                    active.interactive ? 'z-20' : ''
                  }`}
                >
                  <StitchStoryCard
                    card={active}
                    summary={summary}
                    hideAmounts={hideAmounts}
                    hideNames={hideNames}
                    roastLevel={roastLevel}
                    onInspectChange={setIsInspecting}
                  />
                  {/* Fine-pointer cursor-tracking specular foil sheen */}
                  {isFinePointer && !shouldReduceMotion && (
                    <motion.div
                      aria-hidden="true"
                      style={{ background: glareBg, opacity: glareSpringOpacity }}
                      className="pointer-events-none absolute inset-0 rounded-[24px] z-30"
                    />
                  )}
                </motion.div>
              </AnimatePresence>
            </motion.div>

            {/* Tap left/right zones. An interactive card keeps its own taps:
                swipe, arrows, dots and keyboard still navigate. */}
            <button
              type="button"
              onClick={() => prev('pointer')}
              aria-label="Tap left for previous card"
              tabIndex={active.interactive ? -1 : 0}
              className={`absolute inset-y-0 left-0 w-[26%] bg-transparent focus:outline-none cursor-pointer ${
                active.interactive ? 'z-0 pointer-events-none' : 'z-20'
              }`}
            />
            <button
              type="button"
              onClick={() => next('pointer')}
              aria-label="Tap right for next card"
              tabIndex={active.interactive ? -1 : 0}
              className={`absolute inset-y-0 right-0 w-[26%] bg-transparent focus:outline-none cursor-pointer ${
                active.interactive ? 'z-0 pointer-events-none' : 'z-20'
              }`}
            />
          </div>
        </div>

        {/* Next Arrow */}
        <button
          type="button"
          onClick={() => next('pointer')}
          aria-label="Next story card"
          className="press-scale hidden sm:flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-outline-variant bg-surface-container-high text-on-surface hover:bg-surface-container-highest cursor-pointer"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        {/* Right Peek Card (Desktop, high-contrast matched poster stock) */}
        <aside
          role="button"
          tabIndex={0}
          onClick={() => next('pointer')}
          onKeyDown={(e) => e.key === 'Enter' && next('keyboard')}
          aria-label={`Jump to next card: ${nextCard.title}`}
          style={{
            background: nextCard.posterBg,
            color: nextCard.posterFg,
            borderColor: nextCard.ruleColor,
          }}
          className="peek-card-right hidden lg:flex flex-col justify-between w-56 min-h-[410px] rounded-[22px] p-5 border cursor-pointer select-none shrink-0 relative overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
        >
          <div className="poster-grain absolute inset-0" aria-hidden="true" />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span style={{ color: nextCard.mutedFg }} className="text-[10px] font-mono uppercase tracking-wider">Up next</span>
            <span
              style={{ backgroundColor: nextCard.accentHex, color: nextCard.surfaceTone === 'light' ? '#FFFFFF' : '#101210' }}
              className="w-8 h-8 rounded-full flex items-center justify-center"
            >
              <NextIcon className="h-4 w-4" />
            </span>
          </div>
          <div className="relative z-10 space-y-1.5 my-auto">
            <p style={{ color: nextCard.mutedFg }} className="text-[10px] font-mono lowercase">{nextCard.kicker}</p>
            <p className="font-display text-2xl font-black tabular-nums leading-tight">
              {nextCard.getMetric(summary, hideAmounts, hideNames)}
            </p>
            <p style={{ color: nextCard.mutedFg }} className="text-xs line-clamp-2">{nextCard.getSub(summary, hideAmounts, hideNames)}</p>
          </div>
          <div style={{ borderColor: nextCard.ruleColor, color: nextCard.mutedFg }} className="relative z-10 pt-3 border-t flex items-center justify-between text-[10px] font-mono">
            <span>{nextCard.badgeText}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </div>
        </aside>
      </div>

      {/* External "Your Spending Anthem" listen bar on Card 14 (outside PNG export canvas) */}
      {active.id === '14-verdict' && (() => {
        const anthem = getSpendingAnthem(summary);
        return (
          <div className="relative z-10 w-full max-w-xl rounded-2xl border border-outline-variant bg-surface-container px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span
                style={{ backgroundColor: anthem.accentHex }}
                className="w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0"
                aria-hidden="true"
              >
                {anthem.emoji}
              </span>
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-primary">
                  <Music2 className="h-3 w-3" />
                  Your Spending Anthem • {anthem.bpmLabel}
                </p>
                <p className="text-sm font-bold text-on-surface truncate">
                  {anthem.title} <span className="font-normal text-on-surface-variant">— {anthem.artist}</span>
                </p>
                <p className="text-[11px] text-on-surface-variant truncate">{anthem.matchReason}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {anthem.youtubeEmbedUrl && !anthemPlaying && (
                <button
                  type="button"
                  onClick={() => {
                    setAnthemStopped(false);
                    setAnthemPlaying(true);
                  }}
                  className="press-scale inline-flex items-center gap-1.5 rounded-full bg-[#FF0033] px-3.5 py-1.5 text-xs font-bold text-white"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Play anthem
                </button>
              )}
              {anthemPlaying && (
                <button
                  type="button"
                  onClick={() => {
                    setAnthemStopped(true);
                    setAnthemPlaying(false);
                  }}
                  className="press-scale inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-high px-3.5 py-1.5 text-xs font-semibold text-on-surface"
                >
                  <Pause className="h-3 w-3" />
                  Stop
                </button>
              )}
              <a
                href={anthem.youtubeWatchUrl}
                target="_blank"
                rel="noreferrer"
                className="press-scale inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-high px-3.5 py-1.5 text-xs font-semibold text-on-surface hover:bg-surface-container-highest"
              >
                YouTube <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            {anthemPlaying && anthem.youtubeEmbedUrl && (
              <div className="w-full">
                <iframe
                  src={anthem.youtubeEmbedUrl}
                  title={`${anthem.title} by ${anthem.artist}`}
                  allow="autoplay; encrypted-media"
                  referrerPolicy="strict-origin-when-cross-origin"
                  className="w-full aspect-video rounded-xl border border-outline-variant"
                />
                <p className="pt-1.5 text-[10px] text-on-surface-variant">
                  Starts on its own — hit Stop to silence it. Streams from YouTube (no
                  cookies, no account). Your statement data never leaves this device.
                </p>
              </div>
            )}
          </div>
        );
      })()}

      {/* 15 Quick Jump Pills */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-1.5 max-w-4xl">
        {STITCH_CARDS.map((card, i) => (
          <button
            key={card.id}
            type="button"
            onClick={() => goTo(i, 'pointer')}
            className={`press-scale rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
              i === index
                ? 'bg-pill-active text-on-pill-active'
                : 'bg-surface-container-high text-on-surface-variant hover:text-white'
            }`}
          >
            {card.pillLabel}
          </button>
        ))}
      </div>

      {/* Export Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={handleDownloadCurrent}
          disabled={exportState !== 'idle'}
          className="press-scale inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary disabled:opacity-60 cursor-pointer"
        >
          {exportState === 'single' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          Save Card PNG
        </button>

        <button
          type="button"
          onClick={handleShareCurrent}
          disabled={exportState !== 'idle'}
          className="press-scale inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-high px-4 py-2.5 text-sm font-semibold text-on-surface disabled:opacity-60 hover:bg-surface-container-highest cursor-pointer"
        >
          {exportState === 'share' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
          Share Story
        </button>

        <button
          type="button"
          onClick={handleDownloadAllZip}
          disabled={exportState !== 'idle'}
          className="press-scale inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container px-4 py-2.5 text-sm font-semibold text-on-surface disabled:opacity-60 hover:bg-surface-container-high cursor-pointer"
        >
          {exportState === 'zip' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FolderArchive className="h-4 w-4" />}
          All 15 (ZIP)
        </button>
      </div>

      {/* Offscreen unscaled 360×640 nodes for 3x (1080×1920) PNG exports */}
      <div aria-hidden="true" className="fixed -left-[9999px] top-0 pointer-events-none flex flex-col gap-2">
        {STITCH_CARDS.map((card, i) => (
          <div
            key={card.id}
            ref={(el) => {
              exportRefs.current[i] = el;
            }}
          >
            <StitchStoryCard
              card={card}
              summary={summary}
              hideAmounts={hideAmounts}
              hideNames={hideNames}
              roastLevel={roastLevel}
              fixedSize
            />
          </div>
        ))}
      </div>
    </div>
  );
}
