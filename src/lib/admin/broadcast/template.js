// Modelo do e-mail: o mesmo no envio e na prévia.
import { APP_NAME } from '../../appName.js';

const TAG_STYLES = {
  p: 'margin:0 0 14px 0',
  h2: 'margin:24px 0 12px 0;font-size:22px;line-height:1.3',
  h3: 'margin:20px 0 10px 0;font-size:18px;line-height:1.3',
  ul: 'margin:0 0 14px 0;padding-left:24px',
  ol: 'margin:0 0 14px 0;padding-left:24px',
  li: 'margin:0 0 4px 0',
  blockquote: 'margin:0 0 14px 0;padding:4px 0 4px 14px;border-left:3px solid #d7e3ef;color:#4a5268',
  hr: 'border:0;border-top:1px solid #d7e3ef;margin:20px 0',
  img: 'max-width:100%;height:auto;border:0',
  a: 'color:#173a60;text-decoration:underline',
};

const escapeHtml = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Estilo base antes do estilo do autor, para o do autor prevalecer.
function inlineStyles(html) {
  return html.replace(/<(p|h2|h3|ul|ol|li|blockquote|hr|img|a)\b([^>]*?)(\s?\/?)>/g, (_, tag, attribs, end) => {
    const base = TAG_STYLES[tag];
    const styled = / style="/.test(attribs)
      ? attribs.replace(/ style="/, ` style="${base};`)
      : `${attribs} style="${base}"`;
    return `<${tag}${styled}${end}>`;
  });
}

/** @param {{subject, bodyHtml, bodyText, appUrl}} message `bodyHtml` já sanitizado. */
export function renderEmail({ subject, bodyHtml, bodyText, appUrl }) {
  const reason = `Você recebeu esta mensagem porque tem uma conta no ${APP_NAME}.`;
  const preheader = escapeHtml(bodyText.replace(/\s+/g, ' ').slice(0, 120));
  const font = 'font-family:Arial,Helvetica,sans-serif';

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background-color:#eef3f9">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#eef3f9"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid #d7e3ef;border-radius:8px">
<tr><td style="padding:18px 28px;background-color:#173a60;color:#ffffff;${font};font-size:20px;font-weight:bold;border-radius:8px 8px 0 0">${escapeHtml(APP_NAME)}</td></tr>
<tr><td style="padding:28px;${font};font-size:15px;line-height:1.6;color:#1c2333">${inlineStyles(bodyHtml)}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #d7e3ef;${font};font-size:12px;line-height:1.5;color:#4a5268">${escapeHtml(reason)}<br><a href="${escapeHtml(appUrl)}" style="color:#173a60">${escapeHtml(appUrl)}</a></td></tr>
</table>
</td></tr></table>
</body>
</html>`;

  return { html, text: `${bodyText}\n\n--\n${reason}\n${appUrl}\n` };
}
