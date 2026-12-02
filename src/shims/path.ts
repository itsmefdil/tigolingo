// kuromoji's dictionary loader joins file names with Node's `path`; this is the one call it makes.
export const join = (...parts: string[]) => parts.join("/").replace(/\/{2,}/g, "/");
export default { join };
