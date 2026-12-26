import { test } from 'node:test';
import assert from 'node:assert/strict';
import { excerpt, searchBody } from '../src/utils/search.mjs';

test('search preserves inline phrases and separates adjacent blocks', () => {
  const html = '<h3>两<strong>数</strong>之和</h3><p>使用 <code>Map</code> 查找</p>';
  assert.equal(searchBody({ rendered: { html } }), '两数之和 使用 Map 查找');
});

test('search ignores markup, non-visible text and link targets while preserving code', () => {
  const html = '<!-- ignored --><style>.foo {}</style><script>hidden()</script>' +
    '<a href="/private">示例</a><pre><span>a</span> &lt; b &amp;&amp; b &gt; c</pre>';
  assert.equal(searchBody({ rendered: { html } }), '示例 a < b && b > c');
});

test('entries without rendered HTML can still be searched', () => {
  assert.equal(searchBody({ body: '两数之和\n\n  Java' }), '两数之和 Java');
  assert.equal(searchBody({}), '');
});

test('excerpts preserve match casing and add ellipses only when text was omitted', () => {
  assert.deepEqual(excerpt('Java 笔记', 0, 4), ['', 'Java', ' 笔记']);
  assert.deepEqual(excerpt('算法 两数之和', 3, 4), ['算法 ', '两数之和', '']);
  const body = '前'.repeat(80) + '核心' + '后'.repeat(80);
  assert.deepEqual(excerpt(body, 80, 2), ['…' + '前'.repeat(36), '核心', '后'.repeat(60) + '…']);
});
