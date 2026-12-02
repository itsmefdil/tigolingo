import { Fragment } from "react";
import { useApp } from "./store";
import { furigana, hasKanji, type RubyPart } from "./furigana";
import { useJaTokens } from "./japanese";

/** Ruby parts as <ruby> elements; plain runs as text. */
export const Ruby = ({ parts }: { parts: RubyPart[] }) => <>{parts.map((p, i) => (p.rt
  ? <ruby key={i}>{p.text}<rt>{p.rt}</rt></ruby>
  : <Fragment key={i}>{p.text}</Fragment>))}</>;

/** Text with furigana over its kanji when the course is Japanese and furigana is on; any other text as it is. */
export function Furigana({ text, lang }: { text: string; lang?: string }) {
  const { s } = useApp();
  const tokens = useJaTokens(text, lang, s.furiganaOn && hasKanji(text));
  return tokens ? <Ruby parts={furigana(tokens)} /> : <>{text}</>;
}
