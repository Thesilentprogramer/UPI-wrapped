export interface PersonaInput {
  trueSpend: number;
  foodSharePct: number;
  quickComSharePct: number;
  microSpendCount: number;
  microSpendTotal: number;
  lateNightCount: number;
  p2pSharePct: number;
  investSharePct: number;
  subscriptionAnnual: number;
  weekendSharePct: number;
  regretPct: number;
}

export interface PersonaResult {
  id: string;
  title: string;
  badge: string;
  roastLine: string;
  traits: string[];
}

export function classifyPersona(input: PersonaInput): PersonaResult {
  if (input.lateNightCount >= 18 && input.foodSharePct >= 14) {
    return {
      id: 'late-night-food-monarch',
      title: 'Midnight Biryani Monarch',
      badge: 'TOP 4% NIGHT OWL',
      roastLine:
        'Your kitchen sleeps at 9 PM. Your UPI PIN wakes up at 12:45 AM with strong cravings and zero remorse.',
      traits: ['After-Hours Spender', 'Delivery Regular', 'Low-Friction PIN'],
    };
  }

  if (input.microSpendCount >= 110 || (input.microSpendTotal > 6500 && input.microSpendCount >= 75)) {
    return {
      id: 'chai-industrialist',
      title: 'The ₹40 Chai Industrialist',
      badge: 'HIGH-FREQUENCY TAPPER',
      roastLine:
        'No single bill broke your budget. It was death by a thousand innocent QR scans for tea, autos, and samosas.',
      traits: ['QR Speedrunner', 'Micro-Spend Pro', 'Cashless Purist'],
    };
  }

  if (input.quickComSharePct >= 14) {
    return {
      id: 'quick-com-speedrunner',
      title: '10-Minute Logistics CEO',
      badge: 'ZERO-WAIT HOUSEHOLD',
      roastLine:
        'Why walk 200 meters when a rider can deliver one packet of coriander, two limes, and a cold coffee in 9 minutes?',
      traits: ['Instant Gratification', 'Bulk? Never.', 'Doorbell Regular'],
    };
  }

  if (input.investSharePct >= 20) {
    return {
      id: 'quiet-compounder',
      title: 'The Quiet Compounder',
      badge: 'SIP DISCIPLINED',
      roastLine:
        'You treat UPI like a wealth pipeline first and a snack dispenser second. Your future self is mildly impressed.',
      traits: ['Long-Horizon', 'Low Regret', 'Steady Ledger'],
    };
  }

  if (input.p2pSharePct >= 28) {
    return {
      id: 'split-bill-treasurer',
      title: 'The Group-Trip Treasurer',
      badge: 'HUMAN ESCROW ACCOUNT',
      roastLine:
        'Half your friends owe you dinner money, and the other half think "I will GPay you tonight" is a legal contract.',
      traits: ['Always Pays First', 'P2P Heavy', 'Chases Splits'],
    };
  }

  if (input.subscriptionAnnual >= 24000) {
    return {
      id: 'autopay-collector',
      title: 'The AutoPay Collector',
      badge: 'MANDATE ENTHUSIAST',
      roastLine:
        'You forgot three of these renewals exist, yet they politely withdraw rent from your account every single month.',
      traits: ['Recurring Spender', 'Trial Forgetful', 'All-Access Pass'],
    };
  }

  if (input.weekendSharePct >= 42 || input.regretPct >= 28) {
    return {
      id: 'weekend-splurger',
      title: 'The Weekend Plot Twist',
      badge: 'FRI–SUN CATALYST',
      roastLine:
        'Monday-to-Thursday you live like a monk. Friday 7 PM hits and suddenly you are funding the entire hospitality sector.',
      traits: ['Weekend Surge', 'Vibe-Based Budgeting', 'Zero Regrets (Mostly)'],
    };
  }

  return {
    id: 'balanced-ledger',
    title: 'The Balanced Operator',
    badge: 'RARELY UNHINGED',
    roastLine:
      'Disciplined enough to sleep well at night, chaotic enough to still keep Swiggy One profitable.',
    traits: ['Measured Spend', 'Healthy Cadence', 'Solid Signal'],
  };
}
