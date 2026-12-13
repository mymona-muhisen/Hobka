import { env } from './db';

/*
 * A child's interactive book (the folder built by story-studio/build_interactive.py) is stored file by file
 * in the PHOTOS KV namespace under `book:<order code>:<path>` and served at /s/<book token>/<path>.
 * The token is separate from the draft-review token, so the book link and the approval link differ.
 * Book files have no expiry: they stay until the admin deletes the book or the order.
 */

export const bookKey = (code: string, path: string) => `book:${code}:${path}`;

/** Relative paths inside the book folder: plain names only, no "..", no leading slash. */
export const SAFE_PATH = /^(?:[A-Za-z0-9_-][A-Za-z0-9._-]{0,80}\/){0,4}[A-Za-z0-9_-][A-Za-z0-9._-]{0,80}$/;

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  svg: 'image/svg+xml',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4', // voice notes (e.g. a roar recorded on WhatsApp) are AAC in an .m4a box
};

export const contentType = (path: string) => TYPES[path.split('.').pop()?.toLowerCase() ?? ''] ?? null;

export const BOOK_LIMITS = { files: 300, fileBytes: 10 * 1024 * 1024, totalBytes: 60 * 1024 * 1024 };

/** Remove every stored file of an order's book. Returns how many were removed. */
export async function deleteBookFiles(code: string): Promise<number> {
  let cursor: string | undefined;
  let n = 0;
  do {
    const page = await env.PHOTOS.list({ prefix: `book:${code}:`, cursor });
    await Promise.all(page.keys.map((k) => env.PHOTOS.delete(k.name)));
    n += page.keys.length;
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return n;
}
