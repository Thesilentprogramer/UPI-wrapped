import type { ReactNode } from 'react';
import type { WrappedSummary } from '../../types/wrapped';
import { formatINRCompact } from './formatters';

/**
 * Original flat-vector "meme panels" for the Final Verdict card. Drawn inline
 * (no external or third-party meme images) so the 1080x1920 PNG export stays
 * crisp, offline and free of anyone else's artwork.
 */

const INK = '#101210';

export type MemeSceneId =
  | 'midnight-feast'
  | 'delivery-avalanche'
  | 'card-tower'
  | 'wallet-moth'
  | 'group-split'
  | 'money-plant'
  | 'chai-empire'
  | 'shopping-haul';

export interface MemeScene {
  id: MemeSceneId;
  topText: string;
  bottomText: string;
  bgHex: string;
  inkHex: string;
}

function Panel({ children, bg }: { children: ReactNode; bg: string }) {
  return (
    <svg
      viewBox="0 0 300 170"
      preserveAspectRatio="xMidYMid meet"
      className="block w-full h-full"
      aria-hidden="true"
    >
      <rect width="300" height="170" fill={bg} />
      <g stroke={INK} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        {children}
      </g>
    </svg>
  );
}

function MidnightFeast() {
  return (
    <Panel bg="#1B2A4A">
      <circle cx={248} cy={34} r={16} fill="#F9E438" stroke="none" />
      <path d="M252 22a16 16 0 1 0 0 24 14 14 0 0 1 0-24Z" fill="#1B2A4A" stroke="none" />
      {[40, 80, 120, 200].map((x, i) => (
        <circle key={x} cx={x} cy={18 + (i % 3) * 9} r={1.8} fill="#FAF5FF" stroke="none" />
      ))}
      {/* bed */}
      <rect x={30} y={104} width={210} height={40} rx={7} fill="#3B4F7D" />
      <rect x={30} y={96} width={70} height={22} rx={9} fill="#FAF5FF" />
      {/* person under duvet */}
      <path d="M104 118c22-26 60-30 86-10l22 14H104Z" fill="#C9B3FF" />
      <circle cx={100} cy={96} r={15} fill="#F2C9A0" />
      <path d="M86 92c2-12 26-14 28 0" fill={INK} stroke="none" />
      {/* glowing phone */}
      <rect x={126} y={78} width={26} height={38} rx={4} fill="#C8FF2E" />
      <path d="M139 70 126 54M139 70l20-14M139 70l-2-20" stroke="#C8FF2E" strokeWidth={2} />
      {/* food boxes */}
      <rect x={196} y={118} width={34} height={26} rx={3} fill="#E04324" />
      <path d="M196 126h34" />
      <rect x={236} y={126} width={26} height={18} rx={3} fill="#FC8019" />
    </Panel>
  );
}

function DeliveryAvalanche() {
  return (
    <Panel bg="#0E3A33">
      {/* doorway */}
      <rect x={28} y={26} width={88} height={118} rx={5} fill="#175146" />
      <circle cx={104} cy={88} r={4} fill="#F9E438" stroke="none" />
      {/* person peeking */}
      <circle cx={70} cy={70} r={16} fill="#F2C9A0" />
      <path d="M54 66c4-14 28-16 32 0" fill={INK} stroke="none" />
      <path d="M48 144c0-22 10-34 22-34s22 12 22 34Z" fill="#38BDF8" />
      {/* bag avalanche */}
      {[
        { x: 132, y: 100, w: 42, h: 44, c: '#FC8019' },
        { x: 180, y: 86, w: 38, h: 58, c: '#E23744' },
        { x: 224, y: 104, w: 44, h: 40, c: '#C8FF2E' },
        { x: 156, y: 56, w: 36, h: 34, c: '#F9E438' },
        { x: 200, y: 36, w: 32, h: 30, c: '#38BDF8' },
      ].map((b) => (
        <g key={`${b.x}-${b.y}`}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={4} fill={b.c} />
          <path d={`M${b.x + b.w * 0.3} ${b.y} v-8 a${b.w * 0.2} ${b.w * 0.2} 0 0 1 ${b.w * 0.4} 0 v8`} fill="none" />
        </g>
      ))}
    </Panel>
  );
}

function CardTower() {
  return (
    <Panel bg="#2A1B3D">
      {[
        { y: 128, c: '#E04324', dx: 0 },
        { y: 106, c: '#F9E438', dx: 6 },
        { y: 84, c: '#38BDF8', dx: -5 },
        { y: 62, c: '#C8FF2E', dx: 10 },
        { y: 40, c: '#FB7185', dx: -8 },
      ].map((c, i) => (
        <g key={c.y} transform={`rotate(${c.dx * 0.5} 150 ${c.y + 10}) translate(${c.dx} 0)`}>
          <rect x={92} y={c.y} width={116} height={20} rx={4} fill={c.c} />
          <rect x={99} y={c.y + 6} width={16} height={8} rx={2} fill={INK} stroke="none" opacity={0.5} />
          {i === 4 && <circle cx={198} cy={c.y + 10} r={3} fill={INK} stroke="none" />}
        </g>
      ))}
      <path d="M232 36c10 6 14 16 10 26" fill="none" strokeDasharray="4 5" />
      <circle cx={246} cy={30} r={9} fill="#FAF5FF" />
      <text x={246} y={34} textAnchor="middle" fontSize={11} fontWeight={900} fill={INK} stroke="none">
        !
      </text>
    </Panel>
  );
}

function WalletMoth() {
  return (
    <Panel bg="#3B2D0A">
      <rect x={70} y={74} width={150} height={74} rx={10} fill="#8B5A2B" />
      <path d="M70 96h150" />
      <rect x={168} y={104} width={34} height={22} rx={5} fill="#F9E438" />
      {/* moth */}
      <g transform="translate(150 44)">
        <ellipse cx={0} cy={0} rx={5} ry={14} fill="#D6D3CE" />
        <path d="M-4-8c-24-18-38-6-26 12 8 12 20 12 26 2Z" fill="#E7E4DD" />
        <path d="M4-8c24-18 38-6 26 12-8 12-20 12-26 2Z" fill="#E7E4DD" />
        <path d="M-2-14-10-24M2-14l8-10" />
      </g>
      <path d="M118 74c0-10 8-16 16-12" fill="none" strokeDasharray="3 5" />
      <circle cx={96} cy={60} r={3} fill="#FAF5FF" stroke="none" />
      <circle cx={214} cy={54} r={2.5} fill="#FAF5FF" stroke="none" />
    </Panel>
  );
}

function GroupSplit() {
  const people = [
    { x: 70, c: '#38BDF8' },
    { x: 150, c: '#C8FF2E' },
    { x: 230, c: '#FB7185' },
  ];
  return (
    <Panel bg="#261036">
      {people.map((p, i) => (
        <g key={p.x}>
          <circle cx={p.x} cy={56} r={17} fill="#F2C9A0" />
          <path d={`M${p.x - 17} 52c4-15 30-17 34 0`} fill={INK} stroke="none" />
          <path d={`M${p.x - 24} 148c0-26 11-40 24-40s24 14 24 40Z`} fill={p.c} />
          {i !== 1 && (
            <text x={p.x} y={104} textAnchor="middle" fontSize={15} fontWeight={900} fill={INK} stroke="none">
              ?
            </text>
          )}
        </g>
      ))}
      {/* the one holding the bill */}
      <rect x={128} y={92} width={44} height={30} rx={3} fill="#FAF5FF" />
      <path d="M134 100h32M134 108h22" strokeWidth={2.5} />
    </Panel>
  );
}

function MoneyPlant() {
  return (
    <Panel bg="#0B2E1C">
      <path d="M150 140V74" strokeWidth={4} />
      {[
        { x: 112, y: 66, r: 17 },
        { x: 188, y: 60, r: 19 },
        { x: 150, y: 38, r: 21 },
      ].map((c) => (
        <g key={c.x}>
          <circle cx={c.x} cy={c.y} r={c.r} fill="#F9E438" />
          <text x={c.x} y={c.y + 6} textAnchor="middle" fontSize={c.r} fontWeight={900} fill="#6B4F05" stroke="none">
            ₹
          </text>
        </g>
      ))}
      <path d="M150 96c-18-4-26-14-26-14M150 82c16-4 22-12 22-12" fill="none" />
      <path d="M112 140h76l-10 26h-56Z" fill="#C2410C" />
      <path d="M106 132h88v10h-88Z" fill="#EA580C" />
    </Panel>
  );
}

function ChaiEmpire() {
  const cups = [
    { x: 66, y: 110 },
    { x: 114, y: 110 },
    { x: 162, y: 110 },
    { x: 210, y: 110 },
    { x: 90, y: 62 },
    { x: 138, y: 62 },
    { x: 186, y: 62 },
  ];
  return (
    <Panel bg="#F5EFE4">
      {cups.map((c) => (
        <g key={`${c.x}-${c.y}`}>
          <path d={`M${c.x} ${c.y}h34l-5 38h-24Z`} fill="#D97706" />
          <rect x={c.x} y={c.y - 5} width={34} height={7} rx={3} fill="#FDE68A" />
          <path d={`M${c.x + 10} ${c.y - 12}c-4-8 6-10 2-18`} fill="none" strokeWidth={2.5} />
        </g>
      ))}
      <text x={246} y={44} textAnchor="middle" fontSize={26} fontWeight={900} fill="#92400E" stroke="none">
        ₹
      </text>
    </Panel>
  );
}

function ShoppingHaul() {
  return (
    <Panel bg="#15303F">
      <circle cx={92} cy={50} r={18} fill="#F2C9A0" />
      <path d="M74 46c4-16 32-18 36 0" fill={INK} stroke="none" />
      <path d="M62 148c0-30 13-46 30-46s30 16 30 46Z" fill="#F472B6" />
      {[
        { x: 140, y: 84, w: 44, h: 60, c: '#F9E438' },
        { x: 190, y: 96, w: 38, h: 48, c: '#C8FF2E' },
        { x: 234, y: 76, w: 40, h: 68, c: '#38BDF8' },
      ].map((b) => (
        <g key={b.x}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={4} fill={b.c} />
          <path d={`M${b.x + b.w * 0.28} ${b.y}v-10a${b.w * 0.22} ${b.w * 0.22} 0 0 1 ${b.w * 0.44} 0v10`} fill="none" />
        </g>
      ))}
      <path d="M126 112c6-6 10-6 14 0" fill="none" />
    </Panel>
  );
}

const SCENES: Record<MemeSceneId, () => ReactNode> = {
  'midnight-feast': MidnightFeast,
  'delivery-avalanche': DeliveryAvalanche,
  'card-tower': CardTower,
  'wallet-moth': WalletMoth,
  'group-split': GroupSplit,
  'money-plant': MoneyPlant,
  'chai-empire': ChaiEmpire,
  'shopping-haul': ShoppingHaul,
};

const SCENE_BG: Record<MemeSceneId, string> = {
  'midnight-feast': '#1B2A4A',
  'delivery-avalanche': '#0E3A33',
  'card-tower': '#2A1B3D',
  'wallet-moth': '#3B2D0A',
  'group-split': '#261036',
  'money-plant': '#0B2E1C',
  'chai-empire': '#F5EFE4',
  'shopping-haul': '#15303F',
};

/**
 * Picks the panel from the loudest signal in the year, so two people with the
 * same archetype still get the scene their own spending earned.
 */
export function getMemeScene(s: WrappedSummary, hideAmounts: boolean): MemeScene {
  const spend = Math.max(1, s.totals.trueSpend);
  const money = (v: number) => (hideAmounts ? '' : formatINRCompact(v));
  const catShare = (name: string) => (s.categories.find((c) => c.category === name)?.amount ?? 0) / spend;

  const lateNight = s.habits.lateNightCount;
  const quickCom = catShare('Groceries & Quick-Com') + catShare('Food Delivery');
  const subs = s.totalAnnualSubscriptions / spend;
  const p2p = catShare('Friends & P2P');
  const invest = catShare('Investments');
  const shopping = catShare('Shopping');
  const micro = s.totals.microSpendCount;
  const drop = s.paydayDrop.dropMultiplier;

  const candidates: Array<{ id: MemeSceneId; score: number; top: string; bottom: string }> = [
    {
      id: 'midnight-feast',
      score: lateNight / 40,
      top: 'Willpower: clocks out 10:59 pm',
      bottom: hideAmounts ? `${lateNight} after-dark orders` : `${lateNight} orders · ${money(s.habits.lateNightSpend)} after 11 pm`,
    },
    {
      id: 'delivery-avalanche',
      score: quickCom * 3.2,
      top: 'Your kitchen: purely decorative',
      bottom: `${s.rivalry.combinedCount} deliveries${hideAmounts ? '' : ` · ${money(s.rivalry.combinedAmount)}`}`,
    },
    {
      id: 'card-tower',
      score: subs * 6,
      top: 'That 7-day free trial in 2024',
      bottom: `${s.subscriptions.length} mandates${hideAmounts ? '' : ` · ${money(s.totalAnnualSubscriptions)}/yr`}`,
    },
    {
      id: 'wallet-moth',
      score: Math.max(0, drop - 2) / 4,
      top: 'Day 1 Ambani · Day 25 Maggi',
      bottom: `${drop.toFixed(1)}x spending drop by month end`,
    },
    {
      id: 'group-split',
      score: p2p * 3,
      top: '"I’ll GPay you tonight"',
      bottom: `${s.friends.circle.length} people${hideAmounts ? '' : ` · ${money(s.friends.totalP2POut)} sent`}`,
    },
    {
      id: 'money-plant',
      score: invest * 3.4,
      top: 'Boring money, loud results',
      bottom: hideAmounts ? 'Investing beat impulse' : `${money((s.categories.find((c) => c.category === 'Investments')?.amount ?? 0))} invested`,
    },
    {
      id: 'chai-empire',
      score: micro / 220,
      top: 'No single bill broke you',
      bottom: `${micro} tiny taps${hideAmounts ? '' : ` · ${money(s.totals.microSpendTotal)}`}`,
    },
    {
      id: 'shopping-haul',
      score: shopping * 3,
      top: 'Cart said no. You said yes.',
      bottom: hideAmounts ? 'Shopping led the year' : `${money(s.categories.find((c) => c.category === 'Shopping')?.amount ?? 0)} on shopping`,
    },
  ];

  const best = candidates.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))[0];
  const bg = SCENE_BG[best.id];
  return {
    id: best.id,
    topText: best.top,
    bottomText: best.bottom,
    bgHex: bg,
    inkHex: best.id === 'chai-empire' ? '#141413' : '#FAF5FF',
  };
}

export function MemePanel({ scene }: { scene: MemeScene }) {
  const Scene = SCENES[scene.id];
  return (
    <figure className="flex w-full min-h-0 flex-1 flex-col overflow-hidden rounded-xl border-2 border-[#101210] bg-white">
      <figcaption className="bg-[#101210] px-2.5 py-1.5 text-center text-[11px] font-black uppercase tracking-[0.03em] leading-tight text-white">
        {scene.topText}
      </figcaption>
      {/* Letterbox in the scene's own colour so the art never crops or stretches. */}
      <div style={{ backgroundColor: scene.bgHex }} className="relative flex min-h-0 flex-1 items-center">
        <Scene />
      </div>
      <figcaption className="bg-[#101210] px-2.5 py-1.5 text-center text-[11px] font-black uppercase tracking-[0.03em] leading-tight text-[#C8FF2E]">
        {scene.bottomText}
      </figcaption>
    </figure>
  );
}
