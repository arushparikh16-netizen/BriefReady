// The fixed decision checklist. Missing decisions come from here, not from a model.
import type { Kind, ProjectType, SlotDef, SlotId } from './types';

export const SLOT_DEFS: SlotDef[] = [
  { id: 'features', title: 'Key features', decision: 'What must it do?', priority: 1, types: ['website', 'app', 'general'],
    question: 'What should it be able to do? Please list the must-have features.' },
  { id: 'pages', title: 'Pages / screens', decision: 'Which pages or screens are needed?', priority: 1, types: ['website', 'app'],
    question: 'Which pages or screens do you need (for example Home, About, Menu, Contact)?' },
  { id: 'deadline', title: 'Deadline', decision: 'By when, and is the date fixed?', priority: 1, types: 'all',
    question: 'When do you need this by, and is that date fixed? What happens if it slips?' },
  { id: 'budget', title: 'Budget', decision: 'What is the budget?', priority: 1, types: 'all',
    question: 'What budget (or range) do you have in mind for this?' },
  { id: 'content', title: 'Content (text, photos, logo)', decision: 'Who provides the content?', priority: 2, types: 'all',
    question: 'Who will provide the text, photos, logo and other content, and when?' },
  { id: 'style', title: 'Visual style', decision: 'What should it look like?', priority: 2, types: ['website', 'app', 'design'],
    question: 'Can you share 2 or 3 examples you like (links are fine), plus any brand colours or logo?' },
  { id: 'revisions', title: 'Revisions and approval', decision: 'How many rounds of changes, who approves?', priority: 2, types: 'all',
    question: 'How many rounds of changes should be included, and who gives the final approval?' },
  { id: 'done', title: 'Definition of done', decision: 'How do we agree it is finished?', priority: 2, types: 'all',
    question: 'How will we both agree the work is finished? What must be true for you to accept it?' },
  { id: 'hosting', title: 'Hosting, domain and platform', decision: 'Where does it live?', priority: 3, types: ['website', 'app'],
    question: 'Do you already have a domain name and hosting, or should these be set up? Any platform you want (for example WordPress or Shopify)?' },

  // project-type packs
  { id: 'cms', title: 'Content updates after launch', decision: 'Who edits the site later?', priority: 2, types: ['website'],
    question: 'After launch, who will update the content, and do you need a way to edit it yourself?' },
  { id: 'analytics', title: 'Analytics and SEO', decision: 'Tracking and search visibility?', priority: 3, types: ['website'],
    question: 'Do you need analytics or search-engine (SEO) setup?' },
  { id: 'platforms', title: 'Platforms', decision: 'Android, iOS, web?', priority: 1, types: ['app'],
    question: 'Which platforms must it run on: Android, iOS, web, or all of them?' },
  { id: 'backend', title: 'Data and integrations', decision: 'Stored data, accounts, other systems?', priority: 2, types: ['app'],
    question: 'Does it need to store data, have user accounts, or connect to other systems or services?' },
  { id: 'store', title: 'Store publishing', decision: 'App Store / Play Store?', priority: 3, types: ['app'],
    question: 'Should it be published to the App Store or Play Store, and who owns the developer accounts?' },
  { id: 'formats', title: 'Sizes and file formats', decision: 'Which sizes, which files?', priority: 1, types: ['design'],
    question: 'Which sizes and file formats do you need (for example print PDF, social post size, SVG, PNG)?' },
  { id: 'brandassets', title: 'Brand assets', decision: 'Logo, fonts, colours?', priority: 2, types: ['design'],
    question: 'Do you have a logo, fonts and brand colours I should follow?' },
  { id: 'usage', title: 'Where it will be used', decision: 'Print, web, social?', priority: 3, types: ['design'],
    question: 'Where will it be used: print, website, social media, or somewhere else?' },
  { id: 'length', title: 'Length and format', decision: 'How long?', priority: 1, types: ['content'],
    question: 'How long should it be (words, pages or minutes), and in what format?' },
  { id: 'tone', title: 'Audience and tone', decision: 'Who is it for, what voice?', priority: 2, types: ['content'],
    question: 'Who is the audience, and what tone should it have (formal, friendly, technical)?' },
  { id: 'sources', title: 'Sources and fact-checking', decision: 'Material and checks?', priority: 2, types: ['content'],
    question: 'Will you provide source material, and who checks the facts before publishing?' },
];

export const SLOT_BY_ID: Record<SlotId, SlotDef> = Object.fromEntries(SLOT_DEFS.map((s) => [s.id, s]));

export function slotsFor(type: ProjectType): SlotDef[] {
  return SLOT_DEFS.filter((s) => s.types === 'all' || s.types.includes(type));
}

export const KIND_TO_SLOT: Partial<Record<Kind, SlotId>> = {
  page: 'pages',
  feature: 'features',
  deadline: 'deadline',
  urgency: 'deadline',
  budget: 'budget',
  content: 'content',
  platform: 'hosting',
  style: 'style',
  revisions: 'revisions',
  done: 'done',
};

/** Detectors for pack-specific slots (and a few base ones): a match means the client stated something. */
export const SLOT_DETECTORS: { slot: SlotId; kind: Kind; re: RegExp; label: string }[] = [
  { slot: 'platforms', kind: 'constraint', label: 'Platform', re: /\b(?:android|ios|iphone|ipad|cross[- ]platform|both\s+(?:android|ios)|play\s+store|app\s+store)\b/gi },
  { slot: 'store', kind: 'constraint', label: 'Store publishing', re: /\b(?:publish(?:ed)?\s+(?:to|on)\s+(?:the\s+)?(?:app|play)\s+store|app\s+store\s+(?:listing|submission)|play\s+store\s+(?:listing|submission))\b/gi },
  { slot: 'backend', kind: 'constraint', label: 'Data / integration', re: /\b(?:database|backend|back-end|rest\s+api|third[- ]party\s+api|integrat(?:e|ion|ions)\s+with\s+\w+|sync\s+with\s+\w+)\b/gi },
  { slot: 'formats', kind: 'constraint', label: 'Format', re: /\b(?:pdf|png|svg|jpe?g|a[0-6]|\d{2,4}\s?[x×]\s?\d{2,4}(?:\s?(?:px|mm|cm|in))?|vector|print[- ]ready)\b/gi },
  { slot: 'brandassets', kind: 'constraint', label: 'Brand assets', re: /\b(?:brand\s+(?:guide(?:lines)?|kit|book)|(?:we|i)\s+have\s+(?:a\s+|our\s+)?(?:logo|fonts?|brand))\b/gi },
  { slot: 'usage', kind: 'constraint', label: 'Usage', re: /\b(?:for\s+print|for\s+web|for\s+social(?:\s+media)?|for\s+instagram|billboard|print(?:ed)?\s+on)\b/gi },
  { slot: 'length', kind: 'constraint', label: 'Length', re: /\b\d[\d,]*\s*(?:words?|characters?|minutes?|mins?|pages?)\b/gi },
  { slot: 'tone', kind: 'constraint', label: 'Tone', re: /\b(?:tone\s+(?:of\s+voice\s+)?(?:is|should\s+be)\s+\w+|(?:formal|casual|friendly|technical|conversational)\s+(?:tone|voice|style)|target\s+audience|audience\s+(?:is|are))\b/gi },
  { slot: 'sources', kind: 'constraint', label: 'Sources', re: /\b(?:sources?\s+(?:will\s+be\s+)?(?:provided|attached|shared)|(?:i|we)\s+will\s+(?:send|share|provide)\s+(?:the\s+)?(?:research|sources?|references?|notes|brief))\b/gi },
  { slot: 'cms', kind: 'feature', label: 'Content updates', re: /\b(?:update\s+(?:it|the\s+(?:site|content|website))\s+(?:myself|ourselves)|edit\s+(?:it|the\s+(?:site|content))\s+(?:myself|ourselves))\b/gi },
  { slot: 'analytics', kind: 'feature', label: 'Analytics', re: /\b(?:google\s+analytics|analytics\s+setup|tracking\s+pixel|search\s+console)\b/gi },
];
