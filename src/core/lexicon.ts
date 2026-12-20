// Written lexicons: vague terms, negation / hedge / condition cues, features, pages, deliverable types.
// Everything here is deterministic and explainable - no model involved.

export const NUMBER_WORDS = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty';

/** Words that make a point vague. term -> kind of vagueness. */
export const VAGUE_STYLE = [
  'modern', 'clean', 'simple', 'minimal', 'minimalist', 'professional', 'nice', 'beautiful', 'attractive', 'elegant',
  'sleek', 'stylish', 'fresh', 'eye-catching', 'catchy', 'user-friendly', 'user friendly', 'intuitive', 'premium', 'classy',
  'trendy', 'cool', 'good-looking', 'good looking', 'fancy', 'easy to use', 'looks good', 'look good', 'high quality',
  'high-quality', 'amazing', 'awesome', 'engaging', 'creative',
];

export const VAGUE_URGENCY = [
  'asap', 'as soon as possible', 'urgent', 'urgently', 'quickly', 'quick', 'fast', 'soon', 'immediately', 'right away',
  'rush', 'in no time', 'at the earliest', 'earliest', 'yesterday', 'shortly',
];

export const VAGUE_BUDGET = [
  'cheap', 'cheaply', 'affordable', 'low budget', 'low-budget', 'tight budget', 'small budget', 'limited budget',
  'reasonable', 'budget friendly', 'budget-friendly', 'inexpensive', 'economical', 'not much', 'as low as possible',
  'lowest price', 'best price',
];

export const VAGUE_OPEN_ENDED = ['etc', 'and so on', 'and more', 'stuff like that', 'things like that', 'and such', 'or something'];

export const VAGUE_QUANTITY_RE = new RegExp(
  `\\b(a few|few|some|several|a couple of|couple of|many|multiple|lots of|a lot of|various|a number of)\\s+(?:\\w+\\s+)?(pages?|screens?|sections?|features?|products?|items?|languages?|categories|forms?|options?)\\b`,
  'gi',
);

export const ALL_VAGUE_WORDS = [...VAGUE_STYLE, ...VAGUE_URGENCY, ...VAGUE_BUDGET, ...VAGUE_OPEN_ENDED];

export function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function wordListRe(words: string[], flags = 'gi'): RegExp {
  const sorted = [...words].sort((a, b) => b.length - a.length).map(escapeRe);
  return new RegExp(`(?<![\\w-])(?:${sorted.join('|')})(?![\\w-])`, flags);
}

// ---------- cues used by Gate 2 (support check) ----------

/** Phrases that look like cues but are not (blanked before scanning). */
export const POLITE_OPENERS = new RegExp(
  [
    '(?:i\\s+was\\s+)?wondering\\s+if\\s+you\\s+(?:can|could|would)',
    '(?:do\\s+you\\s+know|let\\s+me\\s+know|tell\\s+me|ask|see|check)\\s+if\\s+you\\s+(?:can|could|would)?',
    'let\\s+me\\s+know\\s+if',
    'tell\\s+me\\s+if',
    '(?:can|could|would)\\s+you',
    'please\\s+do\\s+not\\s+forget',
    "(?:do\\s+not|don't|dont)\\s+forget",
    'no\\s+later\\s+than',
    'not\\s+later\\s+than',
    'not\\s+only',
    'no\\s+more\\s+than',
    'no\\s+problem',
    'not\\s+a\\s+problem',
    'no\\s+worries',
  ].join('|'),
  'gi',
);

export const NEGATION_RE = /(?<![\w-])(?:no|not|without|don't|dont|do\s+not|doesn't|does\s+not|never|none|won't|need\s+not|no\s+need|skip|exclude|excluding|except|isn't|aren't|can't|cannot|shouldn't|nor)(?![\w-])/gi;

export const HEDGE_RE = new RegExp(
  '(?<![\\w-])(?:maybe|might|perhaps|possibly|probably|could\\s+also|could\\s+add|could\\s+have|would\\s+be\\s+nice|nice\\s+to\\s+have|nice-to-have|if\\s+possible|if\\s+you\\s+can|if\\s+time|optional|optionally|not\\s+sure|unsure|i\\s+think|or\\s+something|something\\s+like|tentatively|let\\s*\'?s\\s+see|we\\s+will\\s+see|not\\s+certain|undecided|haven\'t\\s+decided|to\\s+be\\s+decided|tbd|tbc)(?![\\w-])',
  'gi',
);

export const CONDITION_RE = /(?<![\w-])(?:if|unless|depending\s+on|depends\s+on|provided\s+that|assuming|in\s+case|subject\s+to|whether)(?![\w-])/gi;

export const SOFT_RE = /(?<![\w-])(ideally|preferably|hopefully|around|approximately|roughly|or\s+so|give\s+or\s+take|tentative)(?![\w-])/gi;

/** Words that start a new scope for a cue ("but", "however"). */
export const SCOPE_BREAK_RE = /\s+(?:but|however|although|though|except|otherwise|whereas)\s+|[;]|\s+-\s+|\n/gi;

// ---------- deliverable types ----------

export interface DeliverableType {
  re: RegExp;
  name: string;
  project: 'website' | 'app' | 'design' | 'content' | 'general';
}

export const DELIVERABLE_TYPES: DeliverableType[] = [
  { re: /\b(?:web\s?site|web\s?app(?:lication)?|landing\s+page|online\s+store|e-?commerce\s+(?:site|store|website)|web\s+portal|portfolio\s+(?:site|website)|web\s+page|webpage)\b/gi, name: 'website', project: 'website' },
  { re: /\b(?:mobile\s+app(?:lication)?|android\s+app|ios\s+app|iphone\s+app|app(?:lication)?)\b(?!\s+form)/gi, name: 'app', project: 'app' },
  { re: /\b(?:logo|brand(?:ing)?(?:\s+(?:kit|identity|design|guidelines?))?|poster|flyer|brochure|banner|business\s+card|packaging|illustration|infographic|social\s+media\s+(?:graphics?|creatives?|posts?)|presentation|pitch\s+deck|ui\s+design|ux\s+design|mockups?|wireframes?|menu\s+(?:design|card))\b/gi, name: 'design', project: 'design' },
  { re: /\b(?:blog\s+posts?|articles?|copywriting|content\s+writing|video|animation|script|newsletter(?!\s+sign-?up)|case\s+stud(?:y|ies)|ebook|whitepaper|product\s+descriptions?|seo\s+content)\b/gi, name: 'content', project: 'content' },
  { re: /\b(?:dashboard|chatbot|plugin|extension|api|software|tool|bot|automation|script)\b/gi, name: 'software', project: 'app' },
];

// ---------- pages ----------

export const PAGE_NAMES =
  'home|about(?:\\s+us)?|contact(?:\\s+us)?|menu|services?|pricing|portfolio|gallery|blog|faq|shop|store|products?|team|testimonials?|reviews?|booking|login|checkout|landing|cart|careers?|news|events?|locations?|order(?:ing)?|thank[- ]you|privacy|terms';

export const PAGE_NAMED_RE = new RegExp(`\\b(?:${PAGE_NAMES})\\s+page\\b`, 'gi');
export const PAGE_COUNT_RE = new RegExp(`\\b(?:\\d+|${NUMBER_WORDS})[-\\s]*(?:pages?|screens?)\\b`, 'gi');
export const PAGE_MULTI_RE = /\b(?:multi[- ]?page|single[- ]?page|one[- ]?pager)\b/gi;

// ---------- features ----------

export interface FeatureDef {
  re: RegExp;
  name: string;
  /** follow-up question once the feature is confirmed */
  ask?: { text: string; priority: 1 | 2 | 3; group: string };
}

export const FEATURES: FeatureDef[] = [
  { re: /\b(?:online\s+order(?:ing|s)?|order\s+online|ordering\s+(?:system|feature|function)|take\s+orders?|orders?\s+(?:via|through|from|on)\s+(?:the\s+|our\s+)?(?:website|site|app))\b/gi, name: 'Online ordering',
    ask: { text: 'How will customers pay (online or on pickup/delivery), and is it pickup, delivery or both?', priority: 1, group: 'commerce' } },
  { re: /\b(?:online\s+payments?|payment\s+gateway|accept\s+payments?|pay\s+online|checkout|razorpay|stripe|paypal|upi\s+payments?|payments|payment\s+(?:options?|methods?|feature))\b/gi, name: 'Online payments',
    ask: { text: 'How will customers pay (online or on pickup/delivery), and is it pickup, delivery or both?', priority: 1, group: 'commerce' } },
  { re: /\b(?:shopping\s+cart|e-?commerce|online\s+store|web\s?shop|sell\s+(?:\w+\s+)?online|product\s+catalog(?:ue)?)\b/gi, name: 'Online store / catalogue',
    ask: { text: 'Roughly how many products will be sold, and who adds or updates them?', priority: 1, group: 'catalogue' } },
  { re: /\b(?:log\s?in|(?<!newsletter\s)(?<!email\s)sign\s?up|sign\s?in|user\s+accounts?|registration|authentication|user\s+profiles?|member\s+area)\b/gi, name: 'User accounts / login',
    ask: { text: 'Who should be able to sign up, and what can each type of user do?', priority: 2, group: 'accounts' } },
  { re: /\b(?:booking|bookings|reservations?|appointments?|scheduling|scheduler)\b/gi, name: 'Booking / appointments',
    ask: { text: 'What exactly can be booked, and how are availability and confirmations handled?', priority: 2, group: 'booking' } },
  { re: /\b(?:contact\s+form|enquiry\s+form|inquiry\s+form|lead\s+form|feedback\s+form)\b/gi, name: 'Contact form',
    ask: { text: 'Which email address should contact-form messages go to?', priority: 3, group: 'form' } },
  { re: /\b(?:blog|news\s+section|articles?\s+section)\b/gi, name: 'Blog',
    ask: { text: 'Who will write and publish the blog posts, and how often?', priority: 3, group: 'blog' } },
  { re: /\b(?:export(?:ing)?\s+(?:\w+\s+){0,3}?(?:to|as|in|into)\s+(?:excel|pdf|csv|word)|(?:excel|pdf|csv)\s+export|download\s+(?:as|in)\s+(?:pdf|csv|excel))\b/gi, name: 'Export / download' },
  { re: /\b(?:charts?|graphs?)\b/gi, name: 'Charts / graphs' },
  { re: /\b(?:order\s+tracking|track(?:ing)?\s+(?:of\s+)?(?:their\s+|my\s+|the\s+)?orders?|delivery\s+tracking|live\s+tracking)\b/gi, name: 'Order tracking' },
  { re: /\b(?:search\s+(?:bar|function|feature|box)|site\s+search)\b/gi, name: 'Search' },
  { re: /\b(?:live\s+chat|chat\s?bot|whats\s?app\s+(?:button|chat|integration|link))\b/gi, name: 'Chat / WhatsApp' },
  { re: /\b(?:newsletter(?:\s+sign-?up)?|mailing\s+list|email\s+sign-?up|subscribe\s+(?:form|button))\b/gi, name: 'Newsletter sign-up' },
  { re: /\b(?:admin\s+(?:panel|dashboard|area)|cms|content\s+management|edit\s+(?:the\s+)?content\s+myself|manage\s+(?:the\s+)?content)\b/gi, name: 'Admin / content editing',
    ask: { text: 'What exactly do you want to be able to edit yourself after launch (text, photos, prices, menu)?', priority: 2, group: 'admin' } },
  { re: /\b(?:dashboard|analytics|reports?|reporting)\b/gi, name: 'Dashboard / reports',
    ask: { text: 'Which numbers or reports must it show?', priority: 2, group: 'reports' } },
  { re: /\b(?:multi-?lingual|multiple\s+languages|two\s+languages|language\s+switch(?:er)?|translations?|hindi\s+and\s+english|english\s+and\s+hindi|bilingual)\b/gi, name: 'Multiple languages',
    ask: { text: 'Which languages are needed, and who provides the translations?', priority: 2, group: 'language' } },
  { re: /\b(?:photo\s+gallery|image\s+gallery|gallery)\b(?!\s+page)/gi, name: 'Image gallery' },
  { re: /\b(?:testimonials?|customer\s+reviews?|ratings?)\b(?!\s+page)/gi, name: 'Testimonials / reviews' },
  { re: /\b(?:google\s+maps?|map|directions|store\s+locator)\b/gi, name: 'Map / location' },
  { re: /\b(?:social\s+media\s+(?:links?|feed|integration|icons?)|instagram\s+feed)\b/gi, name: 'Social media links' },
  { re: /\b(?:push\s+notifications?|email\s+notifications?|notifications?)\b/gi, name: 'Notifications' },
  { re: /\b(?:file\s+uploads?|upload\s+(?:files?|photos?|documents?))\b/gi, name: 'File upload' },
  { re: /\b(?:video\s+(?:player|background|embed)|embed(?:ded)?\s+videos?)\b/gi, name: 'Video embed' },
  { re: /\b(?:seo|search\s+engine\s+optimi[sz]ation)\b/gi, name: 'SEO' },
  { re: /\b(?:mobile[- ]friendly|responsive)\b/gi, name: 'Mobile-friendly layout' },
];

// ---------- platform / hosting ----------

export const PLATFORM_RE = /\b(?:domain(?:\s+name)?|hosting|host(?:ed)?\s+(?:it|on)|dns|ssl|wordpress|shopify|wix|squarespace|webflow|woocommerce|godaddy|hostinger|aws|vercel|netlify|firebase|react(?:\s+native)?|next\.?js|flutter|django|laravel|php|node\.?js|python|swift|kotlin)\b/gi;

// ---------- colours ----------
export const COLOUR_RE = /\bcolou?rs?\s*[:\-]?\s*(?:are\s+|is\s+)?(?:(?:red|blue|green|yellow|orange|purple|pink|black|white|grey|gray|brown|teal|navy|gold|maroon|beige)(?:\s*(?:,|and|&)\s*)?)+|\b(?:red|blue|green|yellow|orange|purple|pink|black|white|grey|gray|brown|teal|navy|gold|maroon|beige)(?:\s+and\s+(?:red|blue|green|yellow|orange|purple|pink|black|white|grey|gray|brown|teal|navy|gold|maroon|beige))?\s+(?:colou?rs?|theme|palette|tones?)\b|\bbrand\s+colou?rs?\b|#[0-9a-f]{6}\b/gi;
