// Resumo em texto de um HTML do Canvas (avisos no Dashboard): só o que se lê na
// tela, sem endereços de links nem descrição de imagens.
import sanitizeHtml from 'sanitize-html';

const BLOCK_TAG = /<(?=\/?(?:p|div|h[1-6]|ul|ol|li|table|tr|td|th|blockquote|section|article|br|hr|img)\b)/gi;
const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"' };

export function htmlExcerpt(html, maxLength = 150) {
  // Espaço antes de cada bloco, para as palavras não colarem ao tirar as marcas.
  const text = sanitizeHtml(String(html ?? '').replace(BLOCK_TAG, ' <'), {
    allowedTags: [],
    allowedAttributes: {},
    nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'iframe', 'object', 'svg', 'math', 'template'],
  })
    .replace(/&(amp|lt|gt|quot);/g, (entity) => ENTITIES[entity])
    .replace(/\s+/g, ' ')
    .trim();
  return [...text].slice(0, maxLength).join('');
}
