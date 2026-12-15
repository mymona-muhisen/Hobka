import type { APIRoute } from 'astro';
import { loadGame, publicGame } from '../../lib/game';

export const prerender = false;

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, OPTIONS' };

/**
 * The card game as players see it (no hidden sections or cards), for the game page
 * and for any copy of the game hosted elsewhere. Read-only and public: it holds no customer data.
 */
export const GET: APIRoute = async () => {
  const game = publicGame(await loadGame());
  return new Response(JSON.stringify(game), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60', ...CORS },
  });
};

export const OPTIONS: APIRoute = () => new Response(null, { status: 204, headers: CORS });
