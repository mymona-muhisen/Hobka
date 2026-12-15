import { env } from './db';
import page from '../coloring/index.html?raw';

/*
 * Digital coloring book with Habbouk (src/coloring/index.html).
 * - Public demo, one link for everyone: /coloring/ (Hobka's own pages only).
 * - A child's private book: /c/<color token>/, made by the admin on the order page. It holds the pages the admin
 *   uploaded for that child (stored in the PHOTOS KV namespace under `color:<order code>:<n>`), the child's name,
 *   and Hobka's pages unless the admin left them out.
 * The page itself has no way to add pictures: only the admin can.
 * Pictures and fonts are static, under /coloring/img and /coloring/fonts.
 */

export const colorKey = (code: string, n: number) => `color:${code}:${n}`;

export const COLOR_LIMITS = { pages: 20, pageBytes: 3 * 1024 * 1024 };

/** Stored in orders.color_meta. `v` changes on every upload, so a child's saved coloring of an old page does not land on a new one. */
export type ColorMeta = { names: string[]; hobka: boolean; v: string };

export function parseColorMeta(raw: string | null): ColorMeta | null {
  try {
    const m = raw ? (JSON.parse(raw) as ColorMeta) : null;
    return m && Array.isArray(m.names) ? { names: m.names.map(String), hobka: m.hobka !== false, v: String(m.v ?? '') } : null;
  } catch {
    return null;
  }
}

type Config = { ns?: string; child?: string; hobka?: boolean; order?: string | false; pages?: { id: string; name: string; src: string }[] };

/** The coloring page as served, with its config and absolute asset paths (the private book lives under /c/<token>/). */
export function coloringHtml(cfg: Config | null) {
  // JSON inside a <script>: no "<" (no "</script>"), and no line separators that end a JS string
  const json = cfg ? JSON.stringify(cfg).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029') : 'null';
  return page
    .replace('/*HOBKA_CONFIG*/null/*END*/', () => json)
    .replaceAll('"img/', '"/coloring/img/')
    .replaceAll('"fonts/', '"/coloring/fonts/');
}

/** Remove every uploaded page of an order's coloring book. */
export async function deleteColorFiles(code: string): Promise<number> {
  let cursor: string | undefined;
  let n = 0;
  do {
    const list = await env.PHOTOS.list({ prefix: `color:${code}:`, cursor });
    await Promise.all(list.keys.map((k) => env.PHOTOS.delete(k.name)));
    n += list.keys.length;
    cursor = list.list_complete ? undefined : list.cursor;
  } while (cursor);
  return n;
}
