import type { APIRoute } from 'astro';
import { coloringHtml, loadPubPages, pubConfig } from '../../lib/coloring';

/* Public demo of the coloring book: one link for everyone, Hobka's own pages as the admin set them (see lib/coloring.ts). */
export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  if (!url.pathname.endsWith('/')) return Response.redirect(new URL('/coloring/' + url.search, url), 301);
  const html = coloringHtml({ hobkaPages: pubConfig(await loadPubPages()) });
  // short cache: a page the admin adds, replaces or deletes shows within a minute
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=60' } });
};
