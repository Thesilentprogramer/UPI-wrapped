import type { ReactNode } from 'react';
import type { WrappedSummary } from '../../types/wrapped';

/**
 * Bespoke flat-vector "sticker" illustrations + tonal backdrop geometry
 * for each Story Card. 100% inline SVG (no external assets) so 1080×1920
 * PNG exports stay crisp and untainted.
 */

const INK = '#101210';
const DISPLAY_FONT = "'Bricolage Grotesque', ui-sans-serif, system-ui, sans-serif";

function sparkle(cx: number, cy: number, r: number): string {
  return `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r}Z`;
}

function Sticker({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className="w-full h-full overflow-visible"
      style={{ filter: 'drop-shadow(3px 4px 0 rgba(0,0,0,0.22))' }}
      aria-hidden="true"
    >
      <g stroke={INK} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round">
        {children}
      </g>
    </svg>
  );
}

function RupeeText({ x, y, size, fill = INK }: { x: number; y: number; size: number; fill?: string }) {
  return (
    <text
      x={x}
      y={y}
      textAnchor="middle"
      fontSize={size}
      fontWeight={900}
      fill={fill}
      stroke="none"
      fontFamily={DISPLAY_FONT}
    >
      ₹
    </text>
  );
}

/* ------------------------------------------------------------------ */
/* Spot illustrations                                                   */
/* ------------------------------------------------------------------ */

function HookArt() {
  // Flying rupee notes + coin
  return (
    <Sticker>
      <g transform="rotate(-16 56 50)">
        <rect x={16} y={28} width={72} height={42} rx={5} fill="#C8FF2E" />
        <circle cx={52} cy={49} r={10} fill="none" />
        <path d="M24 36h10M70 62h10" fill="none" />
      </g>
      <g transform="rotate(10 66 60)">
        <rect x={30} y={40} width={72} height={42} rx={5} fill="#FFFFFF" />
        <circle cx={66} cy={61} r={12} fill="#C8FF2E" />
        <RupeeText x={66} y={67} size={16} />
      </g>
      <circle cx={98} cy={96} r={15} fill="#F9E438" />
      <RupeeText x={98} y={102} size={17} />
      <path d="M6 22h12M2 32h10M8 90h12" fill="none" stroke="#FFFFFF" strokeWidth={3} />
    </Sticker>
  );
}

function ChaiArt() {
  // Cutting chai glass with steam + samosa
  return (
    <Sticker>
      <path d="M48 26q-6-7 0-13q6-6 0-12" fill="none" />
      <path d="M62 26q-6-7 0-13q6-6 0-12" fill="none" />
      <path d="M76 26q-6-7 0-13q6-6 0-12" fill="none" />
      <path d="M34 34h52l-6 64q0 6-6 6H46q-6 0-6-6z" fill="#FFFFFF" stroke="none" />
      <path d="M37 54h46l-3.4 44q0 4-4.6 4H46q-4.6 0-4.6-4z" fill="#C2410C" stroke="none" />
      <path d="M50 58l1.5 40M60 58v42M70 58l-1.5 40" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={2.5} />
      <path d="M34 34h52l-6 64q0 6-6 6H46q-6 0-6-6z" fill="none" />
      <path d="M86 106h28L100 80z" fill="#EAB308" />
      <path d="M94 98l6-8 6 8" fill="none" strokeWidth={2.5} />
    </Sticker>
  );
}

function FlexArt() {
  // Shopping bag + sparkles
  return (
    <Sticker>
      <path d="M86 44l14 8v54l-14-4z" fill="#E8DCC8" />
      <rect x={26} y={44} width={60} height={58} rx={4} fill="#FAF6EE" />
      <path d="M42 50V38a14 14 0 0 1 28 0v12" fill="none" />
      <circle cx={56} cy={74} r={13} fill="#141413" />
      <RupeeText x={56} y={80} size={17} fill="#FAF6EE" />
      <path d={sparkle(102, 22, 14)} fill="#F9E438" />
      <path d={sparkle(16, 30, 9)} fill="#F9E438" />
      <path d={sparkle(14, 96, 6)} fill="#FAF6EE" />
    </Sticker>
  );
}

function CoasterArt() {
  // Rollercoaster loop with cart
  return (
    <Sticker>
      <path d="M4 110h112" fill="none" stroke="#FFFFFF" strokeWidth={3} />
      <path d="M22 96v14M50 44v66M100 90v20" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={3} />
      <path
        d="M4 100C24 100 30 42 50 42c16 0 12 36 2 36s-12-22 8-26c24-4 26 48 56 48"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={5}
      />
      <g transform="rotate(-8 51 32)">
        <rect x={38} y={22} width={26} height={14} rx={4} fill="#C8FF2E" />
        <circle cx={44} cy={39} r={3.5} fill={INK} />
        <circle cx={58} cy={39} r={3.5} fill={INK} />
      </g>
      <path d={sparkle(102, 20, 10)} fill="#C8FF2E" />
    </Sticker>
  );
}

function TrophyArt() {
  return (
    <Sticker>
      <path d="M38 30H24a12 12 0 0 0 14 22" fill="none" />
      <path d="M82 30h14a12 12 0 0 1-14 22" fill="none" />
      <path d="M36 22h48v24a24 24 0 0 1-48 0z" fill="#FDBA12" />
      <path d="M46 30v14" fill="none" stroke="#FFFFFF" strokeWidth={3} />
      <text x={61} y={54} textAnchor="middle" fontSize={24} fontWeight={900} fill={INK} stroke="none" fontFamily={DISPLAY_FONT}>
        1
      </text>
      <rect x={54} y={70} width={12} height={12} fill="#FDBA12" />
      <rect x={40} y={82} width={40} height={10} rx={2} fill={INK} />
      <rect x={32} y={92} width={56} height={12} rx={2} fill={INK} />
      <path d={sparkle(104, 18, 10)} fill="#FFFFFF" />
      <path d={sparkle(14, 82, 7)} fill="#FFFFFF" />
    </Sticker>
  );
}

function RivalryArt({ summary }: { summary: WrappedSummary }) {
  const total = Math.max(1, summary.rivalry.leftAmount + summary.rivalry.rightAmount);
  const leftPct = summary.rivalry.leftAmount / total;
  const r = 38;
  const c = 2 * Math.PI * r;
  const dashLeft = leftPct * c;
  return (
    <svg
      viewBox="0 0 120 120"
      className="w-full h-full overflow-visible"
      style={{ filter: 'drop-shadow(3px 4px 0 rgba(0,0,0,0.25))' }}
      aria-hidden="true"
    >
      <circle cx={60} cy={60} r={r} fill="none" stroke="#E23744" strokeWidth={20} />
      <circle
        cx={60}
        cy={60}
        r={r}
        fill="none"
        stroke="#FC8019"
        strokeWidth={20}
        strokeDasharray={`${dashLeft} ${c}`}
        transform="rotate(-90 60 60)"
      />
      <circle cx={60} cy={60} r={r + 10} fill="none" stroke={INK} strokeWidth={3} />
      <circle cx={60} cy={60} r={r - 10} fill="#F9F6F0" stroke={INK} strokeWidth={3} />
      <text x={60} y={68} textAnchor="middle" fontSize={22} fontWeight={900} fill={INK} fontFamily={DISPLAY_FONT}>
        VS
      </text>
      <path d={sparkle(108, 14, 9)} fill="#F9E438" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
    </svg>
  );
}

function AutoRickshawArt() {
  return (
    <Sticker>
      <path d="M2 56h12M4 66h9" fill="none" />
      <path d="M2 102h116" fill="none" strokeWidth={2.5} strokeDasharray="8 7" />
      <path d="M22 72V46q0-16 18-16h38q18 0 22 20l4 22z" fill="#F9E438" />
      <path d="M30 70V48q0-9 10-9h18v31z" fill="#E6F2F8" />
      <path d="M66 39h12q12 0 16 14l3 17H66z" fill="#E6F2F8" />
      <path d="M14 72h82q8 0 8 8v8H14z" fill="#16A34A" />
      <circle cx={32} cy={90} r={10} fill={INK} />
      <circle cx={32} cy={90} r={3.5} fill="#E5E7EB" />
      <circle cx={88} cy={90} r={10} fill={INK} />
      <circle cx={88} cy={90} r={3.5} fill="#E5E7EB" />
      <circle cx={103} cy={79} r={3} fill="#FDE68A" />
    </Sticker>
  );
}

function AutoPayArt() {
  return (
    <Sticker>
      <path d="M44 30L34 16M68 30l10-14" fill="none" />
      <rect x={14} y={30} width={78} height={54} rx={9} fill={INK} />
      <rect x={21} y={37} width={64} height={40} rx={4} fill="#DC2626" stroke="none" />
      <path d="M47 48l16 9-16 9z" fill="#FFFFFF" stroke="none" />
      <path d="M40 84l-4 12M66 84l4 12" fill="none" />
      <circle cx={96} cy={90} r={18} fill="#F9E438" />
      <path d="M88 88a8.5 8.5 0 1 1 3 8" fill="none" strokeWidth={3} />
      <path d="M85 83l3 5 5-2" fill="none" strokeWidth={3} />
    </Sticker>
  );
}

function MidnightArt() {
  return (
    <Sticker>
      <path d="M80 12a38 38 0 1 0 30 56 30 30 0 0 1-30-56z" fill="#F8FAFC" />
      <path d={sparkle(22, 20, 8)} fill="#FDE68A" />
      <path d={sparkle(40, 50, 5)} fill="#FDE68A" />
      <path d="M12 92q0-16 20-16t20 16z" fill="#F59E0B" />
      <path d="M12 92h40" fill="none" />
      <rect x={10} y={92} width={44} height={7} rx={3} fill="#7C2D12" />
      <rect x={12} y={99} width={40} height={8} rx={4} fill="#F59E0B" />
      <text x={74} y={102} fontSize={13} fontWeight={800} fill="#7DD3FC" stroke="none" fontFamily={DISPLAY_FONT}>
        z z
      </text>
    </Sticker>
  );
}

function DiscoArt() {
  const cx = 68;
  const cy = 58;
  const r = 30;
  const rows = [-20, -10, 0, 10, 20];
  return (
    <Sticker>
      <path d={`M${cx} 4V${cy - r}`} fill="none" stroke="#F2F7F4" strokeWidth={3} />
      <circle cx={cx} cy={cy} r={r} fill="#D1D5DB" />
      {rows.map((d) => {
        const half = Math.sqrt(r * r - d * d);
        return (
          <path
            key={d}
            d={`M${cx - half} ${cy + d}H${cx + half}`}
            fill="none"
            strokeWidth={2}
            stroke="#6B7280"
          />
        );
      })}
      <ellipse cx={cx} cy={cy} rx={r * 0.38} ry={r} fill="none" strokeWidth={2} stroke="#6B7280" />
      <ellipse cx={cx} cy={cy} rx={r * 0.78} ry={r} fill="none" strokeWidth={2} stroke="#6B7280" />
      <rect x={cx - 15} y={cy - 18} width={8} height={7} fill="#FFFFFF" stroke="none" />
      <rect x={cx + 6} y={cy + 2} width={8} height={7} fill="#A3F738" stroke="none" />
      <rect x={cx - 6} y={cy + 12} width={7} height={6} fill="#FFFFFF" stroke="none" />
      <circle cx={cx} cy={cy} r={r} fill="none" />
      <path d={sparkle(22, 28, 11)} fill="#A3F738" />
      <path d={sparkle(26, 84, 7)} fill="#F2F7F4" />
      <path d={sparkle(108, 100, 8)} fill="#A3F738" />
    </Sticker>
  );
}

function WalletMothArt() {
  return (
    <Sticker>
      <path d="M24 52l6-10h48l6 10" fill="#451A03" />
      <rect x={16} y={52} width={76} height={50} rx={9} fill="#7C2D12" />
      <path d="M16 66h76" fill="none" />
      <rect x={72} y={70} width={26} height={18} rx={5} fill="#D9381E" />
      <circle cx={84} cy={79} r={3} fill={INK} />
      <path d="M42 42q6-10 16-12" fill="none" strokeWidth={2.5} strokeDasharray="4 5" />
      <path d="M62 20q-16-16-20 0q6 10 20 4z" fill="#FAF6EE" />
      <path d="M66 20q16-16 20 0q-6 10-20 4z" fill="#FAF6EE" />
      <ellipse cx={64} cy={22} rx={3} ry={9} fill={INK} />
    </Sticker>
  );
}

function ChatBubblesArt() {
  return (
    <Sticker>
      <path d="M26 56l-6 14 16-12" fill="#F472B6" />
      <rect x={8} y={16} width={68} height={42} rx={14} fill="#F472B6" />
      <text x={42} y={45} textAnchor="middle" fontSize={22} fontWeight={900} fill={INK} stroke="none" fontFamily={DISPLAY_FONT}>
        ₹?
      </text>
      <path d="M96 96l6 14-16-12" fill="#FAF5FF" />
      <rect x={42} y={58} width={72} height={40} rx={14} fill="#FAF5FF" />
      <text x={78} y={83} textAnchor="middle" fontSize={12.5} fontWeight={800} fill={INK} stroke="none" fontFamily={DISPLAY_FONT}>
        kal pakka!
      </text>
    </Sticker>
  );
}

function HeartBandageArt() {
  return (
    <Sticker>
      <path d="M60 104C20 78 10 52 24 34c12-14 30-8 36 4 6-12 24-18 36-4 14 18 4 44-36 70z" fill="#FB7185" />
      <path d="M60 38l-6 16 10 8-8 16" fill="none" />
      <g transform="rotate(-28 60 62)">
        <rect x={38} y={55} width={44} height={15} rx={7.5} fill="#FDE68A" />
        <circle cx={55} cy={62.5} r={1.6} fill={INK} stroke="none" />
        <circle cx={65} cy={62.5} r={1.6} fill={INK} stroke="none" />
      </g>
      <path d="M102 10q9 13 0 20q-9-7 0-20z" fill="#38BDF8" />
    </Sticker>
  );
}

function CrownArt() {
  return (
    <Sticker>
      <path d="M14 84l6-48 22 24 18-34 18 34 22-24 6 48z" fill={INK} />
      <rect x={14} y={84} width={92} height={14} rx={3} fill={INK} />
      <circle cx={20} cy={34} r={6} fill="#FFFFFF" />
      <circle cx={60} cy={24} r={7} fill="#FFFFFF" />
      <circle cx={100} cy={34} r={6} fill="#FFFFFF" />
      <circle cx={42} cy={91} r={3.5} fill="#E04324" stroke="none" />
      <circle cx={60} cy={91} r={3.5} fill="#FFFFFF" stroke="none" />
      <circle cx={78} cy={91} r={3.5} fill="#E04324" stroke="none" />
    </Sticker>
  );
}

function FlameArt() {
  return (
    <Sticker>
      <path
        d="M60 8c10 24 36 34 32 66-3 22-18 32-32 32-18 0-34-12-34-34 0-20 14-28 18-44 8 12 6 24 14 28 4-14-2-32 2-48z"
        fill="#F97316"
      />
      <path
        d="M60 54c6 14 20 20 16 36-2 10-8 14-16 14-10 0-16-6-16-16 0-10 8-14 10-22 4 6 4 12 8 14 2-8-2-18-2-26z"
        fill="#FDE047"
        strokeWidth={3}
      />
      <path d={sparkle(104, 24, 10)} fill="#15803D" />
      <path d={sparkle(14, 40, 7)} fill="#15803D" />
    </Sticker>
  );
}

export function CardSpotArt({ id, summary }: { id: string; summary: WrappedSummary }) {
  switch (id) {
    case '01-hook':
      return <HookArt />;
    case '02-micro':
      return <ChaiArt />;
    case '03-flex':
      return <FlexArt />;
    case '04-monthly':
      return <CoasterArt />;
    case '05-top5':
      return <TrophyArt />;
    case '06-rivalry':
      return <RivalryArt summary={summary} />;
    case '07-commute':
      return <AutoRickshawArt />;
    case '08-autopay':
      return <AutoPayArt />;
    case '09-midnight':
      return <MidnightArt />;
    case '10-weekend':
      return <DiscoArt />;
    case '11-payday':
      return <WalletMothArt />;
    case '12-friends':
      return <ChatBubblesArt />;
    case '13-guilt':
      return <HeartBandageArt />;
    case '14-verdict':
      return <CrownArt />;
    case '15-streak':
      return <FlameArt />;
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Tonal backdrop geometry (low-contrast, never competes with text)     */
/* ------------------------------------------------------------------ */

const NIGHT_STARS: Array<[number, number, number, number]> = [
  [28, 160, 1.6, 0.6], [92, 210, 1.2, 0.45], [150, 120, 1.4, 0.5], [210, 230, 1.1, 0.4],
  [300, 180, 1.8, 0.65], [330, 260, 1.2, 0.45], [40, 300, 1.3, 0.4], [250, 320, 1.5, 0.5],
  [320, 400, 1.2, 0.35], [18, 460, 1.4, 0.4], [120, 520, 1.1, 0.35], [200, 580, 1.6, 0.4],
  [340, 560, 1.3, 0.35], [70, 600, 1.2, 0.3], [270, 470, 1.1, 0.3], [180, 60, 1.3, 0.45],
];

function Backdrop({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 360 640"
      width={360}
      height={640}
      className="pointer-events-none absolute inset-0 z-[1]"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function sunburst(cx: number, cy: number, fromDeg: number, toDeg: number, step: number, half: number, color: string) {
  const out: ReactNode[] = [];
  const R = 900;
  for (let a = fromDeg; a <= toDeg; a += step) {
    const a1 = ((a - half) * Math.PI) / 180;
    const a2 = ((a + half) * Math.PI) / 180;
    out.push(
      <polygon
        key={a}
        points={`${cx},${cy} ${cx + R * Math.cos(a1)},${cy + R * Math.sin(a1)} ${cx + R * Math.cos(a2)},${cy + R * Math.sin(a2)}`}
        fill={color}
      />
    );
  }
  return out;
}

export function CardDecor({ id }: { id: string }) {
  switch (id) {
    case '01-hook':
      return (
        <Backdrop>
          <circle cx={340} cy={620} r={230} fill="rgba(255,255,255,0.06)" />
          <circle cx={340} cy={620} r={150} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={28} />
          <circle cx={-30} cy={120} r={90} fill="rgba(0,0,0,0.12)" />
        </Backdrop>
      );
    case '02-micro':
      return (
        <Backdrop>
          <circle cx={360} cy={0} r={170} fill="#ECE1CD" />
          <path d="M-20 590 C 60 540, 120 640, 200 590 S 330 540, 390 600" fill="none" stroke="#EBDFC9" strokeWidth={22} strokeLinecap="round" />
        </Backdrop>
      );
    case '03-flex':
      return <Backdrop>{sunburst(360, 0, 90, 180, 10, 3.2, '#D43B1D')}</Backdrop>;
    case '04-monthly':
      return (
        <Backdrop>
          <path d="M0 480 C 90 420, 190 540, 360 450 L360 640 L0 640 Z" fill="#2253FF" />
          <path d="M0 560 C 110 520, 200 610, 360 540 L360 640 L0 640 Z" fill="#2A5CFF" />
        </Backdrop>
      );
    case '05-top5':
      return (
        <Backdrop>
          {Array.from({ length: 18 }).map((_, k) => {
            const x = (k - 6) * 44;
            return <line key={k} x1={x} y1={640} x2={x + 640} y2={0} stroke="#BEF423" strokeWidth={14} />;
          })}
        </Backdrop>
      );
    case '06-rivalry':
      return (
        <Backdrop>
          <circle cx={0} cy={640} r={240} fill="#174556" />
          <circle cx={0} cy={640} r={150} fill="#1B4F62" />
        </Backdrop>
      );
    case '07-commute':
      return (
        <Backdrop>
          <circle cx={380} cy={580} r={210} fill="#D6E9F3" />
          <path d="M-10 610 C 120 530, 220 650, 380 560" fill="none" stroke="#FFFFFF" strokeWidth={6} strokeDasharray="18 14" strokeLinecap="round" />
        </Backdrop>
      );
    case '08-autopay': {
      const dots: ReactNode[] = [];
      for (let row = 0; row < 12; row++) {
        for (let col = 0; col < 10; col++) {
          const x = 180 + col * 20;
          const y = 420 + row * 20;
          const dist = Math.hypot(x - 380, y - 660) / 300;
          const r = Math.max(0, 6.5 * (1 - dist));
          if (r > 0.6) dots.push(<circle key={`${row}-${col}`} cx={x} cy={y} r={r} fill="#DCD6C9" />);
        }
      }
      return <Backdrop>{dots}</Backdrop>;
    }
    case '09-midnight':
      return (
        <Backdrop>
          {NIGHT_STARS.map(([x, y, r, o], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#FFFFFF" opacity={o} />
          ))}
          <path d="M0 640 V600 h30 v-30 h26 v40 h22 v-60 h34 v50 h24 v-24 h30 v44 h28 v-70 h36 v60 h26 v-36 h30 v28 h28 v-48 h46 V640 Z" fill="#131E38" />
        </Backdrop>
      );
    case '10-weekend':
      return (
        <Backdrop>
          {[310, 235, 160].map((r) => (
            <circle key={r} cx={180} cy={700} r={r} fill="none" stroke="#12352A" strokeWidth={26} />
          ))}
        </Backdrop>
      );
    case '11-payday':
      return (
        <Backdrop>
          <polygon points="0,520 120,468 92,540 262,478 232,560 360,500 360,640 0,640" fill="#F0D61B" />
        </Backdrop>
      );
    case '12-friends':
      return (
        <Backdrop>
          {[270, 195, 120].map((r) => (
            <circle key={r} cx={360} cy={640} r={r} fill="none" stroke="#311549" strokeWidth={22} />
          ))}
        </Backdrop>
      );
    case '13-guilt':
      return (
        <Backdrop>
          <circle cx={-40} cy={580} r={210} fill="#4A0F26" />
          <circle cx={330} cy={150} r={60} fill="#470E24" />
        </Backdrop>
      );
    case '14-verdict':
      return (
        <Backdrop>
          <circle cx={360} cy={640} r={180} fill="rgba(200,255,46,0.05)" />
        </Backdrop>
      );
    case '15-streak':
      return (
        <Backdrop>
          <circle cx={360} cy={640} r={230} fill="#CAF6D9" />
          <circle cx={-10} cy={330} r={70} fill="#CFF8DD" />
        </Backdrop>
      );
    default:
      return null;
  }
}
