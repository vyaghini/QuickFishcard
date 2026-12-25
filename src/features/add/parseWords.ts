export const MAX_WORDS = 200;
export const MAX_WORD_LENGTH = 80;

export type ParsedWords = {
  words: string[]; // clean, in order, no repeats
  tooLong: string[]; // entries that are too long to be a word or expression
};

// Splits what the user typed or pasted into separate words. Line breaks, commas and semicolons
// separate words; spaces inside an entry stay, so "echar de menos" is one expression.
export function parseWordList(text: string): ParsedWords {
  const seen = new Set<string>();
  const words: string[] = [];
  const tooLong: string[] = [];
  for (const raw of text.split(/[\n\r,;]+/)) {
    const word = raw.replace(/\s+/g, ' ').trim();
    if (!word) continue;
    if (word.length > MAX_WORD_LENGTH) {
      tooLong.push(word);
      continue;
    }
    const key = word.normalize('NFC').toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    words.push(word);
  }
  return { words, tooLong };
}
