// Japanese text, tokenized in src/ja.worker.ts: words for tap-a-word and readings for furigana. Loaded on first use.
import { useEffect, useState } from "react";
import type { JaToken } from "./furigana";

export const isJapanese = (lang?: string) => !!lang && lang.split("-")[0] === "ja";

let worker: Worker | undefined;
let seq = 0;
const waiting = new Map<number, (t: JaToken[] | null) => void>();
const cache = new Map<string, Promise<JaToken[] | null>>();
const CACHE_MAX = 500;

/** The text's tokens, or null when the tokenizer failed (the text then shows as it is). */
export function analyze(text: string): Promise<JaToken[] | null> {
  let p = cache.get(text);
  if (p) return p;
  if (!worker) {
    worker = new Worker(new URL("./ja.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data: m }: MessageEvent<{ id: number; tokens?: JaToken[]; error?: string }>) => {
      if (m.error) console.warn("ja tokenizer", m.error);
      waiting.get(m.id)?.(m.tokens ?? null);
      waiting.delete(m.id);
    };
  }
  const id = ++seq;
  p = new Promise((ok) => { waiting.set(id, ok); worker!.postMessage({ id, text }); });
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
  cache.set(text, p);
  return p;
}

/** Tokens of `text` once ready; null before that, outside Japanese, or when `on` is false. */
export function useJaTokens(text: string, lang: string | undefined, on = true): JaToken[] | null {
  const want = on && isJapanese(lang) && !!text.trim();
  const [got, setGot] = useState<{ text: string; tokens: JaToken[] | null } | null>(null);
  useEffect(() => {
    if (!want) return;
    let live = true;
    analyze(text).then((tokens) => { if (live) setGot({ text, tokens }); });
    return () => { live = false; };
  }, [text, want]);
  return want && got?.text === text ? got.tokens : null;
}
