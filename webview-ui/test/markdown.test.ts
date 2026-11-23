import { describe, expect, it } from 'vitest';

import { parseInline, parseMarkdown } from '../src/office/markdown.js';

describe('parseMarkdown (session-office replies)', () => {
  it('reads a reply the way sessions write one: a lead line, a table, a nested list, a heading', () => {
    const blocks = parseMarkdown(
      [
        'The three builds are **running**.',
        '',
        '| Build | What changed |',
        '|---|:---:|',
        '| **A** | new cache |',
        '| B | retries \\| timeout = 2 s |',
        '',
        '- **One change only:** checked.',
        '  - nested point',
        '- Not covered: the slow tests',
        '',
        '## Next',
        '1. wait',
        '2. compare',
      ].join('\n'),
    );
    expect(blocks.map((b) => b.t)).toEqual(['p', 'table', 'list', 'h', 'list']);
    const table = blocks[1];
    if (table.t !== 'table') throw new Error('not a table');
    expect(table.align).toEqual([undefined, 'center']);
    expect(table.rows[0][0]).toEqual([{ t: 'strong', kids: ['A'] }]);
    expect(table.rows[1][1]).toEqual(['retries | timeout = 2 s']);
    const list = blocks[2];
    if (list.t !== 'list') throw new Error('not a list');
    expect(list.items).toHaveLength(2);
    expect(list.items[0].body[0]).toMatchObject({ t: 'list', items: [{ head: ['nested point'] }] });
    expect(blocks[4]).toMatchObject({ t: 'list', ordered: true, start: 1 });
  });

  it('keeps code blocks as they are and line breaks inside a paragraph', () => {
    const blocks = parseMarkdown('```\na **b**\n```\nline one\nline two');
    expect(blocks[0]).toEqual({ t: 'code', text: 'a **b**' });
    expect(blocks[1]).toEqual({ t: 'p', kids: ['line one', { t: 'br' }, 'line two'] });
  });

  it('marks inline code, links and italics, but not snake_case or a lone star', () => {
    expect(parseInline('see `x_y` and [the PR](https://e.x/1)')).toEqual([
      'see ',
      { t: 'code', text: 'x_y' },
      ' and ',
      { t: 'link', href: 'https://e.x/1', kids: ['the PR'] },
    ]);
    expect(parseInline('a_file_name and 2 * 3 and *this*')).toEqual([
      'a_file_name and 2 * 3 and ',
      { t: 'em', kids: ['this'] },
    ]);
  });
});
