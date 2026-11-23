/**
 * A reply's Markdown drawn as React elements (parsed by ../markdown.ts; never
 * set as HTML). Styled by `.so-md` in index.css.
 */
import { memo, type ReactNode } from 'react';

import { type MdBlock, type MdInline, parseMarkdown } from '../markdown.js';

function inline(parts: MdInline[]): ReactNode[] {
  return parts.map((p, k) => {
    if (typeof p === 'string') return p;
    switch (p.t) {
      case 'br':
        return <br key={k} />;
      case 'code':
        return <code key={k}>{p.text}</code>;
      case 'strong':
        return <strong key={k}>{inline(p.kids)}</strong>;
      case 'em':
        return <em key={k}>{inline(p.kids)}</em>;
      case 'link':
        // web links open in a new tab; anything else (a file path) is only shown
        return /^https?:\/\//.test(p.href) ? (
          <a key={k} href={p.href} target="_blank" rel="noopener noreferrer">
            {inline(p.kids)}
          </a>
        ) : (
          <span key={k} className="so-md-link" title={p.href}>
            {inline(p.kids)}
          </span>
        );
    }
  });
}

function block(b: MdBlock, key: number): ReactNode {
  switch (b.t) {
    case 'h': {
      const Tag = (['h1', 'h2', 'h3', 'h4', 'h4', 'h4'] as const)[b.level - 1];
      return <Tag key={key}>{inline(b.kids)}</Tag>;
    }
    case 'p':
      return <p key={key}>{inline(b.kids)}</p>;
    case 'code':
      return (
        <pre key={key}>
          <code>{b.text}</code>
        </pre>
      );
    case 'quote':
      return <blockquote key={key}>{b.body.map(block)}</blockquote>;
    case 'hr':
      return <hr key={key} />;
    case 'table':
      return (
        <div key={key} className="so-md-table">
          <table>
            <thead>
              <tr>
                {b.head.map((c, i) => (
                  <th key={i} style={{ textAlign: b.align[i] }}>
                    {inline(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((c, i) => (
                    <td key={i} style={{ textAlign: b.align[i] }}>
                      {inline(c)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'list': {
      const items = b.items.map((it, i) => (
        <li key={i}>
          {inline(it.head)}
          {it.body.map(block)}
        </li>
      ));
      return b.ordered ? (
        <ol key={key} start={b.start}>
          {items}
        </ol>
      ) : (
        <ul key={key}>{items}</ul>
      );
    }
  }
}

/** A reply drawn from its Markdown (parsed again only when the text changes). */
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return <div className="so-md">{parseMarkdown(text).map(block)}</div>;
});
