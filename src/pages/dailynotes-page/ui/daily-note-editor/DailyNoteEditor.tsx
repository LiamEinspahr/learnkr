import { useEffect, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import Color from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import Link from "@tiptap/extension-link";
import { Extension } from "@tiptap/core";

import type { DailyNote } from "../../DailyNotesPage";
import styles from "./DailyNoteEditor.module.css";

/* ---------------- FONT SIZE EXTENSION ---------------- */

const FontSize = Extension.create({
  name: "fontSize",

  addOptions() {
    return {
      types: ["textStyle"],
    };
  },

  addGlobalAttributes() {
    return [
      {
        types: this.options.types,
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) =>
              element.style.fontSize.replace(/['"]+/g, ""),
            renderHTML: (attributes) => {
              if (!attributes.fontSize) {
                return {};
              }

              return {
                style: `font-size: ${attributes.fontSize}`,
              };
            },
          },
        },
      },
    ];
  },
});

/* ---------------- TYPES ---------------- */

type Props = {
  noteToEdit: DailyNote | null;
  onCancel: () => void;
  onSave: (note: DailyNote) => void;
};

/* ---------------- HELPERS ---------------- */

function getPlainText(html: string) {
  const el = document.createElement("div");
  el.innerHTML = html;
  return el.textContent ?? "";
}

function splitTags(value: string) {
  return value
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

/* ---------------- COMPONENT ---------------- */

export default function DailyNoteEditor({
  noteToEdit,
  onCancel,
  onSave,
}: Props) {
  const [title, setTitle] = useState(noteToEdit?.title ?? "");
  const [tagsText, setTagsText] = useState(noteToEdit?.tags.join(", ") ?? "");

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextStyle,
      FontSize,
      Color,
      Highlight.configure({ multicolor: true }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
    ],
    content: noteToEdit?.contentHtml ?? "<p></p>",
  });

  useEffect(() => {
    if (!editor) return;

    setTitle(noteToEdit?.title ?? "");
    setTagsText(noteToEdit?.tags.join(", ") ?? "");

    editor.commands.setContent(noteToEdit?.contentHtml ?? "<p></p>");
  }, [noteToEdit, editor]);

  if (!editor) return null;

  /* ---------------- ACTIONS ---------------- */

  function setFontSize(size: string) {
    editor.chain().focus().setMark("textStyle", { fontSize: size }).run();
  }

  function handleSetLink() {
    const url = window.prompt("Enter URL");

    if (!url) {
      editor.chain().focus().unsetLink().run();
      return;
    }

    editor.chain().focus().setLink({ href: url }).run();
  }

  function handleSave() {
    const html = editor.getHTML();

    onSave({
      id: noteToEdit?.id ?? Date.now(),
      title: title || "Untitled",
      contentHtml: html,
      contentText: getPlainText(html),
      tags: splitTags(tagsText),
      createdAt: noteToEdit?.createdAt ?? new Date(),
      lastModified: new Date(),
    });
  }

  /* ---------------- UI ---------------- */

  return (
    <section className={`card ${styles.editorCard}`}>
      <div className={styles.editorHeader}>
        <div>
          <h2>{noteToEdit ? "Modify Daily Note" : "Add Daily Note"}</h2>
          <p className="muted-text">
            Write and style your note, then add tags before saving.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button onClick={onCancel}>Cancel</button>
          <button onClick={handleSave} className={styles.primary}>
            Save Note
          </button>
        </div>
      </div>

      <div className={styles.metaGrid}>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Daily note title..."
        />

        <input
          value={tagsText}
          onChange={(e) => setTagsText(e.target.value)}
          placeholder="grammar, vocab, review"
        />
      </div>

      {/* ---------------- TOOLBAR ---------------- */}

      <div className={styles.toolbar}>
        {/* TEXT SIZE */}
        <details className={styles.toolbarGroup}>
          <summary>Text Size</summary>
          <div className={styles.toolbarMenu}>
            <button onClick={() => setFontSize("0.85rem")}>Small</button>
            <button onClick={() => setFontSize("1rem")}>Normal</button>
            <button onClick={() => setFontSize("1.25rem")}>Medium</button>
            <button onClick={() => setFontSize("1.5rem")}>Large</button>
            <button onClick={() => setFontSize("2rem")}>XL</button>
            <button
              onClick={() =>
                editor.chain().focus().setMark("textStyle", { fontSize: null }).run()
              }
            >
              Reset
            </button>
          </div>
        </details>

        {/* FORMATTING */}
        <details className={styles.toolbarGroup}>
          <summary>Formatting</summary>
          <div className={styles.toolbarMenu}>
            <button onClick={() => editor.chain().focus().toggleBold().run()}>
              Bold
            </button>
            <button onClick={() => editor.chain().focus().toggleItalic().run()}>
              Italic
            </button>
            <button onClick={() => editor.chain().focus().toggleUnderline().run()}>
              Underline
            </button>
            <button onClick={() => editor.chain().focus().toggleStrike().run()}>
              Strike
            </button>
          </div>
        </details>

        {/* ALIGNMENT */}
        <details className={styles.toolbarGroup}>
          <summary>Alignment</summary>
          <div className={styles.toolbarMenu}>
            <button onClick={() => editor.chain().focus().setTextAlign("left").run()}>
              Left
            </button>
            <button onClick={() => editor.chain().focus().setTextAlign("center").run()}>
              Center
            </button>
            <button onClick={() => editor.chain().focus().setTextAlign("right").run()}>
              Right
            </button>
            <button onClick={() => editor.chain().focus().setTextAlign("justify").run()}>
              Justify
            </button>
          </div>
        </details>

        {/* BLOCKS */}
        <details className={styles.toolbarGroup}>
          <summary>Blocks</summary>
          <div className={styles.toolbarMenu}>
            <button onClick={() => editor.chain().focus().toggleBulletList().run()}>
              Bullet
            </button>
            <button onClick={() => editor.chain().focus().toggleOrderedList().run()}>
              Numbered
            </button>
            <button onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
              Code
            </button>
          </div>
        </details>

        {/* COLOR */}
        <details className={styles.toolbarGroup}>
          <summary>Color</summary>
          <div className={styles.toolbarMenu}>
            <input
              type="color"
              onChange={(e) =>
                editor.chain().focus().setColor(e.target.value).run()
              }
            />

            <input
              type="color"
              onChange={(e) =>
                editor.chain().focus().toggleHighlight({ color: e.target.value }).run()
              }
            />
          </div>
        </details>

        {/* LINK */}
        <details className={styles.toolbarGroup}>
          <summary>Insert</summary>
          <div className={styles.toolbarMenu}>
            <button onClick={handleSetLink}>Link</button>
          </div>
        </details>
      </div>

      {/* EDITOR */}
      <div className={styles.editorShell}>
        <EditorContent editor={editor} />
      </div>
    </section>
  );
}