import type { APIRoute } from 'astro';
import { env } from '../../../lib/db';
import { loadPubPages, pubKey } from '../../../lib/coloring';

/* A picture the admin uploaded as one of Hobka's coloring pages (/admin/coloring). The address carries its version (?v=). */
export const prerender = false;

const notFound = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export const GET: APIRoute = async ({ params }) => {
  const id = String(params.id ?? '');
  if (!/^[a-z0-9]{4,24}$/.test(id)) return notFound();
  const page = (await loadPubPages()).find((p) => p.id === id && !p.builtin && p.v);
  if (!page) return notFound();
  const { value, metadata } = await env.PHOTOS.getWithMetadata<{ type?: string }>(pubKey(page.id, page.v!), 'arrayBuffer');
  if (!value) return notFound();
  const type = metadata?.type && /^image\/(jpeg|png|webp)$/.test(metadata.type) ? metadata.type : 'image/jpeg';
  return new Response(value, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=86400' } });
};
