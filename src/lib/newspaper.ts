import { db, now } from './db';
import page from '../newspaper/index.html?raw';

/*
 * جريدة حبّوك التفاعلية (src/newspaper/index.html): دفتر صفحات يتقلّب، فيه متاهة وكلمات ضائعة وظل حبّوك والفروق
 * وصِل النقاط واكمل الشكل ويومية النبتة بالصور وشهادة «بطل الأسبوع».
 * - المثال العام للجميع: /newspaper/ ، بإعدادات القصة المحفوظة في /admin/newspaper (جدول settings، المفتاح "newspaper").
 * - جريدة الطفل الخاصة: /n/<news token>/ ، تُجهّز من صفحة الطلب: نصوص القصة تبدأ من الإعدادات العامة،
 *   ويُوضع اسم الطفل وجنسه من الطلب، وتُحفظ في orders.news_meta.
 * الصور والخطوط ثابتة تحت /newspaper/img و /newspaper/fonts. شغل الطفل يُحفظ على جهازه فقط.
 */

export type NewsField = { key: keyof NewsStory; label: string; kind: 'text' | 'long' | 'lines'; max: number; hint?: string };

export interface NewsStory {
  name: string;
  gender: 'boy' | 'girl';
  story_title: string;
  value: string;
  issue: string;
  headline_kicker: string;
  headline: string;
  lead: string;
  draw_prompt: string;
  maze_title: string;
  wanted_title: string;
  wanted_body: string;
  tracker_cols: string[];
  certificate_title: string;
  certificate_reason: string;
  parent_questions: string[];
  parent_tip: string;
}

/**
 * حقول القصة كما تظهر في الأدمن، بترتيب صفحات الجريدة. {name} يُستبدل باسم الطفل،
 * و{ولد|بنت} يُختار منه حسب جنس الطفل: الكلمة قبل الخط للولد، وبعده للبنت (مثلاً {طبيب|طبيبة}).
 */
export const NEWS_FIELDS: NewsField[] = [
  { key: 'story_title', label: 'عنوان القصة', kind: 'text', max: 80, hint: 'يميّز العدد: تغييره يبدأ جريدة جديدة على جهاز الطفل' },
  { key: 'value', label: 'قيمة القصة', kind: 'text', max: 60 },
  { key: 'issue', label: 'سطر العدد تحت اسم الجريدة', kind: 'text', max: 80 },
  { key: 'headline_kicker', label: 'فوق الخبر العاجل (مكان الخبر)', kind: 'text', max: 60 },
  { key: 'headline', label: 'عنوان الخبر العاجل', kind: 'text', max: 90 },
  { key: 'lead', label: 'نص الخبر', kind: 'long', max: 600 },
  { key: 'draw_prompt', label: 'مربع صورة الخبر', kind: 'text', max: 90, hint: 'مثلاً: {ارسم|ارسمي} صورة الخبر: {name} في العيادة' },
  { key: 'maze_title', label: 'عنوان المتاهة', kind: 'text', max: 90 },
  { key: 'wanted_title', label: 'عنوان «مطلوب»', kind: 'text', max: 80 },
  { key: 'wanted_body', label: 'نص المهمة', kind: 'long', max: 400 },
  { key: 'tracker_cols', label: 'أعمدة جدول الأسبوع', kind: 'lines', max: 3, hint: 'عمود في كل سطر، حتى ٣' },
  { key: 'certificate_title', label: 'لقب الشهادة', kind: 'text', max: 60 },
  { key: 'certificate_reason', label: 'سبب الشهادة', kind: 'text', max: 120 },
  { key: 'parent_questions', label: 'أسئلة الأهل بعد القراءة', kind: 'lines', max: 5, hint: 'سؤال في كل سطر' },
  { key: 'parent_tip', label: 'نصيحة حبكة للأهل', kind: 'long', max: 600 },
];

export const defaultNewsStory = (): NewsStory => ({
  name: 'كريم',
  gender: 'boy',
  story_title: '{name}.. {الطبيبُ الصغير|الطبيبةُ الصغيرة}',
  value: 'التعاطف والإصغاء',
  issue: 'العدد الخاص {بالبطل|بالبطلة} {name}',
  headline_kicker: 'عاجل من عيادة الحيّ',
  headline: '{name} {يصبح طبيباً|تصبح طبيبةً} ليوم واحد!',
  lead: 'في يومِ «{طبيبٌ|طبيبةٌ} ليومٍ واحد»، {لبسَ|لبسَت} {name} المعطفَ الأبيض، {وعلّقَ|وعلّقَت} السمّاعةَ حولَ {رقبته|رقبتها}، {واستقبلَ أوّلَ مرضاه|واستقبلَت أوّلَ مرضاها} في عيادة الحيّ. وتقولُ مصادرُنا {إنّه طمأنَ|إنّها طمأنَت} لين الخائفة بابتسامة، {وأصغى|وأصغَت} إلى أبي سامي حتّى آخرِ كلمة.',
  draw_prompt: '{ارسم|ارسمي} صورة الخبر: {name} في العيادة',
  maze_title: '{ساعد|ساعدي} حبّوك يوصل لعيادة {الدكتور|الدكتورة} {name}!',
  wanted_title: 'مطلوب: {طبيب قلوب صغير|طبيبة قلوب صغيرة}!',
  wanted_body: 'المهمة: كل يوم {ساعد|ساعدي} شخصاً بابتسامة، أو {أصغِ|أصغي} إليه جيّداً، أو {قل|قولي} له كلمة طيّبة. المدّة: ٧ أيام. المكافأة: شهادة «{بطل|بطلة} الأسبوع».',
  tracker_cols: [
    'ابتسامة',
    'إصغاء',
    'كلمة طيّبة',
  ],
  certificate_title: '{طبيب القلوب الصغير|طبيبة القلوب الصغيرة}',
  certificate_reason: '{لأنّه أصغى للآخرين، وساعدهم من قلبه|لأنّها أصغت للآخرين، وساعدتهم من قلبها}',
  parent_questions: [
    'ليش لين كانت خايفة؟ وشو اللي طمّنها؟',
    'كيف عرفنا إنّ {name} {كان عم يسمع|كانت عم تسمع} أبو سامي منيح؟',
    'إمتى {حسّيت|حسّيتي} إنّ حدا سمعك منيح؟ وكيف كان شعورك؟',
  ],
  parent_tip: 'الإصغاء مهارة تُتعلَّم بالقدوة. هالأسبوع، لما {يحكيلكم طفلكم|تحكيلكم طفلتكم}، نزّلوا الموبايل وانظروا {لعيونه حتى يخلّص كلامه|لعيونها حتى تخلّص كلامها}، ثم أعيدوا {له|لها} بكلماتكم شو فهمتوا. هيك {بيتعلّم|بتتعلّم} إنّ الإصغاء نوع من الحب.',
});

const clip = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Keep only known fields, as strings of a sane length; anything missing comes from the defaults. */
export function sanitizeNewsStory(raw: unknown, base: NewsStory = defaultNewsStory()): NewsStory {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const out: NewsStory = { ...base, tracker_cols: [...base.tracker_cols], parent_questions: [...base.parent_questions] };
  out.name = clip(r.name, 20) || base.name;
  out.gender = r.gender === 'girl' ? 'girl' : r.gender === 'boy' ? 'boy' : base.gender;
  for (const f of NEWS_FIELDS) {
    const v = r[f.key];
    if (v === undefined) continue;
    if (f.kind === 'lines') {
      const list = (Array.isArray(v) ? v : String(v).split('\n')).map((x) => clip(x, 160)).filter(Boolean).slice(0, f.max);
      if (list.length) (out[f.key] as string[]) = list;
    } else {
      const s = f.kind === 'long' ? String(v ?? '').trim().slice(0, f.max) : clip(v, f.max);
      if (s) (out[f.key] as string) = s;
    }
  }
  return out;
}

/** Read a story from an admin form: one input per field, named as the field; lists are one item per line. */
export function newsStoryFromForm(f: FormData, base: NewsStory): NewsStory {
  const raw: Record<string, unknown> = { name: f.get('name') ?? base.name, gender: f.get('gender') ?? base.gender };
  for (const x of NEWS_FIELDS) raw[x.key] = String(f.get(x.key) ?? '');
  for (const x of NEWS_FIELDS) if (!String(raw[x.key]).trim()) throw new Error(`«${x.label}» فارغ.`);
  return sanitizeNewsStory(raw, base);
}

// ─────────────────────────────── الإعدادات العامة (المثال وبداية كل جريدة)
const KEY = 'newspaper';

export async function loadNewsDefaults(): Promise<NewsStory> {
  const d = await db();
  const row = await d.prepare('SELECT data FROM settings WHERE key = ?').bind(KEY).first<{ data: string }>();
  if (!row) return defaultNewsStory();
  try { return sanitizeNewsStory(JSON.parse(row.data)); } catch { return defaultNewsStory(); }
}

export async function saveNewsDefaults(s: NewsStory) {
  const clean = sanitizeNewsStory(s);
  const d = await db();
  await d
    .prepare('INSERT INTO settings (key, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at')
    .bind(KEY, JSON.stringify(clean), now())
    .run();
  return clean;
}

// ─────────────────────────────── جريدة الطفل (orders.news_meta)
export function parseNewsMeta(raw: string | null): NewsStory | null {
  try { return raw ? sanitizeNewsStory(JSON.parse(raw)) : null; } catch { return null; }
}

/** The newspaper page as served, with its story and absolute asset paths (a child's own copy lives under /n/<token>/). */
export function newspaperHtml(story: NewsStory, ns = '') {
  const cfg = { ...story, ...(ns ? { ns } : {}) };
  // JSON inside a <script>: no "<" (no "</script>"), and no line separators that end a JS string
  const json = JSON.stringify(cfg).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return page
    .replace('/*HOBKA_NEWS*/null/*END*/', () => json)
    .replaceAll('"img/', '"/newspaper/img/')
    .replaceAll('"fonts/', '"/newspaper/fonts/');
}
