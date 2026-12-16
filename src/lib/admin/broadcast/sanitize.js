// Sanitização do comunicado. A mesma regra roda no navegador (prévia) e no servidor.
import sanitizeHtml from 'sanitize-html';

export const LIMITS = { subject: 150, text: 10_000, images: 20, htmlBytes: 80 * 1024 };

const COLOR = [/^#[0-9a-f]{6}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i];

/** URL absoluta com protocolo permitido e sem credenciais, ou null. */
function safeUrl(raw, protocols) {
  try {
    const url = new URL(String(raw ?? '').trim());
    if (!protocols.includes(url.protocol)) return null;
    if (url.protocol !== 'mailto:' && (url.username || url.password)) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** @returns {{html: string, removedImages: number, invalidLinks: number}} */
export function sanitizeBody(dirty) {
  let removedImages = 0;
  let invalidLinks = 0;

  const html = sanitizeHtml(String(dirty ?? ''), {
    allowedTags: ['p', 'h2', 'h3', 'strong', 'em', 'u', 's', 'a', 'span', 'ul', 'ol', 'li', 'blockquote', 'hr', 'br', 'img'],
    allowedAttributes: { a: ['href'], img: ['src', 'alt'], '*': ['style'] },
    allowedStyles: {
      '*': { color: COLOR, 'background-color': COLOR, 'text-align': [/^(left|right|center|justify)$/] },
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: { img: ['http', 'https'] },
    allowProtocolRelative: false,
    nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'iframe', 'object', 'svg', 'math', 'template'],
    transformTags: {
      h1: 'h2',
      b: 'strong',
      i: 'em',
      strike: 's',
      del: 's',
      mark: 'span',
      a: (tagName, attribs) => {
        const href = safeUrl(attribs.href, ['http:', 'https:', 'mailto:']);
        if (attribs.href && !href) invalidLinks += 1;
        const { href: _drop, ...rest } = attribs;
        // Sem destino válido, deixa de ser link.
        return href ? { tagName, attribs: { ...rest, href } } : { tagName: 'span', attribs: rest };
      },
      img: (tagName, attribs) => {
        const src = safeUrl(attribs.src, ['http:', 'https:']);
        if (!src) removedImages += 1;
        const { src: _drop, ...rest } = attribs;
        return { tagName, attribs: src ? { ...rest, src } : rest };
      },
    },
    exclusiveFilter: (frame) => frame.tag === 'img' && !frame.attribs.src,
  });

  return { html: html.trim(), removedImages, invalidLinks };
}

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ' };
const decode = (value) => value.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (match) => ENTITIES[match]);
const attr = (attribs, name) => decode(new RegExp(`\\s${name}="([^"]*)"`).exec(attribs)?.[1] ?? '');

/** Texto simples a partir de HTML JÁ sanitizado (marcas bem formadas e restritas). */
export function htmlToText(clean) {
  const links = [];
  const lists = [];
  let out = '';
  for (const token of String(clean ?? '').split(/(<[^>]*>)/)) {
    const tag = /^<(\/?)([a-z0-9]+)([^>]*)>$/i.exec(token);
    if (!tag) {
      out += decode(token.replace(/\s*\n\s*/g, ' '));
      continue;
    }
    const [, closing, name, attribs] = tag;
    if (name === 'br') out += '\n';
    else if (name === 'hr') out += '\n----------\n\n';
    else if (name === 'img') out += `[Imagem: ${attr(attribs, 'alt') || 'sem descrição'}]`;
    else if (name === 'a') {
      if (!closing) links.push(attr(attribs, 'href'));
      else {
        const href = links.pop();
        if (href) out += ` (${href})`;
      }
    } else if (name === 'ul' || name === 'ol') {
      if (!closing) lists.push({ ordered: name === 'ol', n: 0 });
      else lists.pop();
      out += '\n';
    } else if (name === 'li' && !closing) {
      const list = lists.at(-1);
      if (!out.endsWith('\n')) out += '\n';
      out += list?.ordered ? `${(list.n += 1)}. ` : '- ';
    } else if (closing && ['p', 'h2', 'h3', 'blockquote'].includes(name)) {
      out += lists.length ? '\n' : '\n\n';
    }
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Valida assunto e conteúdo já limpos.
 * @returns {{ok: true, subject, html, text, removedImages, invalidLinks}|{ok: false, field, error}}
 */
export function validateContent({ subject, body }) {
  const title = typeof subject === 'string' ? subject.trim() : '';
  const fail = (field, error) => ({ ok: false, field, error });

  if (!title) return fail('subject', 'Informe o assunto.');
  if ([...title].length > LIMITS.subject || /[\r\n]/.test(title)) {
    return fail('subject', `O assunto aceita uma linha de até ${LIMITS.subject} caracteres.`);
  }

  const clean = sanitizeBody(body);
  const text = htmlToText(clean.html);
  const images = (clean.html.match(/<img\b/g) ?? []).length;

  if (!text) return fail('body', 'Escreva a mensagem.');
  if (text.length > LIMITS.text) return fail('body', `A mensagem aceita até ${LIMITS.text} caracteres.`);
  if (images > LIMITS.images) return fail('body', `A mensagem aceita até ${LIMITS.images} imagens.`);
  if (new TextEncoder().encode(clean.html).length > LIMITS.htmlBytes) {
    return fail('body', 'A mensagem ficou grande demais (limite de 80 KB de HTML). Reduza a formatação.');
  }

  return { ok: true, subject: title, text, ...clean };
}
