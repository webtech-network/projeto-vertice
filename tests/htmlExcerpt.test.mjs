import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlExcerpt } from '../src/lib/htmlExcerpt.js';

test('htmlExcerpt: só o texto visível, sem links, imagens nem scripts', () => {
  const html =
    '<style>p{}</style><p><img src="https://x.y/b.png" alt="Banner"></p><div>Aula <a href="https://meet.x/abc">no Meet</a></div><div>Amanh&atilde;&nbsp;&agrave;s 8h &amp; 10h</div><script>alert(1)</script>';
  assert.equal(htmlExcerpt(html), 'Aula no Meet Amanhã às 8h & 10h');
});

test('htmlExcerpt: vazio e corte', () => {
  assert.equal(htmlExcerpt(null), '');
  assert.equal(htmlExcerpt('<p>abcdef</p>', 3), 'abc');
});
