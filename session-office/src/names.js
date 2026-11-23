// A session's name becomes the folder its transcript copy lives in, and Pixel Agents names the character after that
// folder: it keeps only what follows the last '-', so hyphens become en dashes; characters Windows forbids become spaces.

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i;

export function safeName(name) {
  let s = String(name ?? '')
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/-/g, '–')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48)
    .replace(/[. ]+$/, '');
  if (!s) s = 'session';
  if (RESERVED.test(s)) s += '_';
  return s;
}

/** safeName for each, made unique (case-insensitively, as Windows compares folder names) with " 2", " 3", ... */
export function uniqueNames(names) {
  const used = new Set();
  return names.map((n) => {
    const base = safeName(n);
    let s = base, k = 2;
    while (used.has(s.toLowerCase())) s = `${base} ${k++}`;
    used.add(s.toLowerCase());
    return s;
  });
}
