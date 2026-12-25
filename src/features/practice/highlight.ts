export type Piece = { text: string; match: boolean };

const isLetter = (ch: string | undefined) => !!ch && /\p{L}/u.test(ch);

// Splits a sentence so the practised word can be highlighted. If the exact word is not in the
// sentence (it may be conjugated: "aprovechar" in "aprovechando"), it falls back to the start of
// the word and highlights the whole word that contains it.
export function splitByWord(sentence: string, word: string): Piece[] {
  const hay = sentence.toLowerCase();
  const needle = word.trim().toLowerCase();
  if (!needle) return [{ text: sentence, match: false }];

  let start = hay.indexOf(needle);
  let end = start === -1 ? -1 : start + needle.length;

  if (start === -1 && needle.length >= 6 && !needle.includes(' ')) {
    const stem = needle.slice(0, needle.length - 2);
    const at = hay.indexOf(stem);
    if (at !== -1) {
      start = at;
      end = at + stem.length;
    }
  }
  if (start === -1) return [{ text: sentence, match: false }];

  // Grow to the edges of the word, so a stem match highlights the whole conjugated form.
  while (start > 0 && isLetter(sentence[start - 1])) start--;
  while (end < sentence.length && isLetter(sentence[end])) end++;

  const pieces: Piece[] = [];
  if (start > 0) pieces.push({ text: sentence.slice(0, start), match: false });
  pieces.push({ text: sentence.slice(start, end), match: true });
  if (end < sentence.length) pieces.push({ text: sentence.slice(end), match: false });
  return pieces;
}
