import type { APIRoute } from 'astro';
import { loadGame } from '../../lib/game';

export const prerender = false;

/** Full backup of the card game (hidden sections and cards included). Admin only (middleware). */
export const GET: APIRoute = async () => {
  const game = await loadGame();
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(game, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="hobka-game-${day}.json"`,
      'cache-control': 'no-store',
    },
  });
};
