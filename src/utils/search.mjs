/** @param {import('./posts').BlogPost} post */
export function searchBody(post) {
  const html = post.rendered?.html;
  // Keep words split by inline markup together, but separate adjacent blocks.
  const text = html ? html
    .replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(?:p|br|div|li|td|th|h[1-6]|pre|blockquote|hr)\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'").replaceAll('&nbsp;', ' ').replaceAll('&amp;', '&')
    : post.body ?? '';
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * @param {string} body
 * @param {number} offset
 * @param {number} length
 */
export function excerpt(body, offset, length) {
  const start = Math.max(0, offset - 36);
  const end = Math.min(body.length, offset + length + 60);
  return [
    (start ? '…' : '') + body.slice(start, offset),
    body.slice(offset, offset + length),
    body.slice(offset + length, end) + (end < body.length ? '…' : ''),
  ];
}
