import { describe, expect, it } from 'vitest';
import { parseTakeoutHtml, parseTakeoutJson } from '../parsers/takeoutParser';
import { parseCsvText } from '../parsers/tabularParser';
import { parseIndianDate, parseInrAmount } from '../parsers/dateUtils';

describe('dateUtils & amount hardening', () => {
  it('parses Unix epoch seconds/ms, ISO-8601 TZ, and attached INR currency strings', () => {
    expect(parseIndianDate(1759592538)?.hasTime).toBe(true); // Oct 2025 seconds
    expect(parseIndianDate(1759592538000)?.hasTime).toBe(true); // Oct 2025 ms
    expect(parseIndianDate('2025-10-04T16:12:18+05:30')?.hasTime).toBe(true);
    expect(parseIndianDate('Oct 4, 2025, 9:42:18 PM GMT+05:30')?.hasTime).toBe(true);

    expect(parseInrAmount('INR500.00')).toBe(500);
    expect(parseInrAmount('Rs.450.50 DR')).toBe(450.5);
    expect(parseInrAmount('1,200.00 (INR)')).toBe(1200);
    expect(parseInrAmount('(320.00)')).toBe(-320);
  });
});

describe('Google Takeout HTML & JSON real-world exports', () => {
  it('parses multi-line Takeout My Activity.html with HTML entities, missing counterparty & skips Failed', () => {
    const html = `
      <html><body>
      <div class="outer-cell">
        <div class="content-cell">Paid &#8377;250.00 to Swiggy using Bank Account XXXXXX1234<br>Oct 4, 2025, 9:42:18 PM GMT+05:30</div>
        <div class="content-cell">Status: Completed</div>
      </div>
      <div class="outer-cell">
        <div class="content-cell">Sent &#8377;500.00 using Bank Account XXXXXX1234<br>Oct 5, 2025, 1:15:00 PM GMT+05:30</div>
        <div class="content-cell">Details: Completed</div>
      </div>
      <div class="outer-cell">
        <div class="content-cell">Paid &#8377;999.00 to Zomato using Bank Account XXXXXX1234<br>Oct 6, 2025, 11:10:00 PM GMT+05:30</div>
        <div class="content-cell">Status: Failed</div>
      </div>
      </body></html>
    `;
    const res = parseTakeoutHtml(html, 'My Activity.html');
    expect(res.transactions).toHaveLength(2);
    expect(res.transactions[0].cleanMerchant).toBe('Swiggy');
    expect(res.transactions[0].amount).toBe(250);
    expect(res.transactions[1].cleanMerchant).toBe('Google Pay Transfer');
    expect(res.transactions[1].amount).toBe(500);
    expect(res.diagnostics?.skippedCount).toBe(1);
  });

  it('parses nested Group expenses.json', () => {
    const json = JSON.stringify({
      Group_expenses: [
        {
          groupName: 'Goa Trip Split',
          paidBy: 'Rohan Verma',
          totalAmount: 'INR2,450.00',
          creationTimestamp: '2025-07-10T18:30:00Z',
          status: 'SETTLED',
        },
        {
          groupName: 'Cancelled Dinner',
          totalAmount: 800,
          creationTimestamp: '2025-07-11T18:30:00Z',
          status: 'CANCELLED',
        },
      ],
    });
    const res = parseTakeoutJson(json, 'Group expenses.json');
    expect(res.detectedSource).toBe('gpay');
    expect(res.transactions).toHaveLength(1);
    expect(res.transactions[0].amount).toBe(2450);
    expect(res.diagnostics?.skippedCount).toBe(1);
  });

  it('parses UTF-8 BOM + NDJSON Voucher Rewards.json without Invalid JSON error', () => {
    const ndjson =
      '\uFEFF' +
      [
        JSON.stringify({
          rewardType: 'CASHBACK',
          campaignSource: 'Google Pay Cashback',
          cashbackAmount: '₹25.00',
          earnedTimestamp: 1759592538,
          status: 'REDEEMED',
        }),
        JSON.stringify({
          rewardType: 'VOUCHER',
          campaignSource: 'Zomato 20% Off Coupon',
          status: 'UNLOCKED',
        }),
      ].join('\n');

    const res = parseTakeoutJson(ndjson, 'Voucher Rewards.json');
    expect(res.warnings).toHaveLength(0);
    expect(res.transactions).toHaveLength(1);
    expect(res.transactions[0].type).toBe('CREDIT');
    expect(res.transactions[0].amount).toBe(25);
    expect(res.diagnostics?.skippedCount).toBe(1);
  });

  it('parses promo-only Voucher Rewards.json with a helpful non-error explanation', () => {
    const json = JSON.stringify({
      Voucher_Rewards: [
        { rewardType: 'VOUCHER', campaignSource: 'AJIO ₹500 off coupon', status: 'EXPIRED' },
      ],
    });
    const res = parseTakeoutJson(json, 'Voucher Rewards.json');
    expect(res.transactions).toHaveLength(0);
    expect(res.warnings[0]).toContain('Scanned 1 JSON entries');
  });

  it('parses Money sends and requests.csv and skips REQUEST_SENT & FAILED rows', () => {
    const csv = [
      'Transaction ID,Creation time,Type,Counterparty,Amount,Status',
      'TXN1,2025-10-04 18:10:00,SEND,Ananya Nair,INR500.00,SUCCESS',
      'TXN2,2025-10-05 12:00:00,RECEIVE,Kabir Mehta,INR1200.00,SUCCESS',
      'TXN3,2025-10-06 09:00:00,REQUEST_SENT,Rohan Verma,INR300.00,PENDING',
      'TXN4,2025-10-07 20:00:00,SEND,Vikram,INR200.00,FAILED',
    ].join('\n');

    const res = parseCsvText(csv, 'Money sends and requests.csv');
    expect(res.transactions).toHaveLength(2);
    expect(res.transactions[0].type).toBe('DEBIT');
    expect(res.transactions[0].amount).toBe(500);
    expect(res.transactions[1].type).toBe('CREDIT');
    expect(res.transactions[1].amount).toBe(1200);
    expect(res.diagnostics?.skippedCount).toBe(2);
  });

  it('parses transactions_321651851123.csv including rows with blank Description', () => {
    const csv = [
      'Time,Transaction ID,Description,Product,Payment method,Status,Amount',
      'Oct 4, 2025, 9:42 PM,516151014879,,Google Pay UPI,HDFC Bank,Complete,INR350.00',
      'Oct 5, 2025, 1:05 PM,516151014880,Paid to Swiggy,Google Pay,HDFC Bank,Complete,INR499.00',
    ].join('\n');
    // Properly quote timestamps containing commas like Google Takeout exports
    const quotedCsv = [
      'Time,Transaction ID,Description,Product,Payment method,Status,Amount',
      '"Oct 4, 2025, 9:42 PM",516151014879,,Google Pay UPI,HDFC Bank,Complete,INR350.00',
      '"Oct 5, 2025, 1:05 PM",516151014880,Paid to Swiggy,Google Pay,HDFC Bank,Complete,INR499.00',
    ].join('\n');
    void csv;

    const res = parseCsvText(quotedCsv, 'transactions_321651851123.csv');
    expect(res.detectedSource).toBe('gpay');
    expect(res.transactions).toHaveLength(2);
    expect(res.transactions[0].amount).toBe(350);
    expect(res.transactions[1].cleanMerchant).toBe('Swiggy');
    expect(res.diagnostics?.skippedCount).toBe(0);
  });
});
