// Furigana: the reading of each kanji run above it. Pure; the readings come from the tokenizer in ja.worker.ts.

export type RubyPart = { text: string; rt?: string };
/** A token of Japanese text: its reading in katakana ("" when unknown), and whether it is a word (not punctuation). */
export type JaToken = { surface: string; reading: string; word: boolean };

const HAN = "\\p{Script=Han}々〆ヶ";
const hanRe = new RegExp(`[${HAN}]`, "u");
const runsRe = new RegExp(`[${HAN}]+|[^${HAN}]+`, "gu");
export const hasKanji = (s: string) => hanRe.test(s);
export const toHiragana = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** One word with its reading: each kanji run gets the part of the reading between the kana around it.
 *  食べる + タベル → 食(た)べる; お茶 + オチャ → お茶(ちゃ). A reading that doesn't fit goes over the whole word. */
export function rubyParts(surface: string, reading: string): RubyPart[] {
  const r = toHiragana(reading);
  if (!hasKanji(surface) || !r) return [{ text: surface }];
  const runs = surface.match(runsRe)!;
  const m = new RegExp(`^${runs.map((x) => (hasKanji(x) ? "(.+?)" : `(${escape(toHiragana(x))})`)).join("")}$`, "u").exec(r);
  if (!m) return toHiragana(surface) === r ? [{ text: surface }] : [{ text: surface, rt: r }];
  return runs.map((x, i) => (hasKanji(x) ? { text: x, rt: m[i + 1] } : { text: x }));
}

/** A tokenized text as ruby parts, with the kana and punctuation between kanji merged into plain runs. */
export function furigana(tokens: JaToken[]): RubyPart[] {
  const out: RubyPart[] = [];
  for (const p of tokens.flatMap((t) => rubyParts(t.surface, t.reading))) {
    const last = out[out.length - 1];
    if (!p.rt && last && !last.rt) last.text += p.text;
    else out.push({ ...p });
  }
  return out;
}
