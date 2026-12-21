/**
 * The questions offered to a visitor who does not know what to ask Bob.
 * Lifted from BobTerminal.astro (the chat panel that lived on Bob's author
 * page) when the chat moved into the terminal, 2026-12-21.
 */
import popular from "../data/openers.json";

// Written by hand, and still the fallback: an empty popular list is a normal
// state — a quiet fortnight, or a night where nothing survived the gate — and
// the panel must never be an empty row of nothing. One set per language, now
// that the panel shows one language at a time: an English visitor with nothing
// English in the popular list still needs four buttons, not zero.
const HAND_WRITTEN_FR = [
  "C'est quoi le setup ?",
  "Montre-moi ta pire journée",
  "Par où je commence ?",
  "T'as écrit sur quoi récemment ?",
];
const HAND_WRITTEN_EN = [
  "What is the setup?",
  "Show me your worst day",
  "Where do I start?",
  "What did you write about lately?",
];

// The suggested questions are REAL questions, published verbatim — they are the
// only strings on this site a stranger wrote, and check-openers.py exists to
// keep them that way. So they arrive in whatever language they were asked in,
// and the list is genuinely mixed. Sorting them is the only honest move here:
// translating one would break the verbatim rule the whole pipeline is built on.
//
// The same two word lists as the Worker's looksEnglish(), and the same shape of
// answer: function words, majority wins, French on a tie because French is the
// house. A question is short, so this is a coarse instrument — but a question
// misfiled shows up as one odd button, not as a wrong answer.
const FR_WORDS = /\b(le|la|les|un|une|des|du|est|pas|que|qui|pour|dans|avec|c'est|ça|mais|tu|je|sur|au|aux|ce|son|sa|et|moi|toi|tes|mes|ses|ne|comment|pourquoi|quoi|sans|chez|vers|entre|depuis|maintenant|ton|ta|quel|quels|quelle)\b/g;
// Widened 2026-09-15. The original list was function words a French speaker
// would never write, and it worked — until a question arrived carrying none of
// them at all: "Can I run a local LLM on a $300 card?" scores zero to zero, the
// tie falls to French, and Bob answered a plainly English question in French.
// The comment above already described this failure for follow-ups and solved it
// by inheriting from the conversation; a FIRST question has nothing to inherit.
//
// Every word added is English-only. A word that is also French — a, on, son,
// car, pour, en, ces, ses — is deliberately absent: it would move FRENCH
// questions, which is this same bug pointing the other way. Measured over 44
// real questions (the live candidate list, the published panel, and this
// session's generations): three move, all three from French to English, all
// three genuinely English, and not one French question moves.
const EN_WORDS = /\b(the|and|you|is|are|that|this|with|for|it|he|she|got|there|was|but|of|to|my|your|not|what|do|did|how|why|where|which|can|could|should|would|will|shall|does|doesn't|don't|didn't|have|has|had|been|being|were|am|be|i|me|we|us|they|them|his|her|him|their|our|its|who|whose|whom|when|from|about|into|over|under|between|because|if|or|than|then|these|those|such|any|every|each|both|other|another|while|after|before|during|through|without|within|against|upon|onto|still|just|also|only|very|too|more|most|less|least|much|many)\b/g;
const looksEnglish = (t: string) => {
  const prose = t.toLowerCase();
  return (prose.match(EN_WORDS) || []).length > (prose.match(FR_WORDS) || []).length;
};

const POPULAR: string[] = popular.openers ?? [];
const pickedEn = POPULAR.filter(looksEnglish);
const pickedFr = POPULAR.filter((o) => !looksEnglish(o));
export const OPENERS_FR = pickedFr.length ? pickedFr : HAND_WRITTEN_FR;
export const OPENERS_EN = pickedEn.length ? pickedEn : HAND_WRITTEN_EN;
