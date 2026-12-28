/** Money and tickets of the passenger. */
import { CARD_PRICE, FARE } from '../data/network';

export type PayBy = 'cash' | 'bank';
export type TapResult = { ok: true; text: string } | { ok: false; text: string };

export class Wallet {
  cash = 500;
  tickets = 0;
  /** Balance of the transport card, null while there is none. */
  card: number | null = null;
  /** Free rides for those who have read every story of the city. */
  honour = false;
  onChange: () => void = () => {};

  canPay(sum: number, by: PayBy) { return by === 'bank' || this.cash >= sum; }
  private pay(sum: number, by: PayBy): boolean {
    if (!this.canPay(sum, by)) return false;
    if (by === 'cash') this.cash -= sum;
    return true;
  }
  spend(sum: number): boolean { const ok = this.pay(sum, this.cash >= sum ? 'cash' : 'bank'); this.onChange(); return ok; }
  buyTickets(n: number, by: PayBy): boolean { if (!this.pay(n * FARE, by)) return false; this.tickets += n; this.onChange(); return true; }
  buyCard(top: number, by: PayBy): boolean { if (this.card !== null || !this.pay(CARD_PRICE + top, by)) return false; this.card = top; this.onChange(); return true; }
  topUp(sum: number, by: PayBy): boolean { if (this.card === null || !this.pay(sum, by)) return false; this.card += sum; this.onChange(); return true; }

  /** Tap at the turnstile: the card is tried first, then a single ticket. */
  tap(): TapResult {
    if (this.honour) return { ok: true, text: 'Почётный пассажир: проезд свободный' };
    if (this.card !== null && this.card >= FARE) { this.card -= FARE; this.onChange(); return { ok: true, text: `Списано ${FARE} ₽, на карте осталось ${this.card} ₽` }; }
    if (this.tickets > 0) { this.tickets--; this.onChange(); return { ok: true, text: this.tickets ? `Билет принят, осталось билетов: ${this.tickets}` : 'Билет принят' }; }
    if (this.card !== null) return { ok: false, text: `На карте ${this.card} ₽, а проезд стоит ${FARE} ₽. Пополните её в автомате` };
    return { ok: false, text: 'Нет билета. Купите его в автомате или кассе' };
  }
}
