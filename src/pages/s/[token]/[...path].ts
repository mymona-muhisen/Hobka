import type { APIRoute } from 'astro';
import { db, env } from '../../../lib/db';
import { bookKey, contentType, SAFE_PATH } from '../../../lib/books';

/*
 * A child's interactive book at its private link /s/<book token>/ (see lib/books.ts).
 * The middleware marks /s/ as private: no indexing, no caching by default, and a strict CSP.
 */
export const prerender = false;

const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export const GET: APIRoute = async ({ params, url }) => {
  const token = String(params.token ?? '');
  if (!/^[A-Za-z0-9_-]{30,64}$/.test(token)) return notFound();
  const rest = String(params.path ?? '');
  // the book's own files use relative paths (img/…), so the folder address must end with "/"
  if (!rest && !url.pathname.endsWith('/')) return new Response(null, { status: 301, headers: { Location: `${url.pathname}/` } });
  const path = rest || 'index.html';
  const type = contentType(path);
  if (!SAFE_PATH.test(path) || !type) return notFound();
  const d = await db();
  const o = await d.prepare('SELECT code FROM orders WHERE book_token = ? AND book_files > 0').bind(token).first<{ code: string }>();
  if (!o) return notFound();
  const body = await env.PHOTOS.get(bookKey(o.code, path), 'arrayBuffer');
  if (!body) return notFound();
  return new Response(body, {
    headers: {
      'Content-Type': type,
      // pages always fresh (a re-upload shows at once); pictures and fonts kept a little in the parent's browser only
      'Cache-Control': path.endsWith('.html') ? 'no-cache' : 'private, max-age=600',
    },
  });
};
