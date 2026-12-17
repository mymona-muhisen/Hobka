import type { PublicGame } from './game';

/**
 * اللعب أونلاين: غرفة خاصة برمز، يدخلها كل لاعب من جهازه، فيرى الجميع البطاقة نفسها والمؤقت والنجوم والدور.
 * لا محادثة ولا صوت داخل الموقع: الكلام على مكالمتهم المعتادة. الغرفة تُحذف بعد ساعات من آخر حركة.
 *
 * هنا المنطق كله بلا قاعدة بيانات (تُختبر وحدها): حالة الغرفة، وما يفعله كل زر، وما يراه اللاعبون.
 * التخزين في D1 (جدول game_rooms) يمر عبر Store الذي تمرره /api/room.
 */

export type Sec = PublicGame['sections'][number];

/** الغرفة تبقى 3 ساعات بعد آخر حركة فيها، ثم تُحذف */
export const ROOM_TTL_MS = 3 * 3600 * 1000;
/** رمز الغرفة: 5 أحرف وأرقام لا تتشابه (بلا O و0 و I و1 و L) */
export const CODE_ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LEN = 5;
export const NAME_MAX = 16;
/** هامش ثانية ونصف بين ساعة الخادم وأجهزة اللاعبين عند انتهاء المؤقت */
const TIMER_SLACK_MS = 1500;

/** بطاقة مسحوبة: نصها محفوظ في الغرفة، فلا يتغير الدور إن عُدّلت البطاقة في اللوحة أثناء اللعب */
export interface RCard { s: string; c: string; n: number; text: string; title?: string; secs?: number; hold?: boolean; action?: string }
export interface RPlayer { id: string; tok: string; n: string; sh: number; sw: number; turns: number; stars: number; lost: number }
export interface RHand {
  main: RCard; extra: RCard[]; bonus: RCard | null; phase: 'answer' | 'bonus';
  /** معرّف اللاعب الذي يجيب عنه أو بعده (بطاقات «صديق» و«مرّر») */
  who: string | null;
  alt: boolean;
  /** نتيجة المؤقت: lose = انتهى الوقت قبل أن ينهي، win = صمد حتى النهاية */
  out: null | 'lose' | 'win';
  /** مؤقت يعمل: وقت البدء بساعة الخادم (ms)، ومدته، وهل هدفه الصمود، ورقم البطاقة في اليد */
  timer: null | { at: number; secs: number; hold: boolean; k: number };
}
export interface Room {
  status: 'lobby' | 'play' | 'end';
  host: string;
  pl: RPlayer[];
  sh: boolean; st: boolean;
  rules: { turns: number; shields: number; swaps: number; stars: boolean; min: number; max: number };
  turn: number; cur: number;
  /** ما بقي في كل كومة (معرّفات البطاقات، تُسحب من الآخر). لا تتكرر بطاقة حتى تنتهي كومتها، ولو بين لعبتين في الغرفة نفسها */
  decks: Record<string, string[]>;
  played: number; stats: Record<string, number>; shieldsUsed: number; alts: number; lost: number;
  hand: RHand | null;
  /** عدّاد للمعرّفات */
  seq: number;
}

export type Ok<T> = { ok: true } & T;
export type Fail = { ok: false; error: string; status?: number };

// ─────────────────────────────── أدوات
const rnd = (n: number) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
export function newCode() { let s = ''; for (let i = 0; i < CODE_LEN; i++) s += CODE_ALPHA[rnd(CODE_ALPHA.length)]; return s; }
export function newToken() {
  const a = new Uint8Array(18); crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function cleanCode(v: unknown) {
  const s = typeof v === 'string' ? v.toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  return s.length === CODE_LEN && [...s].every((c) => CODE_ALPHA.includes(c)) ? s : '';
}
/** الاسم كما يظهر للاعبين: بلا رموز تحكم، ومسافات مضغوطة، و16 حرفاً على الأكثر */
export function cleanName(v: unknown) {
  if (typeof v !== 'string') return '';
  return [...v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
}
const shuffle = <T,>(a: T[]) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

const picks = (secs: Sec[]) => secs.filter((s) => s.mode === 'pick');
const followers = (secs: Sec[], id: string) => secs.filter((s) => s.mode === 'with' && s.with === id);
const insteadOf = (secs: Sec[], id: string) => secs.filter((s) => s.mode === 'instead' && s.with === id);

function draw(r: Room, sec: Sec): RCard {
  for (let round = 0; round < 2; round++) {
    let pile = r.decks[sec.id];
    if (!pile || !pile.length) pile = r.decks[sec.id] = shuffle(sec.cards.map((c) => c.id));
    while (pile.length) {
      const id = pile.pop()!;
      const i = sec.cards.findIndex((c) => c.id === id);
      if (i < 0) continue; // حُذفت البطاقة من اللوحة بعد خلط الكومة
      const c = sec.cards[i];
      const x: RCard = { s: sec.id, c: c.id, n: i + 1, text: c.text };
      if (c.title) x.title = c.title;
      if (c.secs) x.secs = c.secs;
      if (c.secs && c.hold) x.hold = true;
      if (c.action) x.action = c.action;
      return x;
    }
  }
  throw new Error('empty pile');
}

function uniqueName(r: Room, name: string) {
  const taken = new Set(r.pl.map((p) => p.n));
  if (!taken.has(name)) return name;
  for (let i = 2; ; i++) { const n = cleanName(`${name.slice(0, NAME_MAX - 2)} ${i}`); if (!taken.has(n)) return n; }
}

function addPlayer(r: Room, name: string): RPlayer {
  const p: RPlayer = { id: 'p' + ++r.seq, tok: newToken(), n: uniqueName(r, name), sh: r.status === 'play' && r.sh ? r.rules.shields : 0, sw: 0, turns: 0, stars: 0, lost: 0 };
  r.pl.push(p);
  return p;
}

// ─────────────────────────────── إنشاء الغرفة والدخول
export function newRoom(game: { turns: number; shields: number; swaps: number; stars: boolean; minPlayers: number; maxPlayers: number }, hostName: string): { room: Room; me: RPlayer } {
  const room: Room = {
    status: 'lobby', host: '', pl: [],
    sh: game.shields > 0, st: game.stars,
    rules: { turns: game.turns, shields: game.shields, swaps: game.swaps, stars: game.stars, min: game.minPlayers, max: game.maxPlayers },
    turn: 1, cur: 0, decks: {}, played: 0, stats: {}, shieldsUsed: 0, alts: 0, lost: 0, hand: null, seq: 0,
  };
  const me = addPlayer(room, hostName);
  room.host = me.id;
  return { room, me };
}

export function joinRoom(room: Room, name: string): Fail | Ok<{ room: Room; me: RPlayer }> {
  if (room.pl.length >= room.rules.max) return { ok: false, error: 'full', status: 409 };
  const r = clone(room);
  const me = addPlayer(r, name);
  return { ok: true, room: r, me };
}

// ─────────────────────────────── الأزرار
export type Act =
  | { a: 'opts'; sh?: unknown; st?: unknown }
  | { a: 'start' } | { a: 'pick'; sec?: unknown } | { a: 'alt'; sec?: unknown } | { a: 'who'; p?: unknown }
  | { a: 'swap' } | { a: 'bonus' } | { a: 'timer'; k?: unknown } | { a: 'timeout' }
  | { a: 'done' } | { a: 'skip' } | { a: 'lost' } | { a: 'end' } | { a: 'leave' } | { a: 'kick'; p?: unknown };

const err = (error: string, status = 409): Fail => ({ ok: false, error, status });

function newGame(r: Room) {
  r.status = 'play'; r.turn = 1; r.cur = 0; r.hand = null;
  r.played = 0; r.stats = {}; r.shieldsUsed = 0; r.alts = 0; r.lost = 0;
  for (const p of r.pl) Object.assign(p, { sh: r.sh ? r.rules.shields : 0, sw: 0, turns: 0, stars: 0, lost: 0 });
}

function nextTurn(r: Room) {
  r.hand = null;
  if (r.turn >= r.rules.turns) { r.status = 'end'; return; }
  r.turn++; r.cur = (r.cur + 1) % r.pl.length;
}

/** يزيل لاعباً (خرج أو أخرجه المضيف). إن كان دوره ينتقل الدور لمن بعده بلا احتساب */
function removePlayer(r: Room, id: string) {
  const i = r.pl.findIndex((p) => p.id === id);
  if (i < 0) return;
  const wasCur = r.status === 'play' && i === r.cur;
  r.pl.splice(i, 1);
  if (!r.pl.length) return;
  if (r.host === id) r.host = r.pl[0].id;
  if (r.hand?.who === id) r.hand.who = null;
  if (i < r.cur) r.cur--;
  if (r.cur >= r.pl.length) r.cur = 0;
  if (wasCur) r.hand = null;
}

/**
 * ينفّذ زراً لاعبٌ في الغرفة. يعيد غرفة جديدة، أو same=true إن لم يتغير شيء (فلا كتابة)، أو سبب الرفض.
 * دور اللاعب الحالي يحرّكه هو أو المضيف (إن انقطع جهازه). انتهاء المؤقت يرسله أي لاعب، والخادم يتحقق من الوقت.
 */
export function act(room: Room, meId: string, x: Act, secs: Sec[], t: number): Fail | Ok<{ room: Room; same?: boolean }> {
  const r = clone(room);
  const me = r.pl.find((p) => p.id === meId);
  if (!me) return err('not_in_room', 403);
  const isHost = r.host === me.id;
  const cur = r.pl[r.cur];
  const mine = r.status === 'play' && !!cur && (cur.id === me.id || isHost);
  const h = r.hand;
  const done = (same = false) => ({ ok: true as const, room: r, same });

  switch (x.a) {
    case 'leave':
      removePlayer(r, me.id);
      return done();
    case 'kick': {
      if (!isHost) return err('host_only', 403);
      const id = typeof x.p === 'string' ? x.p : '';
      if (id === me.id || !r.pl.some((p) => p.id === id)) return err('bad_player', 400);
      removePlayer(r, id);
      return done();
    }
    case 'opts':
      if (!isHost) return err('host_only', 403);
      if (r.status === 'play') return err('playing');
      if (typeof x.sh === 'boolean') r.sh = x.sh && r.rules.shields > 0;
      if (typeof x.st === 'boolean') r.st = x.st && r.rules.stars;
      return done();
    case 'start':
      if (!isHost) return err('host_only', 403);
      if (r.status === 'play') return err('playing');
      if (r.pl.length < r.rules.min) return err('too_few');
      if (!picks(secs).length) return err('no_cards', 503);
      newGame(r);
      return done();
    case 'end':
      if (!isHost) return err('host_only', 403);
      if (r.status !== 'play') return done(true);
      r.hand = null; r.status = 'end';
      return done();
    case 'timeout': {
      if (r.status !== 'play' || !h) return done(true);
      if (h.out || !h.timer) return done(true);
      if (t < h.timer.at + h.timer.secs * 1000 - TIMER_SLACK_MS) return err('early');
      h.out = h.timer.hold ? 'win' : 'lose'; h.timer = null;
      return done();
    }
  }

  if (r.status !== 'play') return err('not_playing');
  if (!mine) return err('not_your_turn', 403);

  if (x.a === 'pick') {
    if (h) return err('already_drawn');
    const sec = picks(secs).find((s) => s.id === x.sec);
    if (!sec) return err('bad_pile', 400);
    r.hand = { main: draw(r, sec), extra: followers(secs, sec.id).map((f) => draw(r, f)), bonus: null, phase: 'answer', who: null, alt: false, out: null, timer: null };
    return done();
  }
  if (!h) return err('no_card');
  const p = cur;
  const hand = [h.main, ...h.extra];
  const has = (a: string) => hand.some((d) => d.action === a);

  switch (x.a) {
    case 'alt': {
      if (h.alt || h.out || h.phase !== 'answer') return err('bad_state');
      const sec = insteadOf(secs, h.main.s).find((s) => s.id === x.sec);
      if (!sec) return err('bad_pile', 400);
      r.alts++;
      r.hand = { main: draw(r, sec), extra: [], bonus: null, phase: 'answer', who: null, alt: true, out: null, timer: null };
      return done();
    }
    case 'who': {
      const id = typeof x.p === 'string' ? x.p : '';
      if (id === p.id || !r.pl.some((q) => q.id === id)) return err('bad_player', 400);
      if (!has('friend') && !has('pass')) return err('bad_state');
      h.who = id;
      return done();
    }
    case 'swap': {
      if (!h.extra.length || h.out || h.alt || p.sw >= r.rules.swaps) return err('bad_state');
      p.sw++;
      h.extra = h.extra.map((d) => draw(r, secs.find((s) => s.id === d.s) ?? secs.find((s) => s.cards.length)!));
      h.timer = null;
      return done();
    }
    case 'bonus': {
      if (!has('extra') || h.phase !== 'answer' || h.out) return err('bad_state');
      const sec = secs.find((s) => s.id === h.main.s);
      if (!sec) return err('bad_pile', 400);
      h.bonus = draw(r, sec); h.phase = 'bonus'; h.timer = null;
      return done();
    }
    case 'timer': {
      if (h.out || h.phase !== 'answer') return err('bad_state');
      const k = Number(x.k);
      const c = hand[k];
      if (!c || !c.secs) return err('bad_card', 400);
      if (h.timer) return done(true);
      h.timer = { at: t, secs: c.secs, hold: !!c.hold, k };
      return done();
    }
    case 'done': case 'skip': case 'lost': {
      if (x.a === 'done' && h.out === 'lose') return err('bad_state');
      if (x.a === 'skip') {
        if (!r.sh || p.sh < 1 || h.out) return err('no_shield');
        p.sh--; r.shieldsUsed++;
      } else {
        for (const d of [...hand, ...(h.bonus ? [h.bonus] : [])]) { r.stats[d.s] = (r.stats[d.s] ?? 0) + 1; r.played++; }
        if (x.a === 'lost') { p.lost++; r.lost++; }
        else {
          if (r.sh && hand.some((d) => d.action === 'shield')) p.sh++;
          if (r.st) p.stars += h.alt ? 2 : 1;
        }
      }
      p.turns++;
      nextTurn(r);
      return done();
    }
  }
  return err('bad_action', 400);
}

/** ما يُرسل للاعبين: بلا رموز الدخول وبلا ترتيب الكومات (عدد ما بقي فيها فقط) */
export function view(r: Room, meId: string) {
  const left: Record<string, number> = {};
  for (const [k, v] of Object.entries(r.decks)) left[k] = v.length;
  const { decks, seq, pl, ...rest } = r;
  return { ...rest, me: meId, pl: pl.map(({ tok, ...p }) => p), left };
}
export type RoomView = ReturnType<typeof view>;

// ─────────────────────────────── الطلبات (يستدعيها /api/room)
export interface Store {
  /** يضيف غرفة جديدة. false إن كان الرمز مأخوذاً */
  insert(code: string, room: Room, t: number): Promise<boolean>;
  get(code: string, t: number): Promise<{ room: Room; ver: number } | null>;
  /** يحفظ فقط إن لم يغيّرها أحد منذ قراءتها (ver)، وإلا false */
  save(code: string, room: Room, ver: number, t: number): Promise<boolean>;
  remove(code: string): Promise<void>;
  purge(t: number): Promise<void>;
}
export interface Ctx {
  store: Store;
  /** اللعبة كما يراها اللاعبون، ومن يحق له فتح غرفة أو دخولها الآن */
  game: () => Promise<{ allowed: boolean; online: boolean; turns: number; shields: number; swaps: number; stars: boolean; minPlayers: number; maxPlayers: number; sections: Sec[] }>;
  /** حدّ عدد المحاولات من الجهاز نفسه (فتح الغرف ودخولها). true = مسموح */
  limit: (kind: 'create' | 'join') => Promise<boolean>;
  now: () => number;
}

type Out = { status: number; body: Record<string, unknown> };
const res = (body: Record<string, unknown>, status = 200): Out => ({ status, body });
const fail = (error: string, status = 400): Out => ({ status, body: { ok: false, error } });
const findMe = (r: Room, tok: unknown) => (typeof tok === 'string' && tok.length > 10 ? r.pl.find((p) => p.tok === tok) : undefined);

export async function handle(body: Record<string, unknown>, ctx: Ctx): Promise<Out> {
  const t = ctx.now();
  const a = body.a;

  if (a === 'create' || a === 'join') {
    const g = await ctx.game();
    // Opening a room needs access (game open, the admin, or an access code). Joining needs only the room's code:
    // whoever opened the room invites their friends with it.
    if (!g.online || (a === 'create' && !g.allowed)) return fail('closed', 403);
    const name = cleanName(body.name);
    if (!name) return fail('name', 400);
    if (!(await ctx.limit(a))) return fail('rate_limited', 429);
    if (a === 'create') {
      await ctx.store.purge(t);
      const { room, me } = newRoom(g, name);
      for (let i = 0; i < 6; i++) {
        const code = newCode();
        if (await ctx.store.insert(code, room, t)) return res({ ok: true, code, tok: me.tok, ver: 1, now: t, state: view(room, me.id) });
      }
      return fail('busy', 503);
    }
    const code = cleanCode(body.code);
    if (!code) return fail('code', 400);
    for (let i = 0; i < 4; i++) {
      const got = await ctx.store.get(code, t);
      if (!got) return fail('no_room', 404);
      const j = joinRoom(got.room, name);
      if (!j.ok) return fail(j.error, j.status);
      if (await ctx.store.save(code, j.room, got.ver, t)) return res({ ok: true, code, tok: j.me.tok, ver: got.ver + 1, now: t, state: view(j.room, j.me.id) });
    }
    return fail('busy', 503);
  }

  const code = cleanCode(body.code);
  if (!code) return fail('code', 400);

  if (a === 'state') {
    const got = await ctx.store.get(code, t);
    if (!got) return fail('no_room', 404);
    const me = findMe(got.room, body.tok);
    if (!me) return fail('not_in_room', 403);
    if (body.v === got.ver) return res({ ok: true, same: true, ver: got.ver, now: t });
    return res({ ok: true, ver: got.ver, now: t, state: view(got.room, me.id) });
  }

  if (typeof a !== 'string') return fail('bad_action', 400);
  const drawing = a === 'start' || a === 'pick' || a === 'alt' || a === 'swap' || a === 'bonus';
  const secs = drawing ? (await ctx.game()).sections : [];
  for (let i = 0; i < 4; i++) {
    const got = await ctx.store.get(code, t);
    if (!got) return a === 'leave' ? res({ ok: true, gone: true, now: t }) : fail('no_room', 404);
    const me = findMe(got.room, body.tok);
    if (!me) return a === 'leave' ? res({ ok: true, gone: true, now: t }) : fail('not_in_room', 403);
    const out = act(got.room, me.id, body as Act, secs, t);
    if (!out.ok) return fail(out.error, out.status ?? 409);
    if (out.same) return res({ ok: true, ver: got.ver, now: t, state: view(got.room, me.id) });
    if (!out.room.pl.length) { await ctx.store.remove(code); return res({ ok: true, gone: true, now: t }); }
    if (await ctx.store.save(code, out.room, got.ver, t)) {
      if (a === 'leave') return res({ ok: true, gone: true, now: t });
      return res({ ok: true, ver: got.ver + 1, now: t, state: view(out.room, me.id) });
    }
  }
  return fail('busy', 503);
}
