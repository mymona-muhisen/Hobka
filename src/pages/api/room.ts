import type { APIRoute } from 'astro';
import { db, rateLimit } from '../../lib/db';
import { isAdmin, sameOrigin, clientKey } from '../../lib/auth';
import { loadGame, publicGame } from '../../lib/game';
import { hasPass } from '../../lib/pass';
import { handle, ROOM_TTL_MS, type Room, type Store } from '../../lib/room';

export const prerender = false;

/** D1 storage for online rooms. A room is deleted ROOM_TTL_MS after its last change. */
const store: Store = {
  async insert(code, room, t) {
    const d = await db();
    const iso = new Date(t).toISOString();
    const r = await d.prepare('INSERT OR IGNORE INTO game_rooms (code, state, ver, created_at, updated_at, expires_at) VALUES (?, ?, 1, ?, ?, ?)')
      .bind(code, JSON.stringify(room), iso, iso, t + ROOM_TTL_MS).run();
    return (r.meta?.changes ?? 0) === 1;
  },
  async get(code, t) {
    const d = await db();
    const row = await d.prepare('SELECT state, ver, expires_at FROM game_rooms WHERE code = ?').bind(code).first<{ state: string; ver: number; expires_at: number }>();
    if (!row || row.expires_at < t) return null;
    try { return { room: JSON.parse(row.state) as Room, ver: row.ver }; } catch { return null; }
  },
  async save(code, room, ver, t) {
    const d = await db();
    const r = await d.prepare('UPDATE game_rooms SET state = ?, ver = ver + 1, updated_at = ?, expires_at = ? WHERE code = ? AND ver = ?')
      .bind(JSON.stringify(room), new Date(t).toISOString(), t + ROOM_TTL_MS, code, ver).run();
    return (r.meta?.changes ?? 0) === 1;
  },
  async remove(code) {
    const d = await db();
    await d.prepare('DELETE FROM game_rooms WHERE code = ?').bind(code).run();
  },
  async purge(t) {
    const d = await db();
    await d.prepare('DELETE FROM game_rooms WHERE expires_at < ?').bind(t).run();
  },
};

const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

/**
 * One endpoint for the online rooms: POST JSON { a, code, tok, ... }.
 * a = create | join | state (polling) | a game button. Same-origin only; no chat or voice passes through here.
 */
export const POST: APIRoute = async ({ request }) => {
  if (!sameOrigin(request)) return new Response(JSON.stringify({ ok: false, error: 'origin' }), { status: 403, headers: HEADERS });
  const len = Number(request.headers.get('content-length') ?? 0);
  if (len > 4096) return new Response(JSON.stringify({ ok: false, error: 'too_big' }), { status: 413, headers: HEADERS });
  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 4096) throw new Error('big');
    const j = JSON.parse(text);
    if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('shape');
    body = j;
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'bad_json' }), { status: 400, headers: HEADERS });
  }
  try {
    const out = await handle(body, {
      store,
      now: () => Date.now(),
      async game() {
        const full = await loadGame();
        const allowed = full.open || (await isAdmin(request)) || (await hasPass(request));
        const g = publicGame(full);
        return { allowed, online: full.online, turns: g.turns, shields: g.shields, swaps: g.swaps, stars: g.stars, minPlayers: g.minPlayers, maxPlayers: g.maxPlayers, sections: g.sections };
      },
      async limit(kind) {
        const key = `room-${kind}:` + (await clientKey(request));
        return kind === 'create' ? rateLimit(key, 12, 3600) : rateLimit(key, 40, 600);
      },
    });
    return new Response(JSON.stringify(out.body), { status: out.status, headers: HEADERS });
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'server' }), { status: 500, headers: HEADERS });
  }
};
