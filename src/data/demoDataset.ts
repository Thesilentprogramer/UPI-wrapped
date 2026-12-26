import type { Category, StatementSource, TransactionRecord } from '../types/wrapped';

// Deterministic Mulberry32 PRNG so demo numbers stay identical across reloads
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeUtr(rng: () => number, idx: number): string {
  const prefix = 510000 + Math.floor(rng() * 89000);
  const suffix = String(100000 + ((idx * 7919) % 899999)).padStart(6, '0');
  return `${prefix}${suffix}`;
}

export function generateDemoTransactions(): TransactionRecord[] {
  const rng = mulberry32(20261226);
  const txs: TransactionRecord[] = [];
  let seq = 1;

  const push = (
    month: number,
    day: number,
    hour: number,
    minute: number,
    cleanMerchant: string,
    category: Category,
    amount: number,
    type: 'DEBIT' | 'CREDIT' = 'DEBIT',
    opts?: {
      source?: StatementSource;
      sourceFile?: string;
      isSelfTransfer?: boolean;
      isRecurring?: boolean;
      utr?: string;
    }
  ) => {
    const safeDay = Math.min(day, month === 1 ? 28 : [3, 5, 8, 10].includes(month) ? 30 : 31);
    const dt = new Date(2026, month, safeDay, hour, minute, 0);
    const utr = opts?.utr || makeUtr(rng, seq);
    txs.push({
      id: `demo_${seq++}`,
      utr,
      date: dt.toISOString(),
      hasTime: true,
      rawDescription: `${type === 'DEBIT' ? 'Paid to' : 'Received from'} ${cleanMerchant}`,
      cleanMerchant,
      vpa: `${cleanMerchant.toLowerCase().replace(/[^a-z0-9]/g, '')}@okaxis`,
      amount: Math.round(amount),
      type,
      category,
      source: opts?.source || 'phonepe',
      sourceFile: opts?.sourceFile || 'PhonePe_2026.pdf',
      isSelfTransfer: Boolean(opts?.isSelfTransfer),
      isRecurring: Boolean(opts?.isRecurring),
    });
  };

  // Monthly recurring bills, rent, SIP, subscriptions & salary inflow
  for (let m = 0; m < 12; m++) {
    push(m, 1, 9, 45, 'Employer Salary', 'Local & Misc', 112000, 'CREDIT', {
      source: 'bank_csv',
      sourceFile: 'HDFC_2026.csv',
    });
    push(m, 3, 10, 12, 'Rent & Maintenance', 'Bills & Utilities', 24000, 'DEBIT', {
      isRecurring: true,
    });
    push(m, 5, 11, 5, 'Zerodha', 'Investments', 15000, 'DEBIT', {
      isRecurring: true,
    });
    push(m, 7, 18, 22, 'Netflix', 'Subscriptions', 649, 'DEBIT', { isRecurring: true });
    push(m, 11, 8, 15, 'Spotify', 'Subscriptions', 119, 'DEBIT', { isRecurring: true });
    push(m, 14, 13, 30, 'Apple One / iCloud', 'Subscriptions', 195, 'DEBIT', { isRecurring: true });
    push(m, 16, 17, 4, 'Broadband / Fiber', 'Bills & Utilities', 999, 'DEBIT', { isRecurring: true });
    push(m, 18, 9, 55, 'Cult.fit / Gym', 'Subscriptions', 1499, 'DEBIT', { isRecurring: true });
    push(m, 21, 14, 10, 'Electricity Bill', 'Bills & Utilities', 1420 + Math.floor(rng() * 880));
    push(m, 23, 19, 0, 'Airtel', 'Bills & Utilities', 599, 'DEBIT', { isRecurring: true });

    // Food delivery (Swiggy vs Zomato rivalry with plenty of late-night orders!)
    const swiggyOrders = 5 + Math.floor(rng() * 4);
    for (let i = 0; i < swiggyOrders; i++) {
      const isLate = rng() < 0.36;
      const hour = isLate ? (rng() < 0.5 ? 23 : Math.floor(rng() * 2)) : 12 + Math.floor(rng() * 9);
      push(m, 1 + Math.floor(rng() * 27), hour, Math.floor(rng() * 59), 'Swiggy', 'Food Delivery', 240 + Math.floor(rng() * 490));
    }

    const zomatoOrders = 3 + Math.floor(rng() * 4);
    for (let i = 0; i < zomatoOrders; i++) {
      const isLate = rng() < 0.38;
      const hour = isLate ? (rng() < 0.55 ? 23 : Math.floor(rng() * 3)) : 13 + Math.floor(rng() * 8);
      push(m, 1 + Math.floor(rng() * 27), hour, Math.floor(rng() * 59), 'Zomato', 'Food Delivery', 290 + Math.floor(rng() * 580));
    }

    // Quick-commerce groceries
    for (let i = 0; i < 4; i++) {
      push(
        m,
        2 + Math.floor(rng() * 26),
        8 + Math.floor(rng() * 14),
        Math.floor(rng() * 59),
        rng() < 0.58 ? 'Blinkit' : 'Zepto',
        'Groceries & Quick-Com',
        210 + Math.floor(rng() * 540)
      );
    }

    // Commute & autos
    for (let i = 0; i < 6; i++) {
      const merchant = rng() < 0.45 ? 'Rapido' : rng() < 0.78 ? 'Uber' : 'Metro Rail';
      const amt = merchant === 'Metro Rail' ? 35 + Math.floor(rng() * 25) : merchant === 'Rapido' ? 45 + Math.floor(rng() * 65) : 140 + Math.floor(rng() * 290);
      push(m, 1 + Math.floor(rng() * 27), 8 + Math.floor(rng() * 13), Math.floor(rng() * 59), merchant, 'Commute & Travel', amt);
    }

    // Micro-spends: chai, tapri, bakery, snacks (< ₹100)
    const microSpots = ['Sharma Chai Stall', 'Udupi Snack Corner', 'Local Bakery', 'Ganesh Tea Point', 'Metro Pan Shop', 'Fresh Juice Corner'];
    const microCount = 10 + Math.floor(rng() * 4);
    for (let i = 0; i < microCount; i++) {
      const amt = 15 + Math.floor(rng() * 80);
      push(
        m,
        1 + Math.floor(rng() * 27),
        9 + Math.floor(rng() * 11),
        Math.floor(rng() * 59),
        microSpots[Math.floor(rng() * microSpots.length)],
        'Local & Misc',
        amt
      );
    }

    // Occasional cafes & shopping
    if (rng() < 0.85) {
      push(m, 4 + Math.floor(rng() * 23), 16 + Math.floor(rng() * 4), 15, rng() < 0.55 ? 'Third Wave Coffee' : 'Starbucks', 'Food Delivery', 340 + Math.floor(rng() * 410));
    }
    if (rng() < 0.75) {
      const shop = rng() < 0.45 ? 'Amazon' : rng() < 0.75 ? 'Myntra' : 'Flipkart';
      push(m, 5 + Math.floor(rng() * 22), 20 + Math.floor(rng() * 3), 40, shop, 'Shopping', 1200 + Math.floor(rng() * 3600));
    }

    // Friends & P2P splits
    const friends = ['Rohan Verma', 'Ananya Nair', 'Kabir Mehta', 'Sneha Kulkarni', 'Vikram Rao'];
    const outFriend = friends[Math.floor(rng() * friends.length)];
    push(m, 6 + Math.floor(rng() * 20), 21, Math.floor(rng() * 59), outFriend, 'Friends & P2P', 650 + Math.floor(rng() * 1900), 'DEBIT');
    if (rng() < 0.7) {
      const inFriend = friends[Math.floor(rng() * 3)];
      push(m, 9 + Math.floor(rng() * 18), 22, Math.floor(rng() * 59), inFriend, 'Friends & P2P', 500 + Math.floor(rng() * 1500), 'CREDIT');
    }
  }

  // Signature headline events
  push(9, 14, 15, 22, 'IndiGo', 'Commute & Travel', 14850, 'DEBIT');
  push(10, 2, 11, 5, 'Ganesh Tea Point', 'Local & Misc', 10, 'DEBIT'); // Smallest swipe
  push(2, 19, 19, 44, 'Electronics', 'Shopping', 18490, 'DEBIT'); // Biggest single spend

  // Intentional self-transfers between own accounts (6 total)
  for (let m = 0; m < 12; m += 2) {
    push(m, 2, 14, 10, 'Self Transfer', 'Self Transfer', 12000, 'DEBIT', {
      isSelfTransfer: true,
      source: 'bank_csv',
      sourceFile: 'HDFC_2026.csv',
    });
  }

  // Intentional 18 duplicate rows simulating overlapping PhonePe PDF + HDFC Bank CSV exports
  const dupSamples = txs.slice(10, 28);
  for (const orig of dupSamples) {
    txs.push({
      ...orig,
      id: `dup_${seq++}`,
      hasTime: false,
      source: 'bank_csv',
      sourceFile: 'HDFC_2026.csv',
    });
  }

  return txs;
}

export function generateSampleCsvText(): string {
  const header = 'Date,Narration,Chq./Ref.No.,Withdrawal Amt.,Deposit Amt.,Closing Balance';
  const rows = [
    'Account Statement for Demo User',
    'Account No: XXXX9912',
    'Period: 01/01/2026 to 31/12/2026',
    '',
    header,
    '01/01/2026,NEFT CR-SALARY CREDIT-TECHCORP,501122334455,,95000.00,115000.00',
    '03/01/2026,UPI/DR/512345678901/RENT HOUSE/OKHDFCBANK,512345678901,22000.00,,93000.00',
    '04/01/2026,UPI/DR/512345678902/SWIGGY/BUNDLTECH,512345678902,485.00,,92515.00',
    '05/01/2026,UPI/DR/512345678903/ZERODHA COIN/SIP,512345678903,10000.00,,82515.00',
    '06/01/2026,UPI/DR/512345678904/SHARMA CHAI STALL/PAYTM,512345678904,20.00,,82495.00',
    '07/01/2026,UPI/DR/512345678905/NETFLIX AUTOPAY/YESB,512345678905,649.00,,81846.00',
    '08/01/2026,UPI/DR/512345678906/ZOMATO/ETERNAL,512345678906,620.00,,81226.00',
    '10/01/2026,UPI/DR/512345678907/BLINKIT/GROFERS,512345678907,380.00,,80846.00',
    '12/01/2026,UPI/DR/512345678908/ROHAN VERMA/OKICICI,512345678908,1450.00,,79396.00',
    '12/01/2026,UPI/DR/512345678909/SELF TRANSFER/OWN A/C,512345678909,8000.00,,71396.00',
    '14/01/2026,UPI/CR/512345678910/ANANYA NAIR/OKAXIS,512345678910,,720.00,72116.00',
    '16/01/2026,UPI/DR/512345678911/ZEPTO/KIRANAKART,512345678911,295.00,,71821.00',
    '18/01/2026,UPI/DR/512345678912/RAPIDO/ROPPEN,512345678912,68.00,,71753.00',
    '20/01/2026,UPI/DR/512345678913/AMAZON PAY INDIA/AMZN,512345678913,2499.00,,69254.00',
    '22/01/2026,UPI/DR/512345678914/SHARMA CHAI STALL/PAYTM,512345678914,30.00,,69224.00',
    '25/01/2026,UPI/DR/512345678915/SPOTIFY INDIA/AUTOPAY,512345678915,119.00,,69105.00',
    '07/02/2026,UPI/DR/512345678916/NETFLIX AUTOPAY/YESB,512345678916,649.00,,68456.00',
    '09/02/2026,UPI/DR/512345678917/SWIGGY/BUNDLTECH,512345678917,540.00,,67916.00',
    '11/02/2026,UPI/DR/512345678918/ZOMATO/ETERNAL,512345678918,790.00,,67126.00',
    '25/02/2026,UPI/DR/512345678919/SPOTIFY INDIA/AUTOPAY,512345678919,119.00,,67007.00',
    '26/02/2026,UPI/DR/512345678920/MYNTRA/FASHION,512345678920,3290.00,,63717.00',
  ];
  return rows.join('\n');
}
