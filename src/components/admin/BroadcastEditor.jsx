'use client';

import { useState } from 'react';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { BackgroundColor, Color, TextStyle } from '@tiptap/extension-text-style';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Heading2,
  Heading3,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Smile,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';

const EMOJIS = ['😀', '😉', '😊', '🎉', '👏', '👍', '🙏', '💡', '⚠️', '❗', '✅', '❌', '📌', '📅', '🕒', '📣', '📚', '🎓', '🛠️', '🚀', '🔒', '✉️', '⭐', '❤️'];

const EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2, 3] },
    code: false,
    codeBlock: false,
    link: { openOnClick: false, autolink: true },
  }),
  TextStyle,
  Color,
  BackgroundColor,
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  Image,
];

export default function BroadcastEditor({ initialContent, onChange }) {
  const [panel, setPanel] = useState(null); // 'link' | 'image' | 'emoji'
  const [url, setUrl] = useState('');
  const [alt, setAlt] = useState('');

  const editor = useEditor({
    extensions: EXTENSIONS,
    content: initialContent,
    immediatelyRender: false,
    editorProps: { attributes: { class: 'admin-editor-content', 'aria-label': 'Mensagem', role: 'textbox' } },
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e && {
        h2: e.isActive('heading', { level: 2 }),
        h3: e.isActive('heading', { level: 3 }),
        bold: e.isActive('bold'),
        italic: e.isActive('italic'),
        underline: e.isActive('underline'),
        strike: e.isActive('strike'),
        bullet: e.isActive('bulletList'),
        ordered: e.isActive('orderedList'),
        quote: e.isActive('blockquote'),
        link: e.isActive('link'),
        left: e.isActive({ textAlign: 'left' }),
        center: e.isActive({ textAlign: 'center' }),
        right: e.isActive({ textAlign: 'right' }),
      },
  });

  // `state` só é calculado depois da primeira transação, que depende do editor
  // montado: não esperar por ele para renderizar.
  if (!editor) return null;
  const active = state ?? {};
  const chain = () => editor.chain().focus();

  const button = (label, Icon, onClick, pressed) => (
    <button
      type="button"
      className={`markdown-editor-toolbar-btn${pressed ? ' active' : ''}`}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      // Mantém a seleção do editor ao clicar.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      <Icon size={15} strokeWidth={1.8} />
    </button>
  );

  function togglePanel(name) {
    setUrl(name === 'link' ? (editor.getAttributes('link').href ?? '') : '');
    setAlt('');
    setPanel((current) => (current === name ? null : name));
  }

  function applyUrl() {
    const value = url.trim();
    if (panel === 'image') {
      if (value) chain().setImage({ src: value, alt: alt.trim() }).run();
    } else if (!value) chain().extendMarkRange('link').unsetLink().run();
    else if (editor.state.selection.empty && !active.link) {
      chain().insertContent({ type: 'text', text: value, marks: [{ type: 'link', attrs: { href: value } }] }).run();
    } else chain().extendMarkRange('link').setLink({ href: value }).run();
    setPanel(null);
  }

  const urlKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyUrl();
    }
    if (e.key === 'Escape') setPanel(null);
  };

  return (
    <div className="admin-editor">
      <div className="admin-editor-toolbar" role="toolbar" aria-label="Formatação">
        {button('Título', Heading2, () => chain().toggleHeading({ level: 2 }).run(), active.h2)}
        {button('Subtítulo', Heading3, () => chain().toggleHeading({ level: 3 }).run(), active.h3)}
        {button('Negrito', Bold, () => chain().toggleBold().run(), active.bold)}
        {button('Itálico', Italic, () => chain().toggleItalic().run(), active.italic)}
        {button('Sublinhado', Underline, () => chain().toggleUnderline().run(), active.underline)}
        {button('Tachado', Strikethrough, () => chain().toggleStrike().run(), active.strike)}
        <label className="admin-editor-color" title="Cor do texto">
          <Baseline size={15} strokeWidth={1.8} aria-hidden="true" />
          <input type="color" aria-label="Cor do texto" onChange={(e) => chain().setColor(e.target.value).run()} />
        </label>
        <label className="admin-editor-color" title="Cor de destaque">
          <Highlighter size={15} strokeWidth={1.8} aria-hidden="true" />
          <input
            type="color"
            aria-label="Cor de destaque"
            defaultValue="#fff3a3"
            onChange={(e) => chain().setBackgroundColor(e.target.value).run()}
          />
        </label>
        {button('Lista', List, () => chain().toggleBulletList().run(), active.bullet)}
        {button('Lista numerada', ListOrdered, () => chain().toggleOrderedList().run(), active.ordered)}
        {button('Citação', Quote, () => chain().toggleBlockquote().run(), active.quote)}
        {button('Alinhar à esquerda', AlignLeft, () => chain().setTextAlign('left').run(), active.left)}
        {button('Centralizar', AlignCenter, () => chain().setTextAlign('center').run(), active.center)}
        {button('Alinhar à direita', AlignRight, () => chain().setTextAlign('right').run(), active.right)}
        {button('Link', Link2, () => togglePanel('link'), active.link)}
        {button('Imagem por endereço', ImagePlus, () => togglePanel('image'))}
        {button('Emoji', Smile, () => togglePanel('emoji'))}
        {button('Linha separadora', Minus, () => chain().setHorizontalRule().run())}
        {button('Desfazer', Undo2, () => chain().undo().run())}
        {button('Refazer', Redo2, () => chain().redo().run())}
        {button('Limpar formatação', RemoveFormatting, () => chain().unsetAllMarks().clearNodes().unsetTextAlign().run())}
      </div>

      {(panel === 'link' || panel === 'image') && (
        <div className="admin-editor-panel">
          <label>
            Endereço
            <input
              type="url"
              autoFocus
              value={url}
              placeholder="https://"
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={urlKeyDown}
            />
          </label>
          {panel === 'image' && (
            <label>
              Descrição
              <input value={alt} onChange={(e) => setAlt(e.target.value)} onKeyDown={urlKeyDown} />
            </label>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={applyUrl}>
            Aplicar
          </button>
        </div>
      )}
      {panel === 'emoji' && (
        <div className="admin-editor-panel">
          {EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="markdown-editor-toolbar-btn"
              onClick={() => {
                chain().insertContent(emoji).run();
                setPanel(null);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      <EditorContent editor={editor} />
    </div>
  );
}
