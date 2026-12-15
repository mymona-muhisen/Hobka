import type { APIRoute } from 'astro';
import { db } from '../../../lib/db';
import { newspaperHtml, parseNewsMeta } from '../../../lib/newspaper';

/*
 * A child's own newspaper at /n/<news token>/ (see lib/newspaper.ts), made by the admin on the order page.
 * The middleware marks /n/ as private: no indexing, no caching by default, and a strict CSP.
 */
export const prerender = false;

const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export const GET: APIRoute = async ({ params, url }) => {
  const token = String(params.token ?? '');
  if (!/^[A-Za-z0-9_-]{30,64}$/.test(token)) return notFound();
  if (!url.pathname.endsWith('/')) return new Response(null, { status: 301, headers: { Location: `${url.pathname}/` } });
  const d = await db();
  const o = await d
    .prepare('SELECT news_meta FROM orders WHERE news_token = ? AND news_at IS NOT NULL')
    .bind(token)
    .first<{ news_meta: string | null }>();
  const story = o && parseNewsMeta(o.news_meta);
  if (!story) return notFound();
  return new Response(newspaperHtml(story, token.slice(0, 12)), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' } });
};
