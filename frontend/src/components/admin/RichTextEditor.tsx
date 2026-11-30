'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent, Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Heading2,
  Heading3,
  Heading4,
  List,
  ListOrdered,
  Quote,
  Code2,
  Minus,
  Link2,
  Unlink,
  ImagePlus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Table as TableIcon,
  Undo2,
  Redo2,
  Pilcrow,
  Loader2,
  Rows3,
  Columns3,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import { assetUrl, uploadAdminImage } from '@/lib/admin-api';
import { useToast } from './AdminProviders';
import { cx } from './ui';

/** images carry an alignment (left / center / right / full) as data-align */
const AlignedImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      align: {
        default: 'center',
        parseHTML: (el: HTMLElement) => el.getAttribute('data-align') || 'center',
        renderHTML: (attrs: any) => ({ 'data-align': attrs.align }),
      },
    };
  },
});

function Btn({ on, active, label, children, disabled }: { on: () => void; active?: boolean; label: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={on}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={cx(
        'w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors disabled:opacity-30',
        active ? 'bg-adm-navy text-white' : 'text-adm-muted hover:bg-adm-bg hover:text-adm-ink'
      )}
    >
      {children}
    </button>
  );
}
const Sep = () => <span className="w-px h-6 bg-adm-line mx-1" />;

function Toolbar({ editor }: { editor: Editor }) {
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState('');

  const addImage = async (f?: File | null) => {
    if (!f) return;
    setUploading(true);
    try {
      const url = await uploadAdminImage(f);
      editor.chain().focus().setImage({ src: assetUrl(url), alt: f.name.replace(/\.[^.]+$/, '') }).run();
    } catch (e: any) {
      toast(e.message || 'Upload failed', 'error');
    } finally {
      setUploading(false);
      if (file.current) file.current.value = '';
    }
  };
  const openLink = () => {
    setHref(editor.getAttributes('link').href || 'https://');
    setLinkOpen(true);
  };
  const applyLink = () => {
    const url = href.trim();
    if (!url || url === 'https://') editor.chain().focus().extendMarkRange('link').unsetLink().run();
    else if (!/^(https?:\/\/|mailto:|\/)/i.test(url)) return toast('Links must start with https://, mailto: or /', 'error');
    else editor.chain().focus().extendMarkRange('link').setLink({ href: url, target: /^https?:/i.test(url) ? '_blank' : null } as any).run();
    setLinkOpen(false);
  };
  const imgActive = editor.isActive('image');
  const inTable = editor.isActive('table');

  return (
    <div className="sticky top-16 z-10 bg-white/95 backdrop-blur border-b border-adm-line rounded-t-2xl">
      <div className="flex flex-wrap items-center gap-0.5 p-2">
        <Btn label="Paragraph" on={() => editor.chain().focus().setParagraph().run()} active={editor.isActive('paragraph')}><Pilcrow className="w-4 h-4" /></Btn>
        <Btn label="Heading 2" on={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} active={editor.isActive('heading', { level: 2 })}><Heading2 className="w-4 h-4" /></Btn>
        <Btn label="Heading 3" on={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} active={editor.isActive('heading', { level: 3 })}><Heading3 className="w-4 h-4" /></Btn>
        <Btn label="Heading 4" on={() => editor.chain().focus().toggleHeading({ level: 4 }).run()} active={editor.isActive('heading', { level: 4 })}><Heading4 className="w-4 h-4" /></Btn>
        <Sep />
        <Btn label="Bold (Ctrl+B)" on={() => editor.chain().focus().toggleBold().run()} active={editor.isActive('bold')}><Bold className="w-4 h-4" /></Btn>
        <Btn label="Italic (Ctrl+I)" on={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive('italic')}><Italic className="w-4 h-4" /></Btn>
        <Btn label="Underline (Ctrl+U)" on={() => editor.chain().focus().toggleUnderline().run()} active={editor.isActive('underline')}><UnderlineIcon className="w-4 h-4" /></Btn>
        <Btn label="Strikethrough" on={() => editor.chain().focus().toggleStrike().run()} active={editor.isActive('strike')}><Strikethrough className="w-4 h-4" /></Btn>
        <Sep />
        <Btn label="Bullet list" on={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive('bulletList')}><List className="w-4 h-4" /></Btn>
        <Btn label="Numbered list" on={() => editor.chain().focus().toggleOrderedList().run()} active={editor.isActive('orderedList')}><ListOrdered className="w-4 h-4" /></Btn>
        <Btn label="Quote" on={() => editor.chain().focus().toggleBlockquote().run()} active={editor.isActive('blockquote')}><Quote className="w-4 h-4" /></Btn>
        <Btn label="Code block" on={() => editor.chain().focus().toggleCodeBlock().run()} active={editor.isActive('codeBlock')}><Code2 className="w-4 h-4" /></Btn>
        <Btn label="Divider" on={() => editor.chain().focus().setHorizontalRule().run()}><Minus className="w-4 h-4" /></Btn>
        <Sep />
        <Btn label="Align left" on={() => (imgActive ? editor.chain().focus().updateAttributes('image', { align: 'left' }).run() : editor.chain().focus().setTextAlign('left').run())} active={imgActive ? editor.getAttributes('image').align === 'left' : editor.isActive({ textAlign: 'left' })}><AlignLeft className="w-4 h-4" /></Btn>
        <Btn label="Align center" on={() => (imgActive ? editor.chain().focus().updateAttributes('image', { align: 'center' }).run() : editor.chain().focus().setTextAlign('center').run())} active={imgActive ? editor.getAttributes('image').align === 'center' : editor.isActive({ textAlign: 'center' })}><AlignCenter className="w-4 h-4" /></Btn>
        <Btn label="Align right" on={() => (imgActive ? editor.chain().focus().updateAttributes('image', { align: 'right' }).run() : editor.chain().focus().setTextAlign('right').run())} active={imgActive ? editor.getAttributes('image').align === 'right' : editor.isActive({ textAlign: 'right' })}><AlignRight className="w-4 h-4" /></Btn>
        <Btn label={imgActive ? 'Full width image' : 'Justify'} on={() => (imgActive ? editor.chain().focus().updateAttributes('image', { align: 'full' }).run() : editor.chain().focus().setTextAlign('justify').run())} active={imgActive ? editor.getAttributes('image').align === 'full' : editor.isActive({ textAlign: 'justify' })}><AlignJustify className="w-4 h-4" /></Btn>
        <Sep />
        <Btn label="Add / edit link" on={openLink} active={editor.isActive('link')}><Link2 className="w-4 h-4" /></Btn>
        <Btn label="Remove link" on={() => editor.chain().focus().unsetLink().run()} disabled={!editor.isActive('link')}><Unlink className="w-4 h-4" /></Btn>
        <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => addImage(e.target.files?.[0])} />
        <Btn label="Insert image" on={() => file.current?.click()} disabled={uploading}>{uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImagePlus className="w-4 h-4" />}</Btn>
        <Btn label="Insert table" on={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}><TableIcon className="w-4 h-4" /></Btn>
        {inTable && (
          <>
            <Btn label="Add row" on={() => editor.chain().focus().addRowAfter().run()}><Rows3 className="w-4 h-4" /></Btn>
            <Btn label="Add column" on={() => editor.chain().focus().addColumnAfter().run()}><Columns3 className="w-4 h-4" /></Btn>
            <Btn label="Delete table" on={() => editor.chain().focus().deleteTable().run()}><Trash2 className="w-4 h-4" /></Btn>
          </>
        )}
        <span className="ml-auto flex">
          <Btn label="Undo" on={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()}><Undo2 className="w-4 h-4" /></Btn>
          <Btn label="Redo" on={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()}><Redo2 className="w-4 h-4" /></Btn>
        </span>
      </div>
      {linkOpen && (
        <div className="flex items-center gap-2 px-3 pb-2">
          <input
            autoFocus
            value={href}
            onChange={(e) => setHref(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyLink();
              }
              if (e.key === 'Escape') setLinkOpen(false);
            }}
            placeholder="https://example.com"
            className="flex-1 h-9 px-3 rounded-lg border border-adm-line text-sm outline-none focus:border-adm-accent"
            aria-label="Link URL"
          />
          <button type="button" onClick={applyLink} className="h-9 px-3 rounded-lg bg-adm-brand text-white text-xs font-semibold inline-flex items-center gap-1"><Check className="w-3.5 h-3.5" />Apply</button>
          <button type="button" onClick={() => setLinkOpen(false)} className="h-9 w-9 rounded-lg text-adm-muted hover:bg-adm-bg inline-flex items-center justify-center" aria-label="Cancel"><X className="w-4 h-4" /></button>
        </div>
      )}
    </div>
  );
}

export default function RichTextEditor({ value, onChange, placeholder = 'Start writing your article…' }: { value: string; onChange: (html: string) => void; placeholder?: string }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] } }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer' } }),
      AlignedImage.configure({ inline: false }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    editorProps: { attributes: { class: 'blog-html' } },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
  });

  // load content that arrives after mount (editing an existing post)
  const loaded = useRef(false);
  useEffect(() => {
    if (!editor || loaded.current) return;
    if (value && editor.isEmpty) {
      editor.commands.setContent(value, false);
      loaded.current = true;
    }
  }, [editor, value]);

  if (!editor) return <div className="adm-skeleton h-[480px] rounded-2xl" />;
  const words = editor.getText().split(/\s+/).filter(Boolean).length;
  return (
    <div className="adm-editor rounded-2xl border border-adm-line bg-white focus-within:border-adm-accent focus-within:ring-4 focus-within:ring-[#4c7dff]/10 transition">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
      <div className="flex justify-between px-4 py-2 border-t border-adm-line text-[11px] text-adm-faint">
        <span>Select an image to align it left, center, right or full width.</span>
        <span className="tabular-nums">{words} words · ~{Math.max(1, Math.round(words / 220))} min read</span>
      </div>
    </div>
  );
}
