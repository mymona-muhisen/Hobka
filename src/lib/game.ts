import { db, now } from './db';

/**
 * لعبة البطاقات «حبكتك مع الأصحاب»: الأقسام والبطاقات والقواعد.
 * تُدار من /admin/game وتُحفظ في D1 (جدول settings، المفتاح "game").
 * صفحة اللعبة /game وواجهة /api/game تقرآن من هنا مباشرة.
 */

/** شكل البطاقة: كريمي (أسئلة)، وردي (مفاجآت)، عنابي (تحديات)، أبيض بإطار منقّط */
export type GameStyle = 'cream' | 'rose' | 'maroon' | 'white';
/** ما تفعله البطاقة في اللعب، فوق نصها */
export type CardAction = '' | 'friend' | 'pass' | 'all' | 'shield' | 'extra';

export interface GameCard {
  id: string;
  text: string;
  /** عنوان صغير فوق النص: عائلة المفاجأة أو اسم التحدي */
  title?: string;
  /** مؤقت بالثواني (0 أو فارغ = بلا مؤقت) */
  secs?: number;
  action?: CardAction;
  hidden?: boolean;
  /** يظهر مثالاً للزوار في صفحة اللعبة وهي مغلقة */
  sample?: boolean;
}

export interface GameSection {
  id: string;
  /** اسم الكومة كما يظهر في اللعب واللوحة، مثل «أسئلة» */
  name: string;
  /** الكلمة على وجه البطاقة، مثل «سؤال» */
  face: string;
  /** سطر صغير تحت اسم الكومة عند الاختيار */
  note: string;
  style: GameStyle;
  /** pick = كومة يختارها اللاعب في دوره، with = تُسحب تلقائياً مع بطاقة من كومة أخرى */
  mode: 'pick' | 'with';
  /** للنوع with: معرّف الكومة التي تُسحب معها */
  with?: string;
  hidden?: boolean;
  cards: GameCard[];
}

export interface Game {
  title: string;
  tagline: string;
  /** true = أي زائر يلعب في /game. false = يرى الزوار بطاقات الأمثلة فقط، والأدمن يلعب للتجربة */
  open: boolean;
  /** سطر يراه الزوار فوق الأمثلة واللعبة مغلقة */
  closedNote: string;
  minPlayers: number;
  maxPlayers: number;
  turns: number;
  shields: number;
  swaps: number;
  rules: string[];
  charter: string[];
  sections: GameSection[];
  updatedAt?: string;
}

export const STYLES: Record<GameStyle, string> = { cream: 'كريمي (مثل الأسئلة)', rose: 'وردي (مثل المفاجآت)', maroon: 'عنابي (مثل التحديات)', white: 'أبيض بإطار منقّط' };
export const ACTIONS: Record<CardAction, string> = {
  '': 'بطاقة عادية',
  friend: 'صديق يختاره اللاعب يجيب عنه',
  pass: 'يجيب ثم يختار من يجيب بعده',
  all: 'الكل يجيب',
  shield: 'يأخذ درعاً إضافياً',
  extra: 'بعد الإجابة تُسحب بطاقة أخرى للجميع',
};

export const SAMPLES_PER_SECTION = 4;
export const DEFAULT_CLOSED_NOTE = 'هذه بطاقات من اللعبة. المسوا البطاقة لتقلبوها، واللعبة الكاملة قريباً.';

export const LIMITS = { sections: 20, cards: 300, text: 400, title: 60, name: 40, note: 80, lines: 12 };

const rid = (p: string) => p + Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => (b % 36).toString(36)).join('');
export const newSectionId = () => rid('s-');
export const newCardId = () => rid('c-');

// ─────────────────────────────── المحتوى الأول (من النموذج التجريبي)
const Q = [
  'تفضّل أن تقرأ أفكار الناس ليوم كامل، أم أن تصبح غير مرئي لساعة؟ لماذا؟',
  'ما الشيء الذي صرت أفضل فيه هذه السنة؟',
  'ما الأكلة التي تستطيع أكلها كل يوم دون ملل؟',
  'اخترع تطبيقاً يحل مشكلة تزعجك. ما اسمه؟ وماذا يفعل؟',
  'بدأ أصدقاؤك يسخرون من زميل في مجموعة الواتساب. ماذا تكتب في المجموعة؟',
  'وعدت صديقك أن تحضر مباراته ونسيت. ماذا تقول له غداً؟',
  'ما الشيء الذي تتمنى أن يتذكره أصدقاؤك عنك بعد عشر سنوات؟',
  'زائر يأتي إلى سوريا لأول مرة. ما المكان أو الأكلة التي لا يجوز أن تفوته؟',
  'قل رأياً لا يوافقك عليه أغلب الناس.',
  'لو صرت مدير المدرسة ليوم واحد، ما أول قرار تتخذه؟',
  'ما أغرب حلم تتذكره؟',
  'لو أخذت قوة خارقة صغيرة جداً، مثل أن تجد أي شيء ضائع، فماذا تختار؟',
];
const S: [string, string, number?, CardAction?][] = [
  ['بالصوت', 'أجب غناءً، على لحن أغنية تعرفها.'],
  ['بالصوت', 'أجب همساً، كأنك تقول سراً خطيراً.'],
  ['بالصوت', 'أجب كأنك مذيع يقرأ خبراً عاجلاً.'],
  ['بالصوت', 'أجب كأنك معلّق مباراة في الدقيقة الأخيرة.'],
  ['بالصوت', 'أجب بصوت روبوت.'],
  ['باللهجة والأسلوب', 'أجب بلهجة غير لهجتك: حلبية أو مصرية أو خليجية أو أي لهجة تختارها.'],
  ['باللهجة والأسلوب', 'أجب بالفصحى، كأنك شاعر يلقي قصيدة.'],
  ['باللهجة والأسلوب', 'أجب كأنك تعلن عن منتج في إعلان تلفزيوني.'],
  ['باللهجة والأسلوب', 'أجب كأنك ترسل رسالة صوتية لصديقك.'],
  ['بالجسم', 'أجب بلا كلام، بالتمثيل فقط، والباقون يحزرون.'],
  ['بالجسم', 'أجب بوجهك فقط، دون يدين ولا كلام.'],
  ['بالجسم', 'ارسم إجابتك في الهواء بإصبعك.'],
  ['بالجسم', 'أجب بالتصوير البطيء: كل كلمة وكل حركة ببطء شديد.'],
  ['بالقيود', 'أجب بثلاث كلمات فقط.'],
  ['بالقيود', 'أجب خلال 5 ثوانٍ، واللاعبون يعدّون معك.', 5],
  ['بالقيود', 'أجب دون أن تقول كلمة «أنا».'],
  ['تغيير من يجيب', 'صديق تختاره يجيب عنك كما يتوقع، وأنت تقول «صح» أو «خطأ».', 0, 'friend'],
  ['تغيير من يجيب', 'الكل يجيب عن السؤال بكلمة واحدة.', 0, 'all'],
  ['تغيير من يجيب', 'أجب، ثم اختر من يجيب عن نفس السؤال بعدك.', 0, 'pass'],
  ['مفاجأة حبّوك', 'أجب بطريقتك العادية، وخذ درعاً إضافياً.', 0, 'shield'],
  ['تغيير من يجيب', 'أجب، ثم اسحب سؤالاً آخر ويجيب عنه الجميع.', 0, 'extra'],
];
const C: [string, string, number?][] = [
  ['ولكن فجأة', 'قصة بالدور، جملة لكل لاعب، وكل جملة تبدأ بـ«ولكن فجأة...». دورتان.'],
  ['العدّ السحري', 'عدّوا من 1 إلى 10، كل رقم يقوله لاعب واحد دون اتفاق. إذا تكلم اثنان معاً تبدؤون من جديد.'],
  ['خطة إنقاذ', 'ضاع هاتف صديقكم في رحلة مدرسية. أمامكم دقيقة لتتفقوا على خطة من 3 خطوات.', 60],
  ['فرقة بلا آلات', 'كل لاعب يصنع صوتاً بفمه أو يديه، وتعزفون معاً 10 ثوانٍ من أغنية يختارها صاحب الدور.', 10],
  ['ثلاثة مشتركة', 'اكتشفوا خلال دقيقة 3 أشياء تحبونها جميعاً: أكلة، لعبة، مكان...', 60],
  ['رتّبوا أنفسكم', 'بلا كلام، رتّبوا أنفسكم حسب شهر الميلاد بالأصابع والإشارات.'],
  ['فيلم من ثلاث لقطات', 'صاحب الدور يمثّل مشهداً من 3 لقطات والباقون يحزرون: هدف في الدقيقة الأخيرة، أو أول يوم في مدرسة جديدة.'],
  ['المرآة', 'اختر صديقاً يكون مرآتك. تحرّك ببطء 30 ثانية وهو يقلّدك، ثم تتبادلان.', 30],
];

export function defaultGame(): Game {
  const SAMPLE = new Set(['q1', 's1', 'c3']);
  const card = (id: string, text: string, title = '', secs = 0, action: CardAction = ''): GameCard => {
    const c: GameCard = { id, text };
    if (SAMPLE.has(id)) c.sample = true;
    if (title) c.title = title;
    if (secs) c.secs = secs;
    if (action) c.action = action;
    return c;
  };
  return {
    title: 'حبكتك مع الأصحاب',
    tagline: 'لعبة بطاقات جماعية للأصدقاء من عمر 10 إلى 13 سنة',
    open: false,
    closedNote: DEFAULT_CLOSED_NOTE,
    minPlayers: 3,
    maxPlayers: 6,
    turns: 20,
    shields: 2,
    swaps: 1,
    rules: [
      'ثلاث كومات في الوسط: أسئلة ومفاجآت وتحديات.',
      'أصغر لاعب يبدأ، والدور يمرّ إلى اليمين.',
      'في دورك اختر: سؤال ومعه مفاجأة، أو تحدٍّ.',
      'تبدّل المفاجأة مرة واحدة في اللعبة، ولك درعان تتخطى بهما أي بطاقة.',
      'تنتهي اللعبة بعد 20 دوراً أو 20 دقيقة.',
    ],
    charter: [
      'لا أحد مجبر، والدرع متاح دائماً.',
      'نضحك مع بعض، ولا نضحك على بعض. نقلّد اللهجات والأصوات بمحبة، لا بسخرية.',
      'لا لمس في أي تحدٍّ.',
      'ما يُقال في اللعب يبقى في اللعب، إلا إذا كان أحد حزيناً أو في خطر، فنخبر كبيراً نثق به.',
    ],
    sections: [
      { id: 'questions', name: 'أسئلة', face: 'سؤال', note: 'ومعه بطاقة مفاجأة', style: 'cream', mode: 'pick', cards: Q.map((t, i) => card(`q${i + 1}`, t)) },
      { id: 'surprises', name: 'مفاجآت', face: 'مفاجأة', note: 'تحدد طريقة الإجابة', style: 'rose', mode: 'with', with: 'questions', cards: S.map(([f, t, s, a], i) => card(`s${i + 1}`, t, f, s, a)) },
      { id: 'challenges', name: 'تحديات', face: 'تحدٍّ', note: 'يلعبه الجميع معاً', style: 'maroon', mode: 'pick', cards: C.map(([n, t, s], i) => card(`c${i + 1}`, t, n, s)) },
    ],
  };
}

// ─────────────────────────────── تنظيف البيانات (عند القراءة وعند الاستيراد)
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const int = (v: unknown, min: number, max: number, def: number) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : def;
};
const ID_RE = /^[a-z0-9-]{1,24}$/;
const lines = (v: unknown, def: string[]) => (Array.isArray(v) ? v.map((x) => str(x, LIMITS.text)).filter(Boolean).slice(0, LIMITS.lines) : def);

export function sanitizeGame(raw: unknown): Game {
  const def = defaultGame();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Record<string, unknown>;
  const seenS = new Set<string>();
  const sections: GameSection[] = [];
  for (const sx of Array.isArray(r.sections) ? r.sections.slice(0, LIMITS.sections) : def.sections) {
    if (!sx || typeof sx !== 'object') continue;
    const s = sx as Record<string, unknown>;
    let id = typeof s.id === 'string' && ID_RE.test(s.id) ? s.id : newSectionId();
    if (seenS.has(id)) id = newSectionId();
    seenS.add(id);
    const name = str(s.name, LIMITS.name);
    if (!name) continue;
    const seenC = new Set<string>();
    const cards: GameCard[] = [];
    for (const cx of Array.isArray(s.cards) ? s.cards.slice(0, LIMITS.cards) : []) {
      if (!cx || typeof cx !== 'object') continue;
      const c = cx as Record<string, unknown>;
      const text = str(c.text, LIMITS.text);
      if (!text) continue;
      let cid = typeof c.id === 'string' && ID_RE.test(c.id) ? c.id : newCardId();
      if (seenC.has(cid)) cid = newCardId();
      seenC.add(cid);
      const card: GameCard = { id: cid, text };
      const title = str(c.title, LIMITS.title);
      if (title) card.title = title;
      const secs = int(c.secs, 0, 600, 0);
      if (secs) card.secs = secs;
      if (typeof c.action === 'string' && c.action in ACTIONS && c.action) card.action = c.action as CardAction;
      if (c.hidden === true) card.hidden = true;
      if (c.sample === true) card.sample = true;
      cards.push(card);
    }
    const sec: GameSection = {
      id,
      name,
      face: str(s.face, LIMITS.name) || name,
      note: str(s.note, LIMITS.note),
      style: typeof s.style === 'string' && s.style in STYLES ? (s.style as GameStyle) : 'cream',
      mode: s.mode === 'with' ? 'with' : 'pick',
      cards,
    };
    if (sec.mode === 'with' && typeof s.with === 'string') sec.with = s.with;
    if (s.hidden === true) sec.hidden = true;
    sections.push(sec);
  }
  // "with" must point to an existing "pick" section; otherwise it becomes a normal pile
  for (const s of sections) {
    if (s.mode !== 'with') continue;
    const target = sections.find((x) => x.id === s.with && x.mode === 'pick');
    if (!target) { s.mode = 'pick'; delete s.with; }
  }
  const minPlayers = int(r.minPlayers, 1, 12, def.minPlayers);
  return {
    title: str(r.title, 80) || def.title,
    tagline: str(r.tagline, 160),
    open: r.open === true,
    closedNote: typeof r.closedNote === 'string' ? str(r.closedNote, 200) : DEFAULT_CLOSED_NOTE,
    minPlayers,
    maxPlayers: Math.max(minPlayers, int(r.maxPlayers, 1, 12, def.maxPlayers)),
    turns: int(r.turns, 1, 200, def.turns),
    shields: int(r.shields, 0, 10, def.shields),
    swaps: int(r.swaps, 0, 10, def.swaps),
    rules: lines(r.rules, def.rules),
    charter: lines(r.charter, def.charter),
    sections,
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : undefined,
  };
}

// ─────────────────────────────── القراءة والحفظ
const KEY = 'game';

export async function loadGame(): Promise<Game> {
  const d = await db();
  const row = await d.prepare('SELECT data FROM settings WHERE key = ?').bind(KEY).first<{ data: string }>();
  if (!row) return defaultGame();
  try { return sanitizeGame(JSON.parse(row.data)); } catch { return defaultGame(); }
}

export async function saveGame(g: Game) {
  const clean = sanitizeGame({ ...g, updatedAt: now() });
  const d = await db();
  await d
    .prepare('INSERT INTO settings (key, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at')
    .bind(KEY, JSON.stringify(clean), clean.updatedAt)
    .run();
  return clean;
}

/** ما يراه اللاعبون فقط: بلا أقسام أو بطاقات مخفية، وبلا أقسام فارغة. */
export function publicGame(g: Game) {
  const visible = g.sections
    .filter((s) => !s.hidden)
    .map((s) => ({ ...s, cards: s.cards.filter((c) => !c.hidden).map(({ hidden, ...c }) => c) }))
    .filter((s) => s.cards.length > 0);
  const pickIds = new Set(visible.filter((s) => s.mode === 'pick').map((s) => s.id));
  const sections = visible
    .filter((s) => s.mode === 'pick' || pickIds.has(s.with!))
    .map(({ hidden, ...s }) => s);
  const { updatedAt, ...rest } = g;
  return { ...rest, sections, updatedAt: updatedAt ?? null };
}
export type PublicGame = ReturnType<typeof publicGame>;

/**
 * بطاقات الأمثلة التي يراها الزوار واللعبة مغلقة: البطاقات المعلّمة «مثال» في كل قسم ظاهر
 * (حتى SAMPLES_PER_SECTION)، وإن لم تُعلَّم أي بطاقة في قسم فأول بطاقة ظاهرة فيه.
 * لا يخرج من هنا باقي محتوى اللعبة.
 */
export function sampleGame(g: Game) {
  const pub = publicGame(g);
  const sections = pub.sections.map((s) => {
    const marked = s.cards.filter((c) => c.sample);
    return { ...s, cards: (marked.length ? marked : s.cards.slice(0, 1)).slice(0, SAMPLES_PER_SECTION) };
  });
  return { ...pub, sections };
}

/** مجموعات العرض: كل بطاقة مثال من قسم «يختاره اللاعب» ومعها بطاقة من كل قسم يُسحب معه. */
export function sampleGroups(g: ReturnType<typeof sampleGame>) {
  const groups: { label: string; cards: { sec: PublicGame['sections'][number]; card: PublicGame['sections'][number]['cards'][number] }[] }[] = [];
  for (const s of g.sections.filter((x) => x.mode === 'pick')) {
    const followers = g.sections.filter((x) => x.mode === 'with' && x.with === s.id && x.cards.length);
    s.cards.forEach((card, i) => {
      const cards = [{ sec: s, card }, ...followers.map((f) => ({ sec: f, card: f.cards[i % f.cards.length] }))];
      const label = followers.length ? `${s.face} ومعه ${followers.map((f) => f.face).join(' و')}` : (s.note ? `${s.face}: ${s.note}` : s.face);
      groups.push({ label, cards });
    });
  }
  return groups;
}
