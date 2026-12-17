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
export type SectionMode = 'pick' | 'with' | 'instead';

/** نسخة البطاقات الافتراضية. ترتفع مع كل مجموعة بطاقات جديدة، لتعرض لوحة الأدمن تحميلها. */
export const DECK_VERSION = 3;

export interface GameCard {
  id: string;
  text: string;
  /** عنوان صغير فوق النص: عائلة المفاجأة أو اسم التحدي */
  title?: string;
  /** مؤقت بالثواني (0 أو فارغ = بلا مؤقت) */
  secs?: number;
  /**
   * مع المؤقت: true = الهدف أن يصمد اللاعب حتى ينتهي الوقت (مثل «ابقَ جاداً 20 ثانية»)، فانتهاء الوقت نجاح.
   * بدونها: الهدف أن ينهي قبل الوقت، فانتهاء الوقت خسارة للدور.
   */
  hold?: boolean;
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
  /**
   * pick = كومة يختارها اللاعب في دوره، with = تُسحب تلقائياً مع بطاقة من كومة أخرى،
   * instead = يسحب منها اللاعب بدلاً من بطاقة كومة أخرى إن لم يرد الإجابة («جاوب أو نفّذ تحدياً»)
   */
  mode: SectionMode;
  /** للنوعين with و instead: معرّف الكومة المرتبطة بها */
  with?: string;
  hidden?: boolean;
  cards: GameCard[];
}

export interface Game {
  title: string;
  tagline: string;
  /** true = أي زائر يلعب في /game. false = يرى الزوار بطاقات الأمثلة فقط، والأدمن يلعب للتجربة */
  open: boolean;
  /** true = يستطيع اللاعبون فتح غرفة أونلاين بالرمز (/game/online)، كل لاعب من جهازه. تتبع «open»: والزوار لا يلعبون إلا واللعبة مفتوحة */
  online: boolean;
  /** سطر يراه الزوار فوق الأمثلة واللعبة مغلقة */
  closedNote: string;
  minPlayers: number;
  maxPlayers: number;
  turns: number;
  /** دروع لكل لاعب. 0 = بلا دروع. وإن كانت أكثر من 0 يختار اللاعبون تشغيلها أو إيقافها قبل اللعب */
  shields: number;
  swaps: number;
  /** نجوم للمنافسة: الإجابة نجمة والتحدي نجمتان. يختار اللاعبون تشغيلها أو إيقافها قبل اللعب */
  stars: boolean;
  /** نسخة البطاقات التي بُنيت عليها هذه اللعبة (انظر DECK_VERSION) */
  version: number;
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

// ─────────────────────────────── البطاقات الافتراضية (النسخة 2: «جاوب أو نفّذ تحدياً»)
const Q: [string, string][] = [
  ["تفضّل؟", "تفضّل أن تقرأ أفكار الناس ليوم كامل، أم أن تصبح غير مرئي لساعة؟ لماذا؟"],
  ["تفضّل؟", "تفضّل أن تتكلم مع الحيوانات، أم أن تفهم كل لغات العالم؟"],
  ["تفضّل؟", "تفضّل أن تعيش شهراً بلا إنترنت، أم سنة كاملة بلا حلويات؟"],
  ["تفضّل؟", "تفضّل أن تكون أسرع عدّاء في المدرسة، أم أذكى طالب في صفك؟"],
  ["تفضّل؟", "تفضّل رحلة إلى الفضاء، أم رحلة إلى أعماق البحر؟ ماذا تأخذ معك؟"],
  ["تفضّل؟", "تفضّل أن ترجع يوماً واحداً إلى الماضي، أم أن ترى يوماً واحداً بعد عشرين سنة؟"],
  ["تفضّل؟", "تفضّل أن يكون لك تنين صغير، أم روبوت يساعدك في الواجبات؟"],
  ["تفضّل؟", "تفضّل أن يكون الشتاء طوال السنة، أم الصيف طوال السنة؟"],
  ["تفضّل؟", "تفضّل أن تطير ببطء مثل بالون، أم أن تركض بسرعة سيارة؟"],
  ["تفضّل؟", "تفضّل أن تعرف نهاية كل فيلم قبل أن تشاهده، أم ألا تتذكر الأفلام بعد أن تشاهدها؟"],
  ["تفضّل؟", "تفضّل أن تعيش في بيت فوق شجرة، أم في سفينة تسافر حول العالم؟"],
  ["تفضّل؟", "تفضّل أن تضحك كلما سمعت كلمة «مدرسة»، أم أن تعطس كلما سمعت كلمة «أكل»؟"],
  ["خيال", "لو أخذت قوة خارقة صغيرة جداً، مثل أن تجد أي شيء ضائع، فماذا تختار؟"],
  ["خيال", "لو صرت مدير المدرسة ليوم واحد، ما أول قرار تتخذه؟"],
  ["خيال", "اخترع تطبيقاً يحل مشكلة تزعجك. ما اسمه؟ وماذا يفعل؟"],
  ["خيال", "لو استطعت أن تكلم حيواناً واحداً، أي حيوان تختار؟ وماذا تسأله أولاً؟"],
  ["خيال", "لو صارت حياتك فيلماً، ما اسمه؟ وأي مشهد منه يضحك الناس أكثر؟"],
  ["خيال", "لو تكلّم شيء واحد في غرفتك، ماذا سيكون؟ وماذا سيقول عنك؟"],
  ["خيال", "دخلت آلة الزمن. إلى أي سنة تذهب؟ وماذا تفعل في أول ساعة؟"],
  ["خيال", "اخترع نكهة بوظة جديدة. ما مكوّناتها؟ وما اسمها؟"],
  ["خيال", "وجدت باباً سرياً في بيتكم. إلى أين يأخذك؟"],
  ["خيال", "اخترع عيداً جديداً. ما اسمه؟ وكيف يحتفل الناس به؟"],
  ["خيال", "لو كان يومك أمس فيلماً، هل هو كوميدي أم مغامرة أم رعب؟ احكِ أهم مشهد فيه."],
  ["خيال", "لو صنعت لعبة جديدة لساحة المدرسة، كيف تُلعب؟ وما قانونها الأهم؟"],
  ["رأيك", "قل رأياً لا يوافقك عليه أغلب الناس."],
  ["رأيك", "ما المادة التي تتمنى أن تضاف إلى المدرسة؟ ولماذا؟"],
  ["رأيك", "ما أفضل اختراع في التاريخ؟ وما أسوأ اختراع؟"],
  ["رأيك", "هل الواجبات المدرسية مفيدة أم مضيعة للوقت؟ أقنعنا خلال 20 ثانية."],
  ["رأيك", "ما الشيء الذي يفهمه الأطفال أفضل من الكبار؟"],
  ["رأيك", "لو كان القرار لك، ما القاعدة الجديدة التي تضيفها في البيت؟"],
  ["رأيك", "زائر يأتي إلى سوريا لأول مرة. ما المكان أو الأكلة التي لا يجوز أن تفوته؟"],
  ["رأيك", "ما أطيب أكلة في العالم؟ دافع عنها كأنك محامٍ في المحكمة."],
  ["رأيك", "ما الشيء الذي يحبه الجميع وأنت لا تفهم لماذا؟"],
  ["رأيك", "ما الذي يجعل الصديق صديقاً حقيقياً؟"],
  ["مواقف", "بدأ أصدقاؤك يسخرون من زميل في مجموعة الواتساب. ماذا تكتب في المجموعة؟"],
  ["مواقف", "وعدت صديقك أن تحضر مباراته ونسيت. ماذا تقول له غداً؟"],
  ["مواقف", "وصل طالب جديد إلى صفكم ولا يعرف أحداً. ماذا تفعل في أول استراحة؟"],
  ["مواقف", "صديقك حزين ولا يريد أن يتكلم. كيف تساعده؟"],
  ["مواقف", "وجدت محفظة فيها نقود في ساحة المدرسة. ماذا تفعل، خطوة بخطوة؟"],
  ["مواقف", "أخوك الصغير كسر شيئاً، وظنّ أهلك أنك أنت من كسره. ماذا تقول؟"],
  ["مواقف", "خسر فريقك المباراة بسبب خطأ منك. ماذا تقول للفريق؟"],
  ["مواقف", "تخاصم صديقان لك، وكل واحد يريدك في صفّه. ماذا تفعل؟"],
  ["مواقف", "نسيت واجبك، وصديقك يعرض عليك أن تنقل حلّه. ماذا تفعل؟"],
  ["مواقف", "أعطاك أحدهم هدية لم تعجبك أبداً، وهو ينتظر رأيك. ماذا تقول؟"],
  ["اعترف", "ما أطرف موقف حصل معك في المدرسة؟"],
  ["اعترف", "ما الشيء الذي كنت تخاف منه وأنت صغير، وتضحك عليه الآن؟"],
  ["اعترف", "ما أغرب حلم تتذكره؟"],
  ["اعترف", "ما آخر شيء أضحكك حتى دمعت عيناك؟"],
  ["اعترف", "ما العادة الغريبة التي تفعلها ولا يعرفها أحد هنا؟"],
  ["اعترف", "ما الشيء الذي تؤجّله دائماً إلى «بكرة»؟"],
  ["اعترف", "ما الأغنية التي تغنّيها وحدك ولا تعترف بذلك عادةً؟"],
  ["اعترف", "ما الشيء الذي تتقنه ولا يعرف أحد هنا أنك تتقنه؟"],
  ["اعترف", "ما أطرف كذبة صدّقتها وأنت صغير؟"],
  ["اعترف", "متى آخر مرة قلت فيها «أنا آسف»؟ ولماذا؟"],
  ["عنك", "ما الشيء الذي صرت أفضل فيه هذه السنة؟"],
  ["عنك", "ما الأكلة التي تستطيع أكلها كل يوم دون ملل؟"],
  ["عنك", "ما الشيء الذي تتمنى أن يتذكره أصدقاؤك عنك بعد عشر سنوات؟"],
  ["عنك", "ما الموهبة التي تتمنى أن تتعلمها خلال أسبوع واحد؟"],
  ["عنك", "من الشخص الذي تتعلم منه كثيراً؟ وماذا تعلّمت منه؟"],
  ["عنك", "ما الشيء الصغير الذي يجعل يومك أحلى؟"],
  ["عنك", "ماذا تفعل لتهدأ عندما تغضب؟"],
  ["عن الجلسة", "صف اللاعب الذي على يمينك بثلاث كلمات لطيفة."],
  ["عن الجلسة", "من يمكن أن يصبح مشهوراً من هذه الجلسة؟ وبماذا سيشتهر؟"],
  ["عن الجلسة", "أي لاعب هنا تختاره ليكون معك على جزيرة مهجورة؟ ولماذا؟"],
  ["عن الجلسة", "لو كنا فرقة موسيقية، ما اسمها؟ ومن يغنّي ومن يعزف؟"],
  ["عن الجلسة", "أي لاعب هنا يستطيع أن يقنع أي شخص بأي شيء؟ أعطنا مثالاً."],
];
const S: [string, string, number?, CardAction?][] = [
  ["بالصوت", "أجب غناءً، على لحن أغنية تعرفها."],
  ["بالصوت", "أجب همساً، كأنك تقول سراً خطيراً."],
  ["بالصوت", "أجب كأنك مذيع يقرأ خبراً عاجلاً."],
  ["بالصوت", "أجب كأنك معلّق مباراة في الدقيقة الأخيرة."],
  ["بالصوت", "أجب بصوت روبوت."],
  ["بالصوت", "أجب بصوت شخصية كرتونية تحبها، والباقون يحزرون من هي."],
  ["باللهجة والأسلوب", "أجب بلهجة غير لهجتك: حلبية أو مصرية أو خليجية أو أي لهجة تختارها."],
  ["باللهجة والأسلوب", "أجب بالفصحى، كأنك شاعر يلقي قصيدة."],
  ["باللهجة والأسلوب", "أجب كأنك تعلن عن منتج في إعلان تلفزيوني."],
  ["باللهجة والأسلوب", "أجب كأنك جدّ يحكي لأحفاده، وابدأ بـ«كان يا ما كان»."],
  ["باللهجة والأسلوب", "أجب كأنك معلّم يشرح درساً، مع سبّورة في الهواء."],
  ["بالجسم", "أجب بلا كلام، بالتمثيل فقط، والباقون يحزرون."],
  ["بالجسم", "أجب بوجهك فقط، دون يدين ولا كلام."],
  ["بالجسم", "ارسم إجابتك في الهواء بإصبعك."],
  ["بالجسم", "أجب وأنت واقف على رِجل واحدة."],
  ["بالقيود", "أجب بثلاث كلمات فقط."],
  ["بالقيود", "أجب خلال 5 ثوانٍ، واللاعبون يعدّون معك.", 5],
  ["بالقيود", "أجب، وابدأ كل جملة بـ«في الحقيقة...»."],
  ["بالقيود", "أجب دون أن تحرّك يديك أبداً."],
  ["تغيير من يجيب", "صديق تختاره يجيب عنك كما يتوقع، وأنت تقول «صح» أو «خطأ».", 0, 'friend'],
  ["تغيير من يجيب", "الكل يجيب عن السؤال بكلمة واحدة.", 0, 'all'],
  ["تغيير من يجيب", "أجب، ثم اختر من يجيب عن نفس السؤال بعدك.", 0, 'pass'],
  ["تغيير من يجيب", "أجب، ثم اسحب سؤالاً آخر ويجيب عنه الجميع.", 0, 'extra'],
  ["صادق أم مخترع؟", "أجب إجابة صادقة أو مخترعة، كما تريد. والباقون يصوّتون: صادقة أم لا؟"],
  ["صادق أم مخترع؟", "قبل أن تجيب، يحزر اللاعب على يسارك إجابتك. إن أصاب، يصفّق له الجميع."],
];
/** [الاسم، النص، المؤقت بالثواني، الصمود حتى نهاية الوقت] */
const C: [string, string, number?, boolean?][] = [
  ["لسان سريع", "قل «خيط حرير على حيط خليل» ثلاث مرات بسرعة دون خطأ."],
  ["خمسة في عشرة", "سمِّ 5 فواكه خلال 10 ثوانٍ.", 10],
  ["حيوان متخفٍّ", "مثّل حيواناً دون صوت، والباقون يحزرونه خلال 20 ثانية.", 20],
  ["وجه جاد", "يحاول الجميع إضحاكك بالكلام فقط، وأنت تبقى جاداً 20 ثانية.", 20, true],
  ["نشرة الطقس", "قدّم نشرة الطقس لهذه الغرفة الآن، كأنك مذيع على التلفزيون.", 20, true],
  ["دخول ملكي", "امشِ من طرف الغرفة إلى طرفها الآخر كأنك ملك يدخل قصره، ولوّح للجمهور."],
  ["العدّ العكسي", "عُدّ من 20 إلى 1 بأسرع ما تستطيع، دون خطأ."],
  ["قفزة وبلد", "اقفز 5 قفزات صغيرة، ومع كل قفزة قل اسم بلد."],
  ["مديح صادق", "قل لكل لاعب شيئاً حقيقياً يعجبك فيه، بجملة واحدة."],
  ["أصوات المطبخ", "قلّد 3 أصوات من المطبخ، والباقون يحزرون كل صوت."],
  ["البطل المتجمّد", "تجمّد في وضعية بطل خارق 15 ثانية، دون أن تتحرك أو تضحك.", 15, true],
  ["الضحكة المعدية", "اضحك 15 ثانية بضحكة غريبة. إن ضحك أحد معك فقد نجحت.", 15],
  ["الحروف على رِجل", "قل الحروف من الألف إلى الذال وأنت واقف على رِجل واحدة."],
  ["رقصة جديدة", "اخترع رقصة من 3 حركات، وسمّها، وعلّمها للجميع."],
  ["المحقق", "أغمض عينيك، وقل لون ملابس لاعبَين اثنين."],
  ["حكاية سريعة", "احكِ قصة تبدأ بـ«استيقظت فوجدت نفسي قطة»، خلال 30 ثانية.", 30],
  ["الإعلان", "اختر شيئاً قريباً منك، وبِعه لنا في إعلان مدته 20 ثانية.", 20, true],
  ["لا نعم ولا لا", "يسألك اللاعبون أسئلة سريعة 20 ثانية، وأنت تجيب دون أن تقول «نعم» أو «لا».", 20, true],
  ["بلا إممم", "تكلّم عن أكلتك المفضلة 30 ثانية، دون «إممم» ودون توقف.", 30, true],
  ["اللغة المخترعة", "قل «أنا أحب المدرسة كثيراً» بلغة تخترعها الآن، ثم ترجمها بالحركات."],
  ["بالمقلوب", "قل اسمك واسم أكلتك المفضلة بالمقلوب، حرفاً حرفاً."],
  ["عين الصقر", "انظر حولك، ثم أغمض عينيك وسمِّ 6 أشياء في الغرفة خلال 10 ثوانٍ.", 10],
  ["سلسلة الكلمات", "قل 8 كلمات، تبدأ كل كلمة بآخر حرف من الكلمة التي قبلها، دون توقف."],
  ["التوازن", "ضع كتاباً أو وسادة على رأسك، وامشِ 5 خطوات دون أن يقع."],
  ["التصوير البطيء", "قم من مكانك واجلس من جديد بالتصوير البطيء، ولا تنتهِ قبل 15 ثانية.", 15, true],
  ["المعلّق الرياضي", "صف ما يفعله اللاعبون الآن كأنك تعلّق على مباراة نهائية.", 20, true],
  ["خمسة وجوه", "اعمل 5 تعابير بوجهك: فرح، خوف، غضب، دهشة، نعس. والباقون يحزرون الترتيب."],
  ["حرف التحدي", "يختار اللاعب على يمينك حرفاً، وأنت تسمّي 5 حيوانات تبدأ به خلال 15 ثانية.", 15],
  ["النكتة", "قل نكتة. إن ضحك لاعبان على الأقل فقد نجحت."],
  ["توقيع بالكوع", "اكتب اسمك في الهواء بكوعك، والباقون يقرؤونه."],
  ["بالخمسات", "عُدّ من 5 إلى 100 بالخمسات خلال 20 ثانية.", 20],
  ["جدول الضرب", "أجب عن 3 أسئلة ضرب يختارها اللاعبون خلال 15 ثانية.", 15],
  ["الروبوت", "كن روبوتاً حتى يأتي دورك مرة أخرى: كل كلامك بصوت آلي."],
  ["الكلمة الممنوعة", "لا تقل كلمة «أنا» حتى يأتي دورك مرة أخرى. من يسمعك تقولها يصيح «حبّوك!»."],
  ["الصمت الذهبي", "لا تتكلم أبداً حتى يأتي دورك مرة أخرى، وتفاهم بالإشارات فقط."],
  ["ثلاث حقائق وكذبة", "قل 4 جمل عن نفسك، واحدة منها مخترعة. والباقون يحزرون أيها."],
  ["دندنة", "دندن أغنية معروفة بلا كلمات، والباقون يحزرون اسمها."],
  ["من أنا؟", "فكّر في شخصية كرتونية أو مشهورة. يسألك الباقون 5 أسئلة جوابها «نعم» أو «لا» ليحزروها."],
  ["ضحكات", "اضحك ضحكة شرير كرتوني، ثم ضحكة طفل صغير، ثم ضحكة جدّ."],
  ["الإيقاع", "صفّق إيقاعاً من 6 ضربات، وعلى اللاعب على يمينك أن يعيده كما هو."],
  ["البطل الخارق", "قدّم نفسك بطلاً خارقاً: اسمك، وقوتك، ونقطة ضعفك، خلال 20 ثانية.", 20],
  ["الطاهي العالمي", "اشرح طريقة تحضير سندويشة الزعتر كأنك أشهر طاهٍ في العالم.", 20, true],
  ["بطيء وسريع", "قل «حبكتك أحلى لعبة» بأبطأ طريقة ممكنة، ثم بأسرع طريقة."],
  ["عكس الاتجاه", "يقول اللاعبون «فوق» و«تحت» و«يمين» و«يسار» 15 ثانية، وأنت تشير بيدك إلى العكس.", 15, true],
  ["حقيبة المدرسة", "سمِّ 10 أشياء نضعها في حقيبة المدرسة خلال 15 ثانية.", 15],
  ["شاعر الجلسة", "قل بيتين قصيرين على قافية واحدة عن هذه الجلسة."],
];

export function defaultGame(): Game {
  const SAMPLE = new Set(['q1', 'q25', 'q35', 's1', 's4', 's24', 'c1', 'c5', 'c36']);
  const card = (id: string, text: string, title = '', secs = 0, action: CardAction = '', hold = false): GameCard => {
    const c: GameCard = { id, text };
    if (SAMPLE.has(id)) c.sample = true;
    if (title) c.title = title;
    if (secs) c.secs = secs;
    if (secs && hold) c.hold = true;
    if (action) c.action = action;
    return c;
  };
  return {
    title: 'حبكتك مع الأصحاب',
    tagline: 'جاوب أو نفّذ تحدياً: لعبة بطاقات للأصدقاء من عمر 10 إلى 13 سنة',
    open: false,
    online: true,
    closedNote: DEFAULT_CLOSED_NOTE,
    minPlayers: 3,
    maxPlayers: 6,
    turns: 20,
    shields: 2,
    swaps: 0,
    stars: true,
    version: DECK_VERSION,
    rules: [
      'كومتان في الوسط: أسئلة ومعها مفاجآت، وتحديات.',
      'أصغر لاعب يبدأ، والدور يمرّ إلى اليمين.',
      'في دورك اسحب سؤالاً ومعه مفاجأة، وأجب بالطريقة التي تطلبها المفاجأة.',
      'لا تريد الإجابة؟ اسحب تحدياً ونفّذه بدلاً منها.',
      'الإجابة نجمة، والتحدي نجمتان. وإن شغّلتم الدروع، يتخطى كل لاعب بها بطاقتين لا يريدهما.',
      'تنتهي اللعبة بعد 20 دوراً أو 20 دقيقة، وصاحب أكثر النجوم نجم الجلسة.',
    ],
    charter: [
      'لا أحد مجبر: من يقول «باس» يمرّ دوره دون سؤال ولا تعليق.',
      'نضحك مع بعض، ولا نضحك على بعض. نقلّد اللهجات والأصوات بمحبة، لا بسخرية.',
      'لا لمس في أي تحدٍّ، ولا أكل، ولا خروج من الغرفة.',
      'ما يُقال في اللعب يبقى في اللعب، إلا إذا كان أحد حزيناً أو في خطر، فنخبر كبيراً نثق به.',
    ],
    sections: [
      { id: 'questions', name: 'أسئلة', face: 'سؤال', note: 'ومعه بطاقة مفاجأة', style: 'cream', mode: 'pick', cards: Q.map(([t, x], i) => card(`q${i + 1}`, x, t)) },
      { id: 'surprises', name: 'مفاجآت', face: 'مفاجأة', note: 'تحدد طريقة الإجابة', style: 'rose', mode: 'with', with: 'questions', cards: S.map(([f, t, sx, a], i) => card(`s${i + 1}`, t, f, sx, a)) },
      { id: 'challenges', name: 'تحديات', face: 'تحدٍّ', note: 'لمن لا يريد الإجابة', style: 'maroon', mode: 'instead', with: 'questions', cards: C.map(([n, t, sx, hd], i) => card(`c${i + 1}`, t, n, sx, '', hd)) },
    ],
  };
}

/**
 * يضع البطاقات والقواعد الافتراضية الجديدة مكان الحالية، ويُبقي ما يخص الموقع:
 * الاسم والسطر التعريفي وفتح اللعبة للزوار وعدد اللاعبين.
 */
export function refreshDeck(g: Game): Game {
  const d = defaultGame();
  return { ...d, title: g.title, tagline: g.tagline, open: g.open, online: g.online, closedNote: g.closedNote, minPlayers: g.minPlayers, maxPlayers: g.maxPlayers };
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
      if (secs && c.hold === true) card.hold = true;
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
      mode: s.mode === 'with' || s.mode === 'instead' ? s.mode : 'pick',
      cards,
    };
    if (sec.mode !== 'pick' && typeof s.with === 'string') sec.with = s.with;
    if (s.hidden === true) sec.hidden = true;
    sections.push(sec);
  }
  // "with" and "instead" must point to an existing "pick" section; otherwise it becomes a normal pile
  for (const s of sections) {
    if (s.mode === 'pick') continue;
    const target = sections.find((x) => x.id === s.with && x.mode === 'pick');
    if (!target) { s.mode = 'pick'; delete s.with; }
  }
  const minPlayers = int(r.minPlayers, 1, 12, def.minPlayers);
  return {
    title: str(r.title, 80) || def.title,
    tagline: str(r.tagline, 160),
    open: r.open === true,
    online: r.online !== false,
    closedNote: typeof r.closedNote === 'string' ? str(r.closedNote, 200) : DEFAULT_CLOSED_NOTE,
    minPlayers,
    maxPlayers: Math.max(minPlayers, int(r.maxPlayers, 1, 12, def.maxPlayers)),
    turns: int(r.turns, 1, 200, def.turns),
    shields: int(r.shields, 0, 10, def.shields),
    swaps: int(r.swaps, 0, 10, def.swaps),
    stars: typeof r.stars === 'boolean' ? r.stars : def.stars,
    // saved before versions existed = the first deck
    version: int(r.version, 0, 1000, 1),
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

/**
 * مجموعات العرض: كل بطاقة مثال من قسم «يختاره اللاعب» ومعها بطاقة من كل قسم يُسحب معه،
 * ثم أمثلة الأقسام التي تُسحب «بدلاً منها».
 */
export function sampleGroups(g: ReturnType<typeof sampleGame>) {
  const groups: { label: string; cards: { sec: PublicGame['sections'][number]; card: PublicGame['sections'][number]['cards'][number] }[] }[] = [];
  for (const s of g.sections.filter((x) => x.mode === 'pick')) {
    const followers = g.sections.filter((x) => x.mode === 'with' && x.with === s.id && x.cards.length);
    s.cards.forEach((card, i) => {
      const cards = [{ sec: s, card }, ...followers.map((f) => ({ sec: f, card: f.cards[i % f.cards.length] }))];
      const label = followers.length ? `${s.face} ومعه ${followers.map((f) => f.face).join(' و')}` : (s.note ? `${s.face}: ${s.note}` : s.face);
      groups.push({ label, cards });
    });
    for (const x of g.sections.filter((y) => y.mode === 'instead' && y.with === s.id && y.cards.length)) {
      for (const card of x.cards) groups.push({ label: x.note ? `${x.face}: ${x.note}` : `${x.face} بدلاً من ${s.face}`, cards: [{ sec: x, card }] });
    }
  }
  return groups;
}
