// What a typed or pasted line should do when it is added from the quick-add bar.
export type QuickAddInput =
  { kind: 'empty' } | { kind: 'word'; word: string } | { kind: 'list'; text: string }; // several words: better handled by the Add Words screen

export function readQuickAddInput(raw: string): QuickAddInput {
  const text = raw.trim();
  if (!text) return { kind: 'empty' };
  // One word or one short expression ("echar de menos") is a word. Line breaks, commas and
  // semicolons mean the user pasted a list.
  if (/[\n\r,;]/.test(text)) return { kind: 'list', text };
  return { kind: 'word', word: text.replace(/\s+/g, ' ') };
}
