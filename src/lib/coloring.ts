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

/**
 * Stored in orders.color_meta. Page n is stored under colorKey(code, keys[n]); a page's id in the app is `${v}-${key}`.
 * A replaced page gets a new key, so a child's saved coloring of the old picture does not land on the new one.
 * Books made before `keys` existed use keys 0..n-1.
 */
export type ColorMeta = { names: string[]; hobka: boolean; v: string; keys: number[] };

export function parseColorMeta(raw: string | null, files = 0): ColorMeta | null {
  try {
    const m = raw ? (JSON.parse(raw) as Partial<ColorMeta>) : null;
    if (!m || !Array.isArray(m.names)) return null;
    const keys = Array.isArray(m.keys) ? m.keys.map(Number).filter((k) => Number.isInteger(k) && k >= 0) : Array.from({ length: files }, (_, i) => i);
    return { names: m.names.map((x) => (x == null ? '' : String(x))), hobka: m.hobka !== false, v: String(m.v ?? ''), keys };
  } catch {
    return null;
  }
}

// ─────────────── Hobka's own pages (the public demo, and every child's book unless left out)
/** The pages drawn inside src/coloring/index.html, by id. */
export const BUILTIN_PAGES = [
  { id: 'aws', name: 'أوس بطل حبكة', img: '/coloring/img/page-aws.png' },
  { id: 'mama', name: 'مع أمّي', img: '/coloring/img/page-mama.png' },
  { id: 'pot', name: 'أصيص الغيمة' },
  { id: 'box', name: 'صندوق حبكة' },
  { id: 'house', name: 'بيت الحكايات' },
  { id: 'doctor', name: 'الطبيب الصغير' },
  { id: 'hearts', name: 'قلوب ونجوم' },
] as const;
/** One of Hobka's pages: a built-in drawing (`builtin`) or a picture the admin uploaded (`v`, stored under pubKey(id, v)). */
export type PubPage = { id: string; name: string; builtin?: boolean; v?: string };
const PUB_INDEX = 'colorpub:index';
export const pubKey = (id: string, v: string) => `colorpub:${id}:${v}`;
export const defaultPubPages = (): PubPage[] => BUILTIN_PAGES.map((b) => ({ id: b.id, name: b.name, builtin: true }));

/** The admin's list of Hobka pages (/admin/coloring); the built-in drawings until the admin changes it. */
export async function loadPubPages(): Promise<PubPage[]> {
  const list = await env.PHOTOS.get<PubPage[]>(PUB_INDEX, 'json').catch(() => null);
  if (!Array.isArray(list)) return defaultPubPages();
  return list.filter((p) => p && typeof p.id === 'string' && (p.builtin ? BUILTIN_PAGES.some((b) => b.id === p.id) : typeof p.v === 'string'));
}
export const savePubPages = (list: PubPage[]) => env.PHOTOS.put(PUB_INDEX, JSON.stringify(list));
/** null = back to the built-in drawings */
export const resetPubPages = () => env.PHOTOS.delete(PUB_INDEX);

/** What the app needs for Hobka's pages: a built-in id, or an uploaded picture's address. */
export const pubConfig = (list: PubPage[]): HobkaPage[] =>
  list.map((p) => (p.builtin ? { hobka: p.id, name: p.name } : { id: `p-${p.id}-${p.v}`, name: p.name, src: `/coloring/p/${p.id}?v=${p.v}` }));

type HobkaPage = { hobka: string; name: string } | { id: string; name: string; src: string };
type Config = { ns?: string; child?: string; hobka?: boolean; order?: string | false; pages?: { id: string; name: string; src: string }[]; hobkaPages?: HobkaPage[] };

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
