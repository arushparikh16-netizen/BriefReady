// Shared data model. Used by the browser, the API and the tests.

export type Label = 'CONFIRMED' | 'UNCLEAR' | 'MISSING' | 'OUT_OF_SCOPE';

export type Kind =
  | 'deliverable'
  | 'page'
  | 'feature'
  | 'deadline'
  | 'urgency'
  | 'budget'
  | 'content'
  | 'platform'
  | 'style'
  | 'revisions'
  | 'done'
  | 'constraint'
  | 'other';

/** The decision a point belongs to (a "slot" on the decision checklist). */
export type SlotId = string;

export type Doc = 'request' | 'reply';
export type Source = 'rules' | 'ai' | 'user' | 'reply';
export type ProjectType = 'website' | 'app' | 'design' | 'content' | 'general';

export type GateName = 'exact-span' | 'support' | 'label-rule';

export interface GateResult {
  gate: GateName;
  ok: boolean; // false = the gate changed or dropped the item
  note: string;
}

export interface Item {
  id: string;
  kind: Kind;
  label: Label;
  summary: string;
  /** Verbatim text from the request (or reply). Empty for MISSING / user-entered items. */
  quote: string;
  start: number; // character offsets into the document the quote came from
  end: number;
  doc: Doc;
  reason: string;
  slot?: SlotId;
  source: Source;
  gates: GateResult[];
  conflict?: boolean;
  /** soft flag: "ideally", "preferably" ... confirmed, but not necessarily fixed */
  soft?: string;
  /** what the model/rules proposed before a gate changed it */
  proposedLabel?: Label;
  /** set when the user changed this item by hand */
  edited?: boolean;
  /** set when this item was upgraded by Reply Merge */
  mergedFromReply?: boolean;
  /** user-entered decision (no quote) */
  userEntered?: boolean;
  /** the vague word / pattern behind an Unclear item; used to pick the question */
  term?: string;
  /** normalised date, used to detect conflicting dates */
  dateKey?: string;
  /** word that introduced a date (by, before, within ...) */
  trigger?: string;
  /** group id for follow-up questions on confirmed features */
  askGroup?: string;
}

export interface Dropped {
  summary: string;
  quote: string;
  reason: string;
  source: Source;
}

export interface Analysis {
  items: Item[];
  dropped: Dropped[];
  notices: string[];
  projectType: ProjectType;
  mode: 'ai' | 'basic';
  /** why we are in basic mode, when we are */
  modeReason?: string;
  slots: SlotState[];
  text: string;
  warnings: string[];
  /** client reply text, once merged */
  reply?: string;
}

export interface SlotDef {
  id: SlotId;
  title: string; // short name used in the brief
  decision: string; // "Who provides the content?"
  question: string; // plain-language question for the client
  priority: 1 | 2 | 3;
  types: ProjectType[] | 'all';
}

export interface SlotState {
  id: SlotId;
  title: string;
  status: 'CONFIRMED' | 'UNCLEAR' | 'MISSING';
}

export interface Question {
  id: string;
  priority: 1 | 2 | 3;
  text: string;
  slot?: SlotId;
  itemId?: string;
  why: string;
  edited?: boolean;
}

export interface BriefLine {
  id: string;
  text: string;
  itemId?: string;
}

export interface BriefSection {
  id: string;
  title: string;
  lines: BriefLine[];
}

export interface ChecklistEntry {
  id: string;
  text: string;
  itemId?: string;
  done: boolean;
  edited?: boolean;
}

export interface AiItem {
  kind: Kind;
  label: 'CONFIRMED' | 'UNCLEAR';
  summary: string;
  quote: string;
  slot?: string;
}
