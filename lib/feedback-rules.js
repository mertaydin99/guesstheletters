// Feedback kinds and limits (shared by the page and the server). No dependencies.

/** About a word in a game (from its word list). */
export const WORD_FEEDBACK = ['wrong_word', 'wrong_meaning', 'offensive', 'other'];
/** General (footer link). */
export const GENERAL_FEEDBACK = ['bug', 'idea', 'word', 'other'];
export const FEEDBACK_KINDS = [...new Set([...WORD_FEEDBACK, ...GENERAL_FEEDBACK])];
export const FEEDBACK_MAX = 600;
