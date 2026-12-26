import type { WrappedSummary } from '../types/wrapped';
import { formatINRCompact, maskName } from '../components/cards/formatters';

export interface CardMeme {
  id: string;
  emoji: string;
  template: string;
  caption: string;
}

export interface MemeOpts {
  hideAmounts: boolean;
  hideNames: boolean;
  roastLevel: 'gentle' | 'savage';
}

export function getMemeForCard(
  cardId: string,
  summary: WrappedSummary,
  opts: MemeOpts
): CardMeme | null {
  const { hideAmounts, hideNames, roastLevel } = opts;
  const savage = roastLevel === 'savage';

  switch (cardId) {
    case '02-micro': {
      if (summary.totals.microSpendTotal >= 5000) {
        return {
          id: 'goa-chai',
          emoji: '☕→✈️',
          template: 'Chai-to-Goa Math',
          caption: savage
            ? hideAmounts
              ? 'Innocent ₹20 taps quietly funded a Goa trip.'
              : `${formatINRCompact(summary.totals.microSpendTotal)} in tiny taps = 1 Goa trip.`
            : 'Small daily joys add up fast across the year.',
        };
      }
      return {
        id: 'chhote-kharche',
        emoji: '💸',
        template: 'Chhote Kharche',
        caption: savage
          ? 'No big bill hurt you — 100 samosas did.'
          : `${summary.totals.microSpendCount} quick taps under ₹100.`,
      };
    }

    case '03-flex': {
      return {
        id: 'binod-flex',
        emoji: '🧾🔥',
        template: 'Dekh Raha Hai Binod?',
        caption: savage
          ? hideAmounts
            ? 'Direct UPI flex — zero EMI energy.'
            : `${formatINRCompact(summary.habits.biggestSingleSpend.amount)} in one fearless PIN.`
          : 'One headline moment on your ledger.',
      };
    }

    case '06-rivalry': {
      const quickComHeavy =
        summary.rivalry.title.toLowerCase().includes('blinkit') ||
        summary.rivalry.title.toLowerCase().includes('zepto');
      return quickComHeavy
        ? {
            id: 'dhaniya-emergency',
            emoji: '🛵💨',
            template: '10-Min Dhaniya Emergency',
            caption: savage
              ? 'Why walk 200m when surge fee exists?'
              : 'Quick-commerce saved dozens of errands.',
          }
        : {
            id: 'decorative-kitchen',
            emoji: '🍱',
            template: 'Kitchen Is Decorative',
            caption: savage
              ? 'Delivery riders know your gate code by heart.'
              : `${summary.rivalry.combinedCount} effortless doorstep meals.`,
          };
    }

    case '07-commute': {
      return {
        id: 'meter-nahi',
        emoji: '🛺🗺️',
        template: 'Meter Nahi Chalega',
        caption: savage
          ? `${summary.commute.rideCount} rides — surge pricing owns you.`
          : `Moved ~${summary.commute.estimatedKm.toLocaleString('en-IN')} km locally.`,
      };
    }

    case '08-autopay': {
      return {
        id: 'autopay-cut',
        emoji: '📺💀',
        template: 'AutoPay Ne Kaat Diya',
        caption: savage
          ? 'Free trial ended in 2024. Debit still active.'
          : `${summary.subscriptions.length} recurring mandates tracked.`,
      };
    }

    case '09-midnight': {
      return {
        id: 'kal-se-diet',
        emoji: '🌙🍔',
        template: 'Kal Se Diet Pakka',
        caption: savage
          ? `${summary.habits.lateNightCount} post-11 PM cravings approved.`
          : 'Your late-night snack era, decoded.',
      };
    }

    case '10-weekend': {
      return {
        id: 'monk-to-ambani',
        emoji: '🧘→🕺',
        template: 'Fri 7 PM Plot Twist',
        caption: savage
          ? 'Mon–Thu monk. Fri–Sun Ambani energy.'
          : `Weekend multiplier: ${summary.weekendSplit.weekendDailyMultiplier.toFixed(1)}× daily.`,
      };
    }

    case '11-payday': {
      return {
        id: 'ambani-to-maggi',
        emoji: '🤑→🍜',
        template: '1st vs 25th of Month',
        caption: savage
          ? `Day 1 rich → Day 25 Maggi (${summary.paydayDrop.dropMultiplier.toFixed(1)}× drop).`
          : 'Classic payday sprint-to-budget cadence.',
      };
    }

    case '12-friends': {
      const circle = summary.friends.circle ?? [];
      const banker = circle.find((m) => m.role === 'banker');
      const payer = circle.find((m) => m.role === 'always-paying');
      const ride = circle.find((m) => m.role === 'ride-or-die');
      const top = summary.friends.topPaid[0];
      if (savage && payer) {
        const label = maskName(payer.name, hideNames);
        return {
          id: 'human-atm',
          emoji: '🤝💸',
          template: 'Group Trip Ka Human ATM',
          caption: hideAmounts
            ? `${label} still owes you a "GPay tonight".`
            : `${formatINRCompact(payer.sentAmount)} to ${label}, ${formatINRCompact(payer.receivedAmount)} back.`,
        };
      }
      if (banker) {
        const label = maskName(banker.name, hideNames);
        return {
          id: 'human-atm',
          emoji: '🏦',
          template: 'Bank of Dost',
          caption: hideAmounts
            ? `${label} keeps the lights on, ${banker.receivedCount}× this year.`
            : `${label} has fronted you ${formatINRCompact(banker.receivedAmount)}.`,
        };
      }
      const label = ride ? maskName(ride.name, hideNames) : top ? maskName(top.name, hideNames) : 'the squad';
      return {
        id: 'human-atm',
        emoji: '🤝💸',
        template: 'Group Trip Ka Human ATM',
        caption: ride
          ? `${ride.interactions} payments with ${label} across ${ride.activeMonths} months.`
          : `Shared splits across ${summary.friends.uniqueFriends} contacts.`,
      };
    }

    case '13-guilt': {
      return {
        id: 'dil-maange-more',
        emoji: '💀📉',
        template: 'Dil vs Bank Balance',
        caption: savage
          ? `${Math.round(summary.guiltBreakdown.regretPct)}% impulse — bank app cried.`
          : `${Math.round(summary.guiltBreakdown.essentialPct)}% went to essentials.`,
      };
    }

    case '15-streak': {
      return {
        id: 'commit-graph',
        emoji: '🔥📱',
        template: 'UPI > GitHub Streaks',
        caption: savage
          ? `${summary.velocity.longestSpendStreakDays}-day swipe streak unlocked.`
          : `${summary.velocity.zeroSpendDays} restful no-spend days.`,
      };
    }

    default:
      return null;
  }
}
