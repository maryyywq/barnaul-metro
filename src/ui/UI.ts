/** DOM interface: loading, menu, heads-up display, map and ticket dialogs. */
import { LINES, STATIONS, FARE, CARD_PRICE, type LineId, type StationId } from '../data/network';
import { FACTS, STORIES } from '../data/facts';
import type { PayBy, Wallet } from '../core/Wallet';
import type { Quality } from '../gfx/Renderer';
import type { DayTime } from '../street/Street';
import { WEATHERS, type Weather } from '../street/weather';
import { cityMap, routeText, schemaMap } from './map';

type Kid = Node | string | null | false;
/** Tiny element helper: h('button.btn', {onclick}, 'Text'). */
export function h(sel: string, props: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElement {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag);
  if (cls.length) e.className = cls.join(' ');
  for (const k in props) { const v = props[k]; if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k in e && k !== 'list') (e as unknown as Record<string, unknown>)[k] = v; else e.setAttribute(k, String(v)); }
  e.append(...kids.filter((k): k is Node | string => !!k));
  return e;
}
const badge = (l: LineId) => h('span.badge-l', { style: `background:${LINES[l].color};color:${LINES[l].ink}` }, String(l));
const rub = (n: number) => `${n} ₽`;

export interface Settings { quality: Quality; volume: number; voice: boolean; time: DayTime; weather: Weather; mouse: number }
export interface Host {
  settings: Settings; wallet: Wallet; here(): StationId | null;
  /** Stations whose stories have been read. */
  stories: Set<StationId>;
  apply(s: Partial<Settings>): void;
  begin(id: StationId): void; travel(id: StationId, place: 'street' | 'platform'): void;
  resume(): void; toMenu(): void; sound(n: 'click' | 'coins' | 'print' | 'deny' | 'ok'): void;
}
type Modal = 'map' | 'machine' | 'cash' | 'pause' | 'story' | null;

const KEYS: [string[], string][] = [[['W', 'A', 'S', 'D'], 'идти'], [['Shift'], 'бежать'], [['E'], 'действие: билет, кофе, скамья, горка'], [['M'], 'схема метро'], [['F'], 'держать: ускорить поездку'], [['T'], 'день, сумерки, ночь'], [['G'], 'снежок, мороз, метель'], [['Esc'], 'пауза и настройки']];
const keysGrid = () => h('div.keys-grid', {}, ...KEYS.flatMap(([k, t]) => [h('div', {}, ...k.map((q) => h('kbd', {}, q))), h('span', {}, t)]));

export class UI {
  private loadBar = h('i'); private loadText = h('p', { role: 'status' });
  private loading = h('div.layer.loading', {}, h('h1', {}, 'Барнаульское метро'), h('div.track', {}, this.loadBar), this.loadText);
  private menu = h('div.layer.menu', { hidden: true });
  private hud = h('div.hud', { hidden: true });
  private where = h('div.where'); private purse = h('div.purse'); private dot = h('div.dot'); private promptEl = h('div.prompt', { hidden: true });
  private toastEl = h('div.toast', { hidden: true, role: 'status' }); private subEl = h('div.sub', { hidden: true, 'aria-live': 'polite' }); private task = h('div.task');
  private plateBox = h('div'); private resumeEl = h('div.resume', { hidden: true }, 'Кликните, чтобы осмотреться');
  private modalEl = h('div.layer.veil', { hidden: true });
  modal: Modal = null;
  private start: StationId = 'sovetov'; private menuMap: 'schema' | 'city' = 'schema'; private toastT = 0; private subT = 0; private whereKey = ''; private promptKey = ''; private taskKey = '';

  constructor(root: HTMLElement, private host: Host) {
    this.hud.append(this.where, this.purse, this.dot, this.promptEl, this.task, this.plateBox, h('div.bottom', {}, this.toastEl, this.subEl), this.resumeEl);
    root.append(this.hud, this.menu, this.modalEl, this.loading);
    host.wallet.onChange = () => this.money(true);
    this.modalEl.addEventListener('mousedown', (e) => { if (e.target === this.modalEl) this.close(); });
    this.money(false);
  }

  // ---------- loading and menu
  progress(k: number, text: string) { this.loading.classList.remove('go'); this.loadBar.style.width = `${Math.round(k * 100)}%`; this.loadText.textContent = text; }
  loaded() { this.loading.classList.add('go'); }
  fail(text: string) { this.loading.classList.remove('go'); this.loadText.textContent = text; }

  showMenu(id: StationId) { this.start = id; this.menu.hidden = false; this.hud.hidden = true; this.drawMenu(); }
  hideMenu() { this.menu.hidden = true; this.hud.hidden = false; }
  get inMenu() { return !this.menu.hidden; }
  private drawMenu() {
    const st = STATIONS[this.start], opt = { here: null, selected: this.start, pick: (id: StationId) => { const keyboard = this.menu.querySelector('.st:focus-visible'); this.start = id; this.host.sound('click'); this.drawMenu(); if (keyboard) this.menu.querySelector<SVGElement>('.st.sel')?.focus(); } };
    const pickMap = (m: 'schema' | 'city') => { this.menuMap = m; this.host.sound('click'); this.drawMenu(); };
    this.menu.replaceChildren(
      h('section.panel', {},
        h('div', {}, h('h1', {}, 'Барнаульское метро'), h('p.lead', {}, 'Прогулка по метро, которого в городе нет: 15 станций, три линии и зимний Барнаул наверху.')),
        h('div.chosen', { 'aria-live': 'polite' }, h('p.from', {}, 'Начнём здесь'), h('div.name', {}, h('b', {}, st.name), ...st.lines.map(badge)), h('p', {}, st.about)),
        h('button.btn.go', { onclick: () => this.host.begin(this.start) }, 'Начать прогулку'),
        this.seg('Время суток', [['day', 'День'], ['dusk', 'Сумерки'], ['night', 'Ночь']], this.host.settings.time, (v) => { this.host.apply({ time: v }); this.drawMenu(); }),
        this.seg('Погода', WEATHERS, this.host.settings.weather, (v) => { this.host.apply({ weather: v }); this.drawMenu(); }),
        h('p.hints', {}, ...([['WASD', 'идти'], ['E', 'действие'], ['M', 'карта'], ['Esc', 'пауза и настройки']] as const).map(([k, t]) => h('span', {}, h('kbd', {}, k), t)))),
      h('section.mapbox', { 'aria-label': 'Выбор станции' },
        h('header', {}, h('div', {}, h('h2', {}, 'Откуда начать?'), h('p', {}, 'Нажмите на станцию на карте')), h('div.seg', { role: 'group', 'aria-label': 'Вид карты' }, ...([['schema', 'Схема'], ['city', 'На карте города']] as const).map(([m, t]) => h('button', { type: 'button', 'aria-pressed': m === this.menuMap, onclick: () => pickMap(m) }, t)))),
        this.menuMap === 'schema' ? schemaMap(opt) : cityMap(opt),
        h('p.fine', {}, 'Линии, станции и тариф придуманы. Карта города: © участники OpenStreetMap.')));
  }
  private seg<T extends string>(title: string, items: [T, string][], cur: T, set: (v: T) => void) {
    return h('div.row', {}, h('span', {}, title), h('div.seg', { role: 'group', 'aria-label': title }, ...items.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': v === cur, onclick: () => { this.host.sound('click'); set(v); } }, t))));
  }

  // ---------- heads-up display
  setWhere(line: LineId | null, title: string, note: string) {
    const k = `${line}|${title}|${note}`; if (k === this.whereKey) return; this.whereKey = k;
    this.where.replaceChildren(...(line ? [badge(line)] : []), h('div', {}, h('b', {}, title), h('span', {}, note)));
  }
  money(bump: boolean) {
    const w = this.host.wallet, d = (t: string, v: string) => h(`div${bump ? '.bump' : ''}`, {}, h('small', {}, t), v);
    this.purse.replaceChildren(...[d('Наличные', rub(w.cash)), w.card !== null && d('Карта «Алтын»', rub(w.card)), w.tickets > 0 && d('Билеты', String(w.tickets)), w.honour && d('Почётный пассажир', '★')].filter((q): q is HTMLElement => !!q));
  }
  prompt(text: string | null) {
    if ((text ?? '') === this.promptKey) return; this.promptKey = text ?? '';
    this.promptEl.hidden = !text; this.dot.classList.toggle('on', !!text); if (text) this.promptEl.replaceChildren(h('kbd', {}, 'E'), text);
  }
  toast(text: string, kind: '' | 'good' | 'bad' = '', sec = 4) { this.toastEl.textContent = text; this.toastEl.className = `toast ${kind}`; this.toastEl.hidden = false; this.toastT = sec; }
  subtitle(text: string) { this.subEl.textContent = text; this.subEl.hidden = false; this.subT = 3 + text.length * 0.055; }
  setTask(text: string, keys: [string, string][]) {
    const k = text + keys.join(); if (k === this.taskKey) return; this.taskKey = k;
    this.task.replaceChildren(h('p', {}, text), ...keys.map(([a, b]) => h('p.keys', {}, h('kbd', {}, a), ` ${b}`)));
  }
  plate(title: string, note: string) { this.plateBox.replaceChildren(h('div.plate', {}, h('b', {}, title), h('span', {}, note))); }
  needClick(on: boolean) { this.resumeEl.hidden = !on; }
  tick(dt: number) {
    if (this.toastT > 0 && (this.toastT -= dt) <= 0) this.toastEl.hidden = true;
    if (this.subT > 0 && (this.subT -= dt) <= 0) this.subEl.hidden = true;
  }

  // ---------- dialogs
  close() { if (!this.modal) return; this.modal = null; this.modalEl.hidden = true; this.modalEl.replaceChildren(); this.host.resume(); }
  private open(kind: Modal, cls: string, title: string, extra: Kid, ...body: Kid[]) {
    // A dialog that is drawn again after a choice keeps the focus on the same button.
    const old = document.activeElement, was = this.modal === kind && old && this.modalEl.contains(old) ? old.textContent : null; this.modal = kind; this.modalEl.hidden = false;
    this.modalEl.replaceChildren(h(`div.card${cls}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, h('header', {}, h('h2', {}, title), extra, h('button.x', { 'aria-label': 'Закрыть', onclick: () => this.close() }, '×')), ...body));
    const all = [...this.modalEl.querySelectorAll<HTMLElement>('button:not(.x)')]; (all.find((q) => q.textContent === was) ?? all.find((q) => kind === 'pause' && q.className === 'btn') ?? all[0])?.focus({ preventScroll: true });
  }

  showMap(sel: StationId | null = null, mode: 'schema' | 'city' = 'schema') {
    const here = this.host.here(), o = { here, selected: sel, route: true, pick: (id: StationId) => { this.host.sound('click'); this.showMap(id, mode); } };
    const side = h('aside');
    if (!sel) side.append(h('h3', {}, here ? STATIONS[here].name : 'Схема линий'), h('p', {}, here ? 'Вы здесь. Нажмите на станцию, чтобы увидеть маршрут.' : 'Нажмите на станцию.'));
    else {
      const st = STATIONS[sel]; side.append(h('div', { style: 'display:flex;gap:8px;align-items:center' }, ...st.lines.map(badge), h('h3', {}, st.name)), h('p', {}, st.about));
      if (here && here !== sel) side.append(h('ol.legs', {}, ...routeText(here, sel).map((l) => h('li', {}, badge(l.line), h('span', {}, l.text)))));
      side.append(h('div.stack', {}, h('button.btn', { onclick: () => this.host.travel(sel, 'street') }, 'Перенестись на улицу'), h('button.btn.alt', { onclick: () => this.host.travel(sel, 'platform') }, 'Перенестись на платформу')));
    }
    if (mode === 'city') side.append(h('p.fine', { style: 'margin-top:auto' }, 'Река, улицы и железная дорога: © участники OpenStreetMap, лицензия ODbL. Линии метро придуманы.'));
    const big = h('div.big'); big.append(mode === 'schema' ? schemaMap(o) : cityMap(o));
    this.open('map', '', 'Карта метро', h('div', { style: 'margin-left:auto' }, h('div.seg', {}, ...([['schema', 'Схема'], ['city', 'На карте города']] as const).map(([m, t]) => h('button', { 'aria-pressed': m === mode, onclick: () => this.showMap(sel, m) }, t)))), h('div.mapcard', {}, big, side));
  }

  showPause() {
    const s = this.host.settings, re = (p: Partial<Settings>) => { this.host.apply(p); this.showPause(); };
    const range = (t: string, v: number, min: number, max: number, set: (v: number) => void) => h('label.row', {}, h('span', {}, t), h('input', { type: 'range', min, max, step: 0.05, value: v, oninput: (e: Event) => set(+(e.target as HTMLInputElement).value) }));
    this.open('pause', '', 'Пауза', null, h('div.pause', {},
      h('div', {}, h('div.rows', {},
        this.seg('Графика', [['low', 'Быстрая'], ['medium', 'Средняя'], ['high', 'Высокая']], s.quality, (quality) => re({ quality })),
        this.seg('Время суток', [['day', 'День'], ['dusk', 'Сумерки'], ['night', 'Ночь']], s.time, (time) => re({ time })),
        this.seg('Погода', WEATHERS, s.weather, (weather) => re({ weather })),
        this.seg('Голос диктора', [['on', 'Включён'], ['off', 'Выключен']], s.voice ? 'on' : 'off', (v) => re({ voice: v === 'on' })),
        range('Громкость', s.volume, 0, 1, (volume) => this.host.apply({ volume })), range('Скорость мыши', s.mouse, 0.3, 2.5, (mouse) => this.host.apply({ mouse }))),
      this.stories()), keysGrid(),
      h('div.foot', {}, h('button.btn', { onclick: () => this.close() }, 'Продолжить'), h('button.btn.alt', { onclick: () => this.showMap() }, 'Карта метро'), h('button.btn.alt', { onclick: () => { this.modal = null; this.modalEl.hidden = true; this.host.toMenu(); } }, 'В начало'))));
    (this.modalEl.firstElementChild as HTMLElement).style.maxWidth = '980px';
  }

  private stories() { const n = this.host.stories; return h('div.stories', {}, h('span', {}, `Истории города: ${n.size} из ${STORIES}`), h('div.beads', { 'aria-hidden': 'true' }, ...(Object.keys(FACTS) as StationId[]).map((id) => h(`i${n.has(id) ? '.on' : ''}`, { title: STATIONS[id].name })))); }
  /** What the stand near the exit tells. */
  showStory(id: StationId, fresh: boolean) {
    const f = FACTS[id], all = this.host.stories.size === STORIES;
    this.open('story', '.narrow.story', f.title, null, h('div.body', {}, h('p', {}, f.text), h('p.fine', {}, `Источник: ${f.from}`), this.stories(),
      ...(all ? [h('p.prize', {}, fresh ? 'Прочитаны все истории! Теперь вы почётный пассажир: турникеты пропускают вас бесплатно.' : 'Вы почётный пассажир: турникеты пропускают вас бесплатно.')] : []), h('button.btn', { onclick: () => this.close() }, all ? 'Спасибо' : 'Идти дальше')));
  }

  /** Ticket machine: pick a product, pick a way to pay, take it. */
  showMachine() { this.sale('machine', 'home'); }
  showCash() { this.sale('cash', 'home'); }
  private sale(kind: 'machine' | 'cash', step: 'home' | 'ticket' | 'card' | 'top' | 'done', sum = 0, note = '') {
    const w = this.host.wallet, desk = kind === 'cash', body = h('div.body');
    const go = (s: typeof step, n = 0) => { this.host.sound('click'); this.sale(kind, s, n); };
    const say = (t: string) => desk && h('p.say', {}, t);
    const opt = (t: string, sub: string, price: string, f: () => void, off = false) => h('button.opt', { onclick: f, disabled: off }, h('span', {}, t, h('small', {}, sub)), h('em', {}, price));
    const sums = (list: number[], label: (n: number) => string) => h('div.sums', {}, ...list.map((n) => h('button.opt', { 'aria-pressed': n === sum, onclick: () => go(step, n) }, label(n))));
    const pay = (total: number, buy: (by: PayBy) => boolean, ok: string) => {
      const run = (by: PayBy) => { if (!buy(by)) { this.host.sound('deny'); this.toast('Не хватает наличных', 'bad'); return; } this.host.sound(by === 'cash' ? 'coins' : 'ok'); this.host.sound('print'); this.sale(kind, 'done', 0, ok); };
      return h('div', { style: 'display:grid;gap:12px' }, h('div.total', {}, h('span', {}, 'К оплате'), h('span', {}, rub(total))), h('div.pay', {}, opt('Наличными', `в кошельке ${rub(w.cash)}`, '', () => run('cash'), !w.canPay(total, 'cash')), opt('Банковской картой', 'приложить к считывателю', '', () => run('bank'))), h('button.back', { onclick: () => go('home') }, 'Назад'));
    };
    if (step === 'home') body.append(...[say('Здравствуйте! Вам билет или карту?'),
      opt('Разовый билет', 'одна поездка с пересадкой', rub(FARE), () => go('ticket', 1)),
      w.card === null ? opt('Карта «Алтын»', `карта ${rub(CARD_PRICE)} и пополнение`, `от ${rub(CARD_PRICE + 200)}`, () => go('card', 200)) : opt('Пополнить карту «Алтын»', `на карте ${rub(w.card)}`, '', () => go('top', 200))].filter((q): q is HTMLElement => !!q));
    else if (step === 'ticket') body.append(...[say('Сколько поездок?'), sums([1, 2, 5, 10], String), pay(sum * FARE, (by) => w.buyTickets(sum, by), sum > 1 ? `Готово, билетов: ${sum}. Приложите один к турникету.` : 'Готово. Приложите билет к турникету.')].filter((q): q is HTMLElement => !!q));
    else if (step === 'card') body.append(...[say('На сколько сразу пополнить?'), sums([80, 200, 400, 1000], rub), pay(CARD_PRICE + sum, (by) => w.buyCard(sum, by), `Карта «Алтын» готова, на ней ${rub(sum)}. Приложите её к турникету.`)].filter((q): q is HTMLElement => !!q));
    else if (step === 'top') body.append(...[say('На какую сумму?'), sums([80, 200, 400, 1000], rub), pay(sum, (by) => w.topUp(sum, by), `Карта пополнена на ${rub(sum)}.`)].filter((q): q is HTMLElement => !!q));
    else body.append(h('div.done', {}, h('p', {}, note), h('button.btn', { onclick: () => this.close() }, 'К турникетам')));
    this.open(kind, desk ? '.atm.cash' : '.atm', desk ? 'Касса' : 'Билетный автомат', null, body);
  }
}
