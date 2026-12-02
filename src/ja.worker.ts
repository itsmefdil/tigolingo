// Japanese tokenizer (kuromoji, IPAdic): words and their readings, for furigana and tap-a-word. Runs here because
// building the dictionary takes a second or two and ~100 MB; it starts on the first Japanese text and stays loaded.
import kuromoji from "kuromoji";
import Loader from "kuromoji/src/loader/BrowserDictionaryLoader.js";
import type { JaToken } from "./furigana";

// Shipped with the app (Vite copies each file it is pointed at), so it works offline. ~17 MB gzipped.
const DICT: Record<string, string> = {
  "base.dat.gz": new URL("../node_modules/kuromoji/dict/base.dat.gz", import.meta.url).href,
  "check.dat.gz": new URL("../node_modules/kuromoji/dict/check.dat.gz", import.meta.url).href,
  "tid.dat.gz": new URL("../node_modules/kuromoji/dict/tid.dat.gz", import.meta.url).href,
  "tid_pos.dat.gz": new URL("../node_modules/kuromoji/dict/tid_pos.dat.gz", import.meta.url).href,
  "tid_map.dat.gz": new URL("../node_modules/kuromoji/dict/tid_map.dat.gz", import.meta.url).href,
  "cc.dat.gz": new URL("../node_modules/kuromoji/dict/cc.dat.gz", import.meta.url).href,
  "unk.dat.gz": new URL("../node_modules/kuromoji/dict/unk.dat.gz", import.meta.url).href,
  "unk_pos.dat.gz": new URL("../node_modules/kuromoji/dict/unk_pos.dat.gz", import.meta.url).href,
  "unk_map.dat.gz": new URL("../node_modules/kuromoji/dict/unk_map.dat.gz", import.meta.url).href,
  "unk_char.dat.gz": new URL("../node_modules/kuromoji/dict/unk_char.dat.gz", import.meta.url).href,
  "unk_compat.dat.gz": new URL("../node_modules/kuromoji/dict/unk_compat.dat.gz", import.meta.url).href,
  "unk_invoke.dat.gz": new URL("../node_modules/kuromoji/dict/unk_invoke.dat.gz", import.meta.url).href,
};

async function gunzip(b: Uint8Array): Promise<ArrayBuffer> {
  if (b[0] !== 0x1f || b[1] !== 0x8b) return b.buffer as ArrayBuffer; // the server already unpacked it (Content-Encoding)
  if (typeof DecompressionStream === "undefined") { // older WebKitGTK: the library's own JS gunzip
    const { Zlib } = await import("zlibjs/bin/gunzip.min.js");
    return (new Zlib.Gunzip(b).decompress() as Uint8Array).buffer as ArrayBuffer;
  }
  return new Response(new Blob([b as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
// The library's loader reads `dicPath + name` with XHR and a JS gunzip; ours fetches the bundled file and unpacks natively.
Loader.prototype.loadArrayBuffer = function (url: string, done: (err: unknown, buf: ArrayBuffer | null) => void) {
  const src = DICT[url.split("/").pop()!];
  if (!src) return done(new Error(`kuromoji: no file for ${url}`), null);
  fetch(src).then((r) => { if (!r.ok) throw new Error(`${src}: ${r.status}`); return r.arrayBuffer(); })
    .then((buf) => gunzip(new Uint8Array(buf))).then((buf) => done(null, buf), (e) => done(e, null));
};

let tokenizer: Promise<kuromoji.Tokenizer<kuromoji.IpadicFeatures>> | undefined;
const load = () => (tokenizer ??= new Promise((ok, no) => kuromoji.builder({ dicPath: "dict/" }).build((e, t) => (e ? no(e) : ok(t)))));

self.onmessage = async ({ data: m }: MessageEvent<{ id: number; text: string }>) => {
  try {
    const tokens: JaToken[] = (await load()).tokenize(m.text).map((t) => ({
      surface: t.surface_form,
      reading: t.reading && t.reading !== "*" ? t.reading : "",
      word: t.pos !== "記号" && /\S/.test(t.surface_form),
    }));
    postMessage({ id: m.id, tokens });
  } catch (e) {
    postMessage({ id: m.id, error: String((e as Error)?.message ?? e) });
  }
};
