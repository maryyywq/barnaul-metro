import { describe, expect, it } from 'vitest';
import { Wallet } from '../src/core/Wallet';
import { CARD_PRICE, FARE } from '../src/data/network';

describe('wallet', () => {
  it('refuses the gate without a ticket and takes nothing', () => { const w = new Wallet(); expect(w.tap().ok).toBe(false); expect(w.cash).toBe(500); });
  it('sells a ticket for one passage', () => { const w = new Wallet(); expect(w.buyTickets(1, 'cash')).toBe(true); expect(w.cash).toBe(500 - FARE); expect(w.tap().ok).toBe(true); expect(w.tap().ok).toBe(false); });
  it('does not go into debt with cash', () => { const w = new Wallet(); w.cash = 30; expect(w.buyTickets(1, 'cash')).toBe(false); expect(w.cash).toBe(30); expect(w.tickets).toBe(0); });
  it('charges the card for each ride until it runs out', () => {
    const w = new Wallet(); expect(w.buyCard(80, 'cash')).toBe(true); expect(w.cash).toBe(500 - CARD_PRICE - 80);
    expect([w.tap().ok, w.tap().ok, w.tap().ok]).toEqual([true, true, false]); expect(w.card).toBe(0);
    expect(w.topUp(200, 'bank')).toBe(true); expect(w.tap().ok).toBe(true); expect(w.card).toBe(200 - FARE);
  });
  it('falls back to a ticket when the card is empty, and sells only one card', () => { const w = new Wallet(); w.buyCard(0, 'bank'); w.buyTickets(1, 'bank'); expect(w.buyCard(100, 'bank')).toBe(false); expect(w.tap().ok).toBe(true); expect(w.tickets).toBe(0); });
  it('lets an honorary passenger through for nothing', () => { const w = new Wallet(); w.honour = true; expect(w.tap().ok).toBe(true); expect(w.tap().ok).toBe(true); expect(w.cash).toBe(500); w.buyTickets(1, 'cash'); w.tap(); expect(w.tickets).toBe(1); });
});
