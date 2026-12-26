import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import type { CircleMember, CircleRole } from '../../types/wrapped';
import { ROLE_LABELS } from '../../engine/closeCircle';
import { formatINR, formatINRCompact, formatShortDate, getInitials, maskName } from './formatters';

/* ------------------------------------------------------------------ */
/* Geometry: pure + deterministic so the same data always draws the    */
/* same circle (stable across re-renders and PNG export).              */
/* ------------------------------------------------------------------ */

export const CIRCLE_W = 312;
export const CIRCLE_H = 244;
const CX = CIRCLE_W / 2;
const CY = CIRCLE_H / 2;
const X_STRETCH = 1.4; // card is wider than tall: rings are ellipses
const RING_RY = [56, 86, 108];
const RING_SLOTS = [3, 3, 2];
const YOU_R = 25;

export const SENT_HEX = '#F472B6';
export const RECEIVED_HEX = '#C8FF2E';

export function hashName(name: string): number {
  // FNV-1a 32-bit
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export interface CircleNode {
  member: CircleMember;
  ring: number;
  angle: number; // radians
  x: number;
  y: number;
  r: number;
  sentShare: number; // 0..1
}

function ringOf(index: number): number {
  let acc = 0;
  for (let ring = 0; ring < RING_SLOTS.length; ring++) {
    acc += RING_SLOTS[ring];
    if (index < acc) return ring;
  }
  return RING_SLOTS.length - 1;
}

function place(angle: number, ring: number) {
  const ry = RING_RY[ring];
  return { x: CX + Math.cos(angle) * ry * X_STRETCH, y: CY + Math.sin(angle) * ry };
}

const TAU = Math.PI * 2;
const norm = (a: number) => ((a % TAU) + TAU) % TAU;

export function layoutCircle(members: CircleMember[]): CircleNode[] {
  if (members.length === 0) return [];
  const totals = members.map((m) => m.sentAmount + m.receivedAmount);
  const maxTotal = Math.max(...totals, 1);

  const nodes: CircleNode[] = members.map((member, i) => {
    const ring = ringOf(i);
    const total = totals[i];
    const sizeT = Math.sqrt(total / maxTotal);
    const baseR = ring === 0 ? 17 : ring === 1 ? 14 : 11.5;
    const r = Math.round((baseR + sizeT * 6) * 10) / 10;
    const angle = (hashName(member.name) % 3600) / 3600 * TAU;
    return {
      member,
      ring,
      angle,
      x: 0,
      y: 0,
      r,
      sentShare: total > 0 ? member.sentAmount / total : 0.5,
    };
  });

  // 0. Outer rings fill the widest open gap left by everyone placed before them,
  //    jittered by the name hash: balanced, but still unique per circle.
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.ring === 0) continue;
    const placed = nodes.slice(0, i).map((p) => norm(p.angle)).sort((a, b) => a - b);
    if (placed.length === 0) continue;
    let bestMid = n.angle;
    let bestGap = -1;
    for (let k = 0; k < placed.length; k++) {
      const a = placed[k];
      const b = k === placed.length - 1 ? placed[0] + TAU : placed[k + 1];
      if (b - a > bestGap) {
        bestGap = b - a;
        bestMid = (a + b) / 2;
      }
    }
    const jitter = ((hashName(`${n.member.name}#j`) % 1000) / 1000 - 0.5) * bestGap * 0.3;
    n.angle = norm(bestMid + jitter);
  }

  // 1. Spread nodes that share a ring so they never stack.
  for (let ring = 0; ring < RING_SLOTS.length; ring++) {
    const onRing = nodes.filter((n) => n.ring === ring).sort((a, b) => a.angle - b.angle);
    if (onRing.length < 2) continue;
    const minGap = Math.min((TAU / onRing.length) * 0.82, 1.6);
    for (let iter = 0; iter < 60; iter++) {
      let moved = false;
      for (let k = 0; k < onRing.length; k++) {
        const a = onRing[k];
        const b = onRing[(k + 1) % onRing.length];
        const gap = norm(b.angle - a.angle);
        if (gap < minGap) {
          const push = (minGap - gap) / 2;
          a.angle = norm(a.angle - push);
          b.angle = norm(b.angle + push);
          moved = true;
        }
      }
      if (!moved) break;
    }
  }

  // 2. Resolve collisions across rings by nudging the outer node's angle.
  for (let iter = 0; iter < 80; iter++) {
    let moved = false;
    for (const n of nodes) Object.assign(n, place(n.angle, n.ring));
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        if (a.ring === b.ring) continue;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const need = a.r + b.r + 6;
        if (d < need) {
          const outer = a.ring > b.ring ? a : b;
          const inner = outer === a ? b : a;
          const dir = Math.sin(outer.angle - inner.angle) >= 0 ? 1 : -1;
          outer.angle = norm(outer.angle + dir * 0.09);
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
  for (const n of nodes) Object.assign(n, place(n.angle, n.ring));

  // Keep nodes fully inside the canvas.
  for (const n of nodes) {
    n.x = Math.min(CIRCLE_W - n.r - 3, Math.max(n.r + 3, n.x));
    n.y = Math.min(CIRCLE_H - n.r - 3, Math.max(n.r + 3, n.y));
  }
  return nodes;
}

/** Smooth closed Catmull-Rom spline through points → cubic Bézier path. */
export function blobPath(points: { x: number; y: number }[]): string {
  const n = points.length;
  if (n < 3) return '';
  const p = (i: number) => points[(i + n) % n];
  let d = `M${p(0).x.toFixed(1)},${p(0).y.toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = p(i - 1);
    const p1 = p(i);
    const p2 = p(i + 1);
    const p3 = p(i + 2);
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return `${d} Z`;
}

function innerBlob(nodes: CircleNode[]): string {
  const inner = nodes.filter((n) => n.ring === 0);
  if (inner.length < 3) return '';
  const pts = [...inner]
    .sort((a, b) => Math.atan2(a.y - CY, a.x - CX) - Math.atan2(b.y - CY, b.x - CX))
    .map((n) => {
      const dx = n.x - CX;
      const dy = n.y - CY;
      const len = Math.hypot(dx, dy) || 1;
      const pad = n.r + 9;
      return { x: n.x + (dx / len) * pad, y: n.y + (dy / len) * pad };
    });
  return blobPath(pts);
}

function linkPath(n: CircleNode): string {
  // Slight organic bend, direction seeded by the name.
  const mx = (CX + n.x) / 2;
  const my = (CY + n.y) / 2;
  const dx = n.x - CX;
  const dy = n.y - CY;
  const len = Math.hypot(dx, dy) || 1;
  const bend = (hashName(n.member.name) % 2 === 0 ? 1 : -1) * Math.min(14, len * 0.16);
  const qx = mx + (-dy / len) * bend;
  const qy = my + (dx / len) * bend;
  return `M${CX},${CY} Q${qx.toFixed(1)},${qy.toFixed(1)} ${n.x.toFixed(1)},${n.y.toFixed(1)}`;
}

function arcPath(cx: number, cy: number, r: number, from: number, to: number): string {
  const a0 = from * TAU - Math.PI / 2;
  const a1 = to * TAU - Math.PI / 2;
  const large = to - from > 0.5 ? 1 : 0;
  return `M${(cx + r * Math.cos(a0)).toFixed(2)},${(cy + r * Math.sin(a0)).toFixed(2)} A${r},${r} 0 ${large} 1 ${(cx + r * Math.cos(a1)).toFixed(2)},${(cy + r * Math.sin(a1)).toFixed(2)}`;
}

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const NODE_FILL = ['#FAF5FF', '#D8B4FE', 'rgba(250,245,255,0.16)'];
const NODE_INK = ['#261036', '#261036', '#FAF5FF'];
const ROLE_GLYPH: Record<CircleRole, string> = {
  'ride-or-die': '♥',
  banker: '₹',
  'always-paying': '↗',
  'even-steven': '=',
  regular: '',
};

/** Non-uniform stagger: quick first beats, gentle tail. */
const stagger = (i: number) => Math.min(0.03 + i * 0.045 - i * i * 0.0015, 0.32);

function DirectionRing({ node }: { node: CircleNode }) {
  const ringR = node.r + 3.5;
  const s = node.sentShare;
  if (s >= 0.995 || s <= 0.005) {
    return (
      <circle cx={node.x} cy={node.y} r={ringR} fill="none" strokeWidth={2.5} stroke={s > 0.5 ? SENT_HEX : RECEIVED_HEX} />
    );
  }
  return (
    <g fill="none" strokeWidth={2.5} strokeLinecap="round">
      <path d={arcPath(node.x, node.y, ringR, 0.02, s - 0.02)} stroke={SENT_HEX} />
      <path d={arcPath(node.x, node.y, ringR, s + 0.02, 0.98)} stroke={RECEIVED_HEX} />
    </g>
  );
}

const HOLD_MS = 340;

function Node({
  node,
  hideNames,
  selected,
  dimmed,
  interactive,
  onOpen,
  handlers,
}: {
  node: CircleNode;
  hideNames: boolean;
  selected: boolean;
  dimmed: boolean;
  interactive: boolean;
  onOpen: () => void;
  handlers?: {
    onPointerDown: (e: React.PointerEvent) => void;
    onPointerMove: (e: React.PointerEvent) => void;
    onPointerUp: (e: React.PointerEvent) => void;
  };
}) {
  const label = getInitials(maskName(node.member.name, hideNames));
  const glyph = ROLE_GLYPH[node.member.role];
  const gx = node.x + node.r * 0.72;
  const gy = node.y - node.r * 0.72;
  const hitR = Math.max(node.r + 9, 23);

  return (
    <g
      opacity={dimmed ? 0.32 : 1}
      style={interactive ? { cursor: 'pointer', transition: 'opacity 160ms var(--ease-out)' } : undefined}
      {...(interactive
        ? {
            role: 'button',
            tabIndex: 0,
            'aria-label': `${maskName(node.member.name, hideNames)}, ${ROLE_LABELS[node.member.role]}. Show payment details.`,
            onClick: (e: React.MouseEvent) => {
              e.stopPropagation();
              onOpen();
            },
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpen();
              }
            },
            ...handlers,
          }
        : {})}
    >
      {selected && <circle cx={node.x} cy={node.y} r={node.r + 9} fill="#FAF5FF" fillOpacity={0.14} />}
      <DirectionRing node={node} />
      <circle cx={node.x} cy={node.y} r={node.r} fill={NODE_FILL[node.ring]} />
      <text
        x={node.x}
        y={node.y}
        dy="0.35em"
        textAnchor="middle"
        fontSize={node.r > 17 ? 12.5 : node.r > 14 ? 11 : 9.5}
        fontWeight={800}
        fill={NODE_INK[node.ring]}
        className="font-display"
        style={{ pointerEvents: 'none' }}
      >
        {label}
      </text>
      {glyph && (
        <g style={{ pointerEvents: 'none' }}>
          <circle cx={gx} cy={gy} r={6.5} fill="#261036" stroke="#FAF5FF" strokeWidth={1.25} />
          <text x={gx} y={gy} dy="0.36em" textAnchor="middle" fontSize={7.5} fontWeight={900} fill="#FAF5FF">
            {glyph}
          </text>
        </g>
      )}
      {interactive && <circle cx={node.x} cy={node.y} r={hitR} fill="transparent" />}
    </g>
  );
}

/** Ring that fills while a touch is held, so the gesture has visible progress. */
function HoldProgress({ node, reduced }: { node: CircleNode; reduced: boolean }) {
  const r = node.r + 6.5;
  const c = 2 * Math.PI * r;
  return (
    <motion.circle
      cx={node.x}
      cy={node.y}
      r={r}
      fill="none"
      stroke="#FAF5FF"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeDasharray={c}
      transform={`rotate(-90 ${node.x} ${node.y})`}
      initial={{ strokeDashoffset: c, opacity: reduced ? 1 : 0.9 }}
      animate={{ strokeDashoffset: 0 }}
      transition={{ duration: HOLD_MS / 1000, ease: 'linear' }}
      style={{ pointerEvents: 'none' }}
    />
  );
}

function DetailRow({
  label,
  count,
  amount,
  color,
  hideAmounts,
}: {
  label: string;
  count: number;
  amount: number;
  color: string;
  hideAmounts: boolean;
}) {
  return (
    <div className="flex items-baseline gap-2">
      <span className="w-2 h-2 rounded-full shrink-0 translate-y-[-1px]" style={{ backgroundColor: color }} />
      <span className="card-label text-white/55 w-[76px] shrink-0">{label}</span>
      <span className="font-display text-[15px] font-extrabold text-[#FAF5FF] tabular-nums leading-none">
        {hideAmounts ? '•••' : formatINR(amount)}
      </span>
      <span className="font-mono text-[10px] text-white/55 tabular-nums ml-auto shrink-0">
        {count}× {count > 0 ? `· ${hideAmounts ? '•••' : formatINRCompact(amount / count)} avg` : ''}
      </span>
    </div>
  );
}

/** Popover with the full story for one person. Scales from the node it belongs to. */
function MemberDetail({
  node,
  hideNames,
  hideAmounts,
  onClose,
  reduced,
}: {
  node: CircleNode;
  hideNames: boolean;
  hideAmounts: boolean;
  onClose: () => void;
  reduced: boolean;
}) {
  const m = node.member;
  const net = m.receivedAmount - m.sentAmount;
  const below = node.y < CIRCLE_H / 2;

  return (
    <motion.div
      role="dialog"
      aria-label={`Payment details for ${maskName(m.name, hideNames)}`}
      onPointerDown={(e) => e.stopPropagation()}
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.18, ease: EASE_OUT }}
      style={{
        transformOrigin: `${(node.x / CIRCLE_W) * 100}% ${(node.y / CIRCLE_H) * 100}%`,
        [below ? 'bottom' : 'top']: 0,
      }}
      className="absolute left-0 right-0 z-20 rounded-2xl border border-white/15 bg-[#1B0A28]/96 backdrop-blur-[2px] px-3.5 py-2.5 shadow-[0_18px_40px_rgba(0,0,0,0.5)]"
    >
      <div className="flex items-center gap-2.5">
        <span className="w-6 h-6 rounded-full bg-[#FAF5FF] text-[#261036] text-[10px] font-black flex items-center justify-center shrink-0 font-display">
          {getInitials(maskName(m.name, hideNames))}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-extrabold text-[#FAF5FF] truncate leading-tight">{maskName(m.name, hideNames)}</p>
          <p className="card-label text-[#F9A8D4] leading-tight">
            {m.role === 'regular' ? `${m.interactions} payments` : ROLE_LABELS[m.role]}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="press-scale w-6 h-6 rounded-full bg-white/10 text-white/70 text-[13px] leading-none flex items-center justify-center shrink-0 hover:bg-white/20"
        >
          ×
        </button>
      </div>

      <div className="mt-2 flex flex-col gap-1">
        <DetailRow label="You sent" count={m.sentCount} amount={m.sentAmount} color={SENT_HEX} hideAmounts={hideAmounts} />
        <DetailRow label="They sent" count={m.receivedCount} amount={m.receivedAmount} color={RECEIVED_HEX} hideAmounts={hideAmounts} />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/12 pt-1.5 font-mono text-[10px] text-white/60">
        <span>
          {m.activeMonths} mo active · last {formatShortDate(m.lastDate)}
        </span>
        <span className="font-bold" style={{ color: net >= 0 ? RECEIVED_HEX : SENT_HEX }}>
          {hideAmounts
            ? net >= 0
              ? 'net to you'
              : 'net to them'
            : `${net >= 0 ? '+' : '−'}${formatINRCompact(Math.abs(net))} ${net >= 0 ? 'to you' : 'to them'}`}
        </span>
      </div>
    </motion.div>
  );
}

function legendStat(m: CircleMember, hideAmounts: boolean): string {
  switch (m.role) {
    case 'banker':
      return hideAmounts ? `${m.receivedCount}× in` : `got ${formatINRCompact(m.receivedAmount)}`;
    case 'always-paying':
      return hideAmounts ? `${m.sentCount}× out` : `sent ${formatINRCompact(m.sentAmount)}`;
    case 'even-steven':
      return hideAmounts ? `${m.interactions}× ⇄` : `${formatINRCompact(m.sentAmount)} ⇄ ${formatINRCompact(m.receivedAmount)}`;
    default:
      return `${m.interactions}× · ${m.activeMonths} mo`;
  }
}

export function CloseCircle({
  members,
  hideNames,
  hideAmounts,
  animate = true,
  interactive = false,
  onInspectChange,
}: {
  members: CircleMember[];
  hideNames: boolean;
  hideAmounts: boolean;
  animate?: boolean;
  /** Off for PNG export and the static landing preview. */
  interactive?: boolean;
  /** Lets the story player pause autoplay while a person is being inspected. */
  onInspectChange?: (inspecting: boolean) => void;
}) {
  const reduced = useReducedMotion() ?? false;
  const [openName, setOpenName] = useState<string | null>(null);
  const [holdingName, setHoldingName] = useState<string | null>(null);
  const [usedHold, setUsedHold] = useState(false);
  const holdTimer = useRef<number | null>(null);
  const holdStart = useRef<{ x: number; y: number } | null>(null);
  const holdFired = useRef(false);

  const clearHold = useCallback(() => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    holdStart.current = null;
    setHoldingName(null);
  }, []);

  const open = useCallback((name: string) => {
    setOpenName(name);
    setUsedHold(true);
  }, []);

  const close = useCallback(() => setOpenName(null), []);

  useEffect(() => () => clearHold(), [clearHold]);

  useEffect(() => {
    onInspectChange?.(openName !== null);
  }, [openName, onInspectChange]);

  useEffect(() => {
    if (!openName) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openName, close]);

  /**
   * Touch and pen open on a long press, so a quick swipe still flicks the story
   * along. A mouse click opens straight away (handled by onClick on the node).
   */
  const holdHandlers = (name: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      holdFired.current = false;
      holdStart.current = { x: e.clientX, y: e.clientY };
      setHoldingName(name);
      holdTimer.current = window.setTimeout(() => {
        holdFired.current = true;
        clearHold();
        open(name);
      }, HOLD_MS);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const start = holdStart.current;
      if (!start) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) clearHold();
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse') return;
      // A long press already opened the panel; swallow the click that follows.
      if (holdFired.current) e.preventDefault();
      clearHold();
    },
  });

  if (members.length === 0) {
    return (
      <div className="flex h-[180px] items-center justify-center rounded-2xl border border-dashed border-white/15 text-xs text-white/55">
        No person-to-person payments found yet.
      </div>
    );
  }

  const nodes = layoutCircle(members);
  const blob = innerBlob(nodes);
  const maxInteractions = Math.max(...members.map((m) => m.interactions), 1);
  const featured = members.filter((m) => m.role !== 'regular').slice(0, 3);

  const openNode = nodes.find((n) => n.member.name === openName) ?? null;
  const holdNode = nodes.find((n) => n.member.name === holdingName) ?? null;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative" onPointerDown={() => openName && close()}>
        <svg
          viewBox={`0 0 ${CIRCLE_W} ${CIRCLE_H}`}
          width="100%"
          height={CIRCLE_H}
          role={interactive ? 'group' : 'img'}
          aria-label={`Close circle of ${members.length} people`}
          className="overflow-visible"
          style={{ touchAction: 'pan-y' }}
        >
        {/* Ring guides */}
        {RING_RY.map((ry, i) => (
          <ellipse
            key={ry}
            cx={CX}
            cy={CY}
            rx={ry * X_STRETCH}
            ry={ry}
            fill="none"
            stroke="rgba(250,245,255,0.09)"
            strokeDasharray={i === 0 ? '0' : '2 4'}
          />
        ))}

        {/* Inner-circle blob: unique shape per user */}
        {blob &&
          (animate ? (
            <motion.path
              d={blob}
              fill={SENT_HEX}
              fillOpacity={0.1}
              stroke={SENT_HEX}
              strokeOpacity={0.4}
              strokeWidth={1}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, ease: EASE_OUT, delay: 0.38 }}
            />
          ) : (
            <path d={blob} fill={SENT_HEX} fillOpacity={0.1} stroke={SENT_HEX} strokeOpacity={0.4} strokeWidth={1} />
          ))}

        {/* Links: width = frequency, dashed = one-way money */}
        {nodes.map((n, i) => {
          const m = n.member;
          const twoWay = m.sentCount > 0 && m.receivedCount > 0;
          const props = {
            d: linkPath(n),
            fill: 'none',
            stroke: '#FAF5FF',
            strokeOpacity: 0.16 + 0.3 * (m.interactions / maxInteractions),
            strokeWidth: 0.75 + 2.5 * (m.interactions / maxInteractions),
            strokeLinecap: 'round' as const,
            strokeDasharray: twoWay ? undefined : '3 4',
          };
          return animate && twoWay ? (
            <motion.path
              key={`l-${m.name}`}
              {...props}
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.3, ease: EASE_OUT, delay: stagger(i) }}
            />
          ) : animate ? (
            <motion.path
              key={`l-${m.name}`}
              {...props}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, ease: EASE_OUT, delay: stagger(i) }}
            />
          ) : (
            <path key={`l-${m.name}`} {...props} />
          );
        })}

        {/* You */}
        <circle cx={CX} cy={CY} r={YOU_R + 5} fill={SENT_HEX} fillOpacity={0.16} />
        <circle cx={CX} cy={CY} r={YOU_R} fill={SENT_HEX} />
        <text x={CX} y={CY} dy="0.35em" textAnchor="middle" fontSize={13} fontWeight={900} fill="#261036" className="font-display">
          You
        </text>

        {/* People */}
        {nodes.map((n, i) => {
          const node = (
            <Node
              node={n}
              hideNames={hideNames}
              interactive={interactive}
              selected={openName === n.member.name}
              dimmed={openName !== null && openName !== n.member.name}
              onOpen={() => open(n.member.name)}
              handlers={interactive ? holdHandlers(n.member.name) : undefined}
            />
          );
          return animate ? (
            <motion.g
              key={`n-${n.member.name}`}
              style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', duration: 0.5, bounce: 0.2, delay: 0.06 + stagger(i) }}
            >
              {node}
            </motion.g>
          ) : (
            <g key={`n-${n.member.name}`}>{node}</g>
          );
        })}

        {holdNode && <HoldProgress node={holdNode} reduced={reduced} />}
        </svg>

        <AnimatePresence>
          {openNode && (
            <MemberDetail
              key={openNode.member.name}
              node={openNode}
              hideNames={hideNames}
              hideAmounts={hideAmounts}
              onClose={close}
              reduced={reduced}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Legend */}
      {featured.length > 0 && (
        <div className="flex flex-col">
          {featured.map((m) => (
            <div
              key={m.name}
              className="flex items-center gap-2.5 py-[5px] border-b border-white/10 last:border-b-0 text-[11px]"
            >
              <span className="w-[18px] h-[18px] rounded-full bg-[#FAF5FF] text-[#261036] text-[9px] font-black flex items-center justify-center shrink-0">
                {ROLE_GLYPH[m.role]}
              </span>
              <span className="card-label w-[98px] shrink-0 whitespace-nowrap text-[#F9A8D4]">{ROLE_LABELS[m.role]}</span>
              <span className="flex-1 min-w-0 truncate font-bold text-[#FAF5FF]">{maskName(m.name, hideNames)}</span>
              <span className="font-mono text-[10px] text-white/70 tabular-nums shrink-0">{legendStat(m, hideAmounts)}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-3 text-[9px] font-mono text-white/50">
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: SENT_HEX }} /> sent
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: RECEIVED_HEX }} /> received
        </span>
        <span className="ml-auto">
          {interactive && !usedHold ? 'hold a bubble for details' : '— both ways · - - one way'}
        </span>
      </div>
    </div>
  );
}
