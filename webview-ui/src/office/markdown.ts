/**
 * Markdown as Claude sessions write it, parsed into plain data for
 * components/Markdown.tsx to draw as React elements (never as HTML, so nothing
 * in a reply can run or restyle the page): headings, paragraphs, nested
 * lists, tables, code blocks, quotes and rules; inline bold, italics, code and
 * links, with line breaks kept.
 */

export type MdAlign = 'left' | 'center' | 'right' | undefined;

export type MdInline =
  | string
  | { t: 'br' }
  | { t: 'code'; text: string }
  | { t: 'strong' | 'em'; kids: MdInline[] }
  | { t: 'link'; href: string; kids: MdInline[] };

export interface MdListItem {
  head: MdInline[];
  body: MdBlock[];
}

export type MdBlock =
  | { t: 'h'; level: number; kids: MdInline[] }
  | { t: 'p'; kids: MdInline[] }
  | { t: 'code'; text: string }
  | { t: 'quote'; body: MdBlock[] }
  | { t: 'hr' }
  | { t: 'table'; head: MdInline[][]; rows: MdInline[][][]; align: MdAlign[] }
  | { t: 'list'; ordered: boolean; start: number; items: MdListItem[] };

const FENCE = /^\s*(```|~~~)/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;
const QUOTE = /^\s{0,3}>\s?/;
const BULLET = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const TABLE_RULE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

const indentOf = (line: string) => line.length - line.trimStart().length;
const blank = (line: string) => line.trim() === '';

/** A table row's cells (outer pipes dropped, `\|` kept as a pipe). */
function cells(line: string): string[] {
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
}

const isTable = (lines: string[], i: number) =>
  lines[i].includes('|') && i + 1 < lines.length && TABLE_RULE.test(lines[i + 1]);

function startsBlock(lines: string[], i: number): boolean {
  const line = lines[i];
  return (
    FENCE.test(line) ||
    HEADING.test(line) ||
    RULE.test(line) ||
    QUOTE.test(line) ||
    BULLET.test(line) ||
    isTable(lines, i)
  );
}

/** The lines with `n` leading spaces taken off (or as many as each has). */
function dedent(lines: string[], n: number): string[] {
  return lines.map((l) => l.slice(Math.min(n, indentOf(l))));
}

const sameList = (m: RegExpExecArray | null, base: number, ordered: boolean) =>
  !!m && m[1].length === base && /\d/.test(m[2]) === ordered;

function parseList(lines: string[], i: number): [MdBlock, number] {
  const first = BULLET.exec(lines[i])!;
  const base = first[1].length;
  const ordered = /\d/.test(first[2]);
  const items: MdListItem[] = [];
  let j = i;
  while (j < lines.length) {
    const m = BULLET.exec(lines[j]);
    if (!m || !sameList(m, base, ordered)) break;
    const head = [m[3]];
    const rest: string[] = [];
    j++;
    // lazy continuation: plain lines right under the item's first line belong to it
    while (
      j < lines.length &&
      !blank(lines[j]) &&
      !startsBlock(lines, j) &&
      indentOf(lines[j]) > base
    ) {
      head.push(lines[j].trim());
      j++;
    }
    // what is indented under the item (a nested list, more paragraphs), blank lines between
    while (j < lines.length) {
      if (blank(lines[j])) {
        let k = j;
        while (k < lines.length && blank(lines[k])) k++;
        if (k < lines.length && indentOf(lines[k]) > base) {
          rest.push(...lines.slice(j, k));
          j = k;
          continue;
        }
        break;
      }
      if (indentOf(lines[j]) <= base) break;
      rest.push(lines[j]);
      j++;
    }
    const inner = Math.min(...rest.filter((l) => !blank(l)).map(indentOf));
    items.push({
      head: parseInline(head.join('\n')),
      body: rest.length ? parseBlocks(dedent(rest, inner)) : [],
    });
    // blank lines between two items of the same list
    let k = j;
    while (k < lines.length && blank(lines[k])) k++;
    if (k < lines.length && sameList(BULLET.exec(lines[k]), base, ordered)) j = k;
  }
  return [{ t: 'list', ordered, start: ordered ? parseInt(first[2], 10) : 1, items }, j];
}

function parseBlocks(lines: string[]): MdBlock[] {
  const out: MdBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (blank(line)) {
      i++;
      continue;
    }
    const fence = FENCE.exec(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence[1])) body.push(lines[i++]);
      i++; // the closing fence
      out.push({ t: 'code', text: body.join('\n') });
      continue;
    }
    const h = HEADING.exec(line);
    if (h) {
      out.push({ t: 'h', level: h[1].length, kids: parseInline(h[2]) });
      i++;
      continue;
    }
    if (RULE.test(line)) {
      out.push({ t: 'hr' });
      i++;
      continue;
    }
    if (QUOTE.test(line)) {
      const body: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) body.push(lines[i++].replace(QUOTE, ''));
      out.push({ t: 'quote', body: parseBlocks(body) });
      continue;
    }
    if (isTable(lines, i)) {
      const head = cells(line);
      const align: MdAlign[] = cells(lines[i + 1]).map((c) =>
        c.startsWith(':') && c.endsWith(':')
          ? 'center'
          : c.endsWith(':')
            ? 'right'
            : c.startsWith(':')
              ? 'left'
              : undefined,
      );
      const rows: MdInline[][][] = [];
      i += 2;
      while (i < lines.length && !blank(lines[i]) && lines[i].includes('|')) {
        const row = cells(lines[i++]);
        rows.push(head.map((_, c) => parseInline(row[c] ?? '')));
      }
      out.push({ t: 'table', head: head.map(parseInline), rows, align });
      continue;
    }
    if (BULLET.test(line)) {
      const [list, next] = parseList(lines, i);
      out.push(list);
      i = next;
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && !blank(lines[i]) && (para.length === 0 || !startsBlock(lines, i)))
      para.push(lines[i++].trim());
    out.push({ t: 'p', kids: parseInline(para.join('\n')) });
  }
  return out;
}

// Inline marks; the earliest in the text wins, a tie goes to the one listed first.
const INLINE: Array<{ re: RegExp; make: (m: RegExpExecArray) => MdInline }> = [
  { re: /`([^`\n]+)`/, make: (m) => ({ t: 'code', text: m[1] }) },
  {
    re: /\[([^\]\n]+)\]\(([^)\s]+)\)/,
    make: (m) => ({ t: 'link', href: m[2], kids: parseInline(m[1]) }),
  },
  { re: /\*\*(?=\S)([^\n]+?)\*\*/, make: (m) => ({ t: 'strong', kids: parseInline(m[1]) }) },
  {
    re: /(?<!\w)__(?=\S)([^\n]+?)__(?!\w)/,
    make: (m) => ({ t: 'strong', kids: parseInline(m[1]) }),
  },
  {
    re: /(?<![*\w])\*(?=[^\s*])([^*\n]+?)\*(?![*\w])/,
    make: (m) => ({ t: 'em', kids: parseInline(m[1]) }),
  },
  {
    re: /(?<!\w)_(?=[^\s_])([^_\n]+?)_(?!\w)/,
    make: (m) => ({ t: 'em', kids: parseInline(m[1]) }),
  },
];

function withBreaks(text: string, out: MdInline[]): void {
  text.split('\n').forEach((part, i) => {
    if (i > 0) out.push({ t: 'br' });
    if (part) out.push(part);
  });
}

/** One paragraph's or cell's text with its marks parsed; line breaks kept. */
export function parseInline(text: string): MdInline[] {
  const out: MdInline[] = [];
  let rest = text;
  while (rest) {
    let best: { m: RegExpExecArray; make: (m: RegExpExecArray) => MdInline } | null = null;
    for (const { re, make } of INLINE) {
      const m = re.exec(rest);
      if (m && (!best || m.index < best.m.index)) best = { m, make };
    }
    if (!best) {
      withBreaks(rest, out);
      break;
    }
    if (best.m.index > 0) withBreaks(rest.slice(0, best.m.index), out);
    out.push(best.make(best.m));
    rest = rest.slice(best.m.index + best.m[0].length);
  }
  return out;
}

/** A Markdown text's blocks. */
export function parseMarkdown(text: string): MdBlock[] {
  return parseBlocks(text.replace(/\r\n?/g, '\n').split('\n'));
}
