import type { APIRoute } from 'astro';
import { loadGame, publicGame, sampleGame } from '../../lib/game';

export const prerender = false;

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' };

/**
 * The card game as players see it (no hidden sections or cards), for any copy of the game
 * hosted elsewhere. Read-only and public: it holds no customer data. While the game is closed
 * to visitors (set in /admin/game) only the sample cards are returned, with open: false.
 */
export const GET: APIRoute = async () => {
  const full = await loadGame();
  const game = full.open ? publicGame(full) : sampleGame(full);
  return new Response(JSON.stringify(game), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60', ...CORS },
  });
};

export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: CORS });
