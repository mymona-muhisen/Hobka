import type { APIRoute } from 'astro';
import { coloringHtml } from '../../lib/coloring';

/* Public demo of the coloring book: one link for everyone, Hobka's own pages only (see lib/coloring.ts). */
export const prerender = false;

const html = coloringHtml(null);

export const GET: APIRoute = ({ url }) => {
  if (!url.pathname.endsWith('/')) return Response.redirect(new URL('/coloring/' + url.search, url), 301);
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
};
