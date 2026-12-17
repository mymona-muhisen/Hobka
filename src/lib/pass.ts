import { db } from './db';

/**
 * Access codes for the card game (made in /admin/game, «رموز الدخول»).
 * While the game is closed to visitors, a person with a valid code plays the full game
 * and can open online rooms. A code is entered once on /game (or opened as /game?k=CODE),
 * then kept in a cookie on that device. Deleting the code ends access on every device at once.
 */

export interface Pass { code: string; label: string; created_at: string; uses: number; last_at: string | null }

const COOKIE = 'hb_pass';
const MAX_AGE = 365 * 24 * 3600;
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const PASS_LEN = 8;
export const PASS_MAX = 300;
export const LABEL_MAX = 60;

export function newPassCode() {
  const b = crypto.getRandomValues(new Uint8Array(PASS_LEN));
  return Array.from(b, (x) => ABC[x % ABC.length]).join('');
}

/** "abcd-efgh", " ABCD EFGH " → "ABCDEFGH"; anything else → "" */
export function cleanPass(v: unknown) {
  if (typeof v !== 'string') return '';
  const s = v.toUpperCase().replace(/[\s\-_.]/g, '');
  return s.length === PASS_LEN && [...s].every((c) => ABC.includes(c)) ? s : '';
}

/** Shown to people as two groups of four: ABCD-EFGH */
export const showPass = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

export const passCookie = (code: string) => `${COOKIE}=${code}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}`;
export const clearPassCookie = `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;

function cookieCode(request: Request) {
  const m = (request.headers.get('cookie') ?? '').match(/(?:^|;\s*)hb_pass=([A-Z0-9]+)/);
  return m ? cleanPass(m[1]) : '';
}

/** Does this device hold a code that still exists? */
export async function hasPass(request: Request): Promise<boolean> {
  const code = cookieCode(request);
  if (!code) return false;
  const d = await db();
  const row = await d.prepare('SELECT code FROM game_passes WHERE code = ?').bind(code).first<{ code: string }>();
  return !!row;
}

/** Checks an entered code; on success counts the new device. */
export async function redeemPass(code: string): Promise<boolean> {
  if (!code) return false;
  const d = await db();
  const r = await d.prepare('UPDATE game_passes SET uses = uses + 1, last_at = ? WHERE code = ?').bind(new Date().toISOString(), code).run();
  return (r.meta?.changes ?? 0) > 0;
}

export async function listPasses(): Promise<Pass[]> {
  const d = await db();
  const { results } = await d.prepare('SELECT code, label, created_at, uses, last_at FROM game_passes ORDER BY created_at DESC').all<Pass>();
  return results;
}

export async function createPass(label: string): Promise<string> {
  const d = await db();
  const n = await d.prepare('SELECT COUNT(*) AS n FROM game_passes').first<{ n: number }>();
  if ((n?.n ?? 0) >= PASS_MAX) throw new Error(`الحد الأعلى ${PASS_MAX} رمزاً. احذفي رموزاً لم تعودي تحتاجينها.`);
  for (let i = 0; i < 5; i++) {
    const code = newPassCode();
    const r = await d.prepare('INSERT OR IGNORE INTO game_passes (code, label, created_at, uses) VALUES (?, ?, ?, 0)').bind(code, label, new Date().toISOString()).run();
    if ((r.meta?.changes ?? 0) > 0) return code;
  }
  throw new Error('تعذّر إنشاء الرمز. حاولي مرة أخرى.');
}

export async function deletePass(code: string): Promise<boolean> {
  const d = await db();
  const r = await d.prepare('DELETE FROM game_passes WHERE code = ?').bind(code).run();
  return (r.meta?.changes ?? 0) > 0;
}
