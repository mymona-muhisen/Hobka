import type { APIRoute } from 'astro';
import { loadNewsDefaults, newspaperHtml } from '../../lib/newspaper';

/* Public example of Habbouk's newspaper: one link for everyone, with the story set in /admin/newspaper (see lib/newspaper.ts). */
export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  if (!url.pathname.endsWith('/')) return Response.redirect(new URL('/newspaper/' + url.search, url), 301);
  const html = newspaperHtml(await loadNewsDefaults());
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
};
