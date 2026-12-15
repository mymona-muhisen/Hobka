import type { APIRoute } from 'astro';
import { db, env } from '../../../lib/db';
import { colorKey, coloringHtml, parseColorMeta } from '../../../lib/coloring';
import type { ChildInput } from '../../../lib/order';

/*
 * A child's private coloring book at /c/<color token>/ (see lib/coloring.ts); its pages at /c/<token>/p/<n>.
 * The middleware marks /c/ as private: no indexing, no caching by default, and a strict CSP.
 */
export const prerender = false;

const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export const GET: APIRoute = async ({ params, url }) => {
  const token = String(params.token ?? '');
  if (!/^[A-Za-z0-9_-]{30,64}$/.test(token)) return notFound();
  const rest = String(params.path ?? '');
  if (!rest && !url.pathname.endsWith('/')) return new Response(null, { status: 301, headers: { Location: `${url.pathname}/` } });
  const pageNo = rest.match(/^p\/(\d{1,2})$/);
  if (rest && !pageNo) return notFound();

  const d = await db();
  const o = await d
    .prepare('SELECT code, child, color_files, color_meta FROM orders WHERE color_token = ? AND color_at IS NOT NULL')
    .bind(token)
    .first<{ code: string; child: string | null; color_files: number; color_meta: string | null }>();
  const meta = o && parseColorMeta(o.color_meta);
  if (!o || !meta) return notFound();

  if (pageNo) {
    const n = Number(pageNo[1]);
    if (n >= o.color_files) return notFound();
    const { value, metadata } = await env.PHOTOS.getWithMetadata<{ type?: string }>(colorKey(o.code, n), 'arrayBuffer');
    if (!value) return notFound();
    const type = metadata?.type && /^image\/(jpeg|png|webp)$/.test(metadata.type) ? metadata.type : 'image/jpeg';
    // the address carries the upload version (?v=), so a new upload is fetched fresh
    return new Response(value, { headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=86400' } });
  }

  let child = '';
  try { child = o.child ? String((JSON.parse(o.child) as ChildInput).name ?? '').trim().slice(0, 20) : ''; } catch {}
  const pages = Array.from({ length: o.color_files }, (_, n) => ({
    id: `${meta.v}-${n}`,
    name: meta.names[n]?.trim().slice(0, 40) || `صفحة ${n + 1}`,
    src: `/c/${token}/p/${n}?v=${meta.v}`,
  }));
  const html = coloringHtml({ ns: token.slice(0, 12), child, hobka: meta.hobka, order: false, pages });
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' } });
};
