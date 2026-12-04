"use client";

import { useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { TableKit } from "@tiptap/extension-table";
import type { ArticleContentDoc } from "@/lib/types";

export function TiptapArticleEditor({
  doc,
  onChange,
}: {
  doc: ArticleContentDoc;
  onChange: (nextDoc: ArticleContentDoc) => void;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ link: false }),
      Link.configure({ openOnClick: false }),
      Image,
      Placeholder.configure({ placeholder: "Write the story body, pull quotes, and data tables…" }),
      TableKit.configure({ table: { resizable: false } }),
    ],
    content: doc,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getJSON() as ArticleContentDoc);
    },
  });

  useEffect(() => {
    if (!editor) return;
    const currentStr = JSON.stringify(editor.getJSON());
    const nextStr = JSON.stringify(doc);
    if (currentStr !== nextStr) {
      editor.commands.setContent(doc, { emitUpdate: false });
    }
  }, [doc, editor]);

  if (!editor) {
    return <div className="tiptap-wrap" style={{ minHeight: 460, padding: 18 }}>Loading editor…</div>;
  }

  function addLink() {
    if (!editor) return;
    const url = window.prompt("Enter link URL (https:// or /article/...):");
    if (!url) return;
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }

  function addImage() {
    if (!editor) return;
    const src = window.prompt("Enter image URL (/uploads/... or https://...):");
    if (!src) return;
    const alt = window.prompt("Alt text:") || "";
    editor.chain().focus().setImage({ src, alt }).run();
  }

  return (
    <div className="tiptap-wrap">
      <div className="tiptap-toolbar" role="toolbar" aria-label="Article formatting">
        <button
          type="button"
          className={editor.isActive("heading", { level: 2 }) ? "is-active" : ""}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          H2
        </button>
        <button
          type="button"
          className={editor.isActive("heading", { level: 3 }) ? "is-active" : ""}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          H3
        </button>
        <button
          type="button"
          className={editor.isActive("bold") ? "is-active" : ""}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          Bold
        </button>
        <button
          type="button"
          className={editor.isActive("italic") ? "is-active" : ""}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          Italic
        </button>
        <button
          type="button"
          className={editor.isActive("blockquote") ? "is-active" : ""}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          Pull Quote
        </button>
        <button
          type="button"
          className={editor.isActive("bulletList") ? "is-active" : ""}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          Bullets
        </button>
        <button
          type="button"
          className={editor.isActive("orderedList") ? "is-active" : ""}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          Numbered
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        >
          + Table
        </button>
        <button type="button" onClick={addLink}>
          Link
        </button>
        <button type="button" onClick={addImage}>
          + Image
        </button>
        <button type="button" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
          Divider
        </button>
      </div>

      <div className="tiptap-editor">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}
