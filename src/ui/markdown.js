// Reads the small part of Markdown that CREDITS.md uses. Pure: returns plain
// data, so the page never inserts HTML from a file.

const INLINE = /\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>)]*[^\s<>).,;])|`([^`]+)`|(?<![\w*])[*_](?!\s)([^*_]+)[*_](?!\w)/g;

/** @returns {{ kind: 'text'|'strong'|'em'|'code'|'link', text: string, href?: string }[]} */
export function parseInline(source) {
  const parts = [];
  let end = 0;
  for (const match of source.matchAll(INLINE)) {
    if (match.index > end) parts.push({ kind: 'text', text: source.slice(end, match.index) });
    const [whole, strong, label, href, bare, code, em] = match;
    if (strong) parts.push({ kind: 'strong', text: strong });
    else if (href) parts.push({ kind: 'link', text: label, href });
    else if (bare) parts.push({ kind: 'link', text: bare.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), href: bare });
    else if (code) parts.push({ kind: 'code', text: code });
    else parts.push({ kind: 'em', text: em });
    end = match.index + whole.length;
  }
  if (end < source.length) parts.push({ kind: 'text', text: source.slice(end) });
  return parts;
}

/** @returns {{ kind: 'heading'|'paragraph'|'item', level?: number, parts: object[] }[]} */
export function parseMarkdown(source) {
  const blocks = [];
  let open = null; // a paragraph or item that the next line may continue
  const push = (kind, text, extra) => { open = { kind, text, ...extra }; blocks.push(open); };
  for (const line of source.split(/\r?\n/)) {
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    const item = /^\s*[-*]\s+(.*)$/.exec(line);
    if (heading) { push('heading', heading[2], { level: heading[1].length }); open = null; }
    else if (item) push('item', item[1]);
    else if (!line.trim()) open = null;
    else if (open) open.text += ` ${line.trim()}`;
    else push('paragraph', line.trim());
  }
  return blocks.map(({ text, ...block }) => ({ ...block, parts: parseInline(text) }));
}
