/// <reference types="vite/client" />

declare module "kuromoji/src/loader/BrowserDictionaryLoader.js" {
  const Loader: { prototype: { loadArrayBuffer(url: string, done: (err: unknown, buf: ArrayBuffer | null) => void): void } };
  export default Loader;
}
declare module "zlibjs/bin/gunzip.min.js" {
  export const Zlib: { Gunzip: new (data: Uint8Array) => { decompress(): Uint8Array } };
}
