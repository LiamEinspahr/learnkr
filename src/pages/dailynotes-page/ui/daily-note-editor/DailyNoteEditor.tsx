import { useEffect, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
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

/* Only the pickers are nested. A menu is for a set of options you choose between now and then;
everything you reach for while actually writing sits in the bar itself. */
type OpenMenu = "size" | "align" | "color" | null;

type ToolbarState = {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  bulletList: boolean;
  orderedList: boolean;
  codeBlock: boolean;
  link: boolean;
  align: string;
  fontSize: string;
  color: string;
  highlight: string;
};

/* ---------------- CONSTANTS ---------------- */

const fontSizes: ReadonlyArray<readonly [string, string]> = [
  ["Small", "0.85rem"],
  ["Normal", "1rem"],
  ["Medium", "1.25rem"],
  ["Large", "1.5rem"],
  ["Extra large", "2rem"],
];

const alignments: ReadonlyArray<readonly [string, string]> = [
  ["Left", "left"],
  ["Center", "center"],
  ["Right", "right"],
  ["Justify", "justify"],
];

const defaultTextColor = "#f5f5f5";
const defaultHighlightColor = "#0047a0";

/* ---------------- HELPERS ---------------- */

function getPlainText(html: string) {
  const el = document.createElement("div");
  el.innerHTML = html;
  return el.textContent ?? "";
}

/* A study guide written elsewhere arrives on the clipboard as markup with no text/html flavour --
copying out of a code block only ever yields plain text. ProseMirror inserts that verbatim, so the
note ends up displaying the tags instead of the formatting they describe. This recognises the case
so the paste handler can parse it instead. */
function looksLikeHtml(text: string) {
  const trimmed = text.trim();

  if (!trimmed.startsWith("<") || !trimmed.endsWith(">")) return false;

  /* A lone opening tag is far more likely to be a snippet someone is writing a note about than a
  document to render, so a closing or self-closing tag is the price of admission. */
  if (!/<\/[a-z][\w-]*\s*>|<[a-z][\w-]*\b[^>]*\/>/i.test(trimmed)) return false;

  const parsed = new DOMParser().parseFromString(trimmed, "text/html").body;

  /* Markup has to have actually been consumed. Prose that merely happens to sit between angle
  brackets parses back to itself and stays literal. */
  return parsed.children.length > 0 && parsed.textContent !== trimmed;
}

function splitTags(value: string) {
  return value
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

/* Which alignment the cursor sits in. TextAlign only writes the attribute once it has been set,
so nothing matching means the paragraph is still on the default. */
function getActiveAlignment(instance: Editor) {
  return (
    alignments.find(([, value]) => instance.isActive({ textAlign: value }))?.[1] ?? "left"
  );
}

/* ---------------- COMPONENT ---------------- */

export default function DailyNoteEditor({
  noteToEdit,
  onCancel,
  onSave,
}: Props) {
  const [title, setTitle] = useState(noteToEdit?.title ?? "");
  const [tagsText, setTagsText] = useState(noteToEdit?.tags.join(", ") ?? "");
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  /* handlePaste is bound once, when the editor is created, so it cannot close over `editor`. */
  const editorRef = useRef<Editor | null>(null);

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
    editorProps: {
      handlePaste(view, event) {
        const instance = editorRef.current;
        const clipboard = event.clipboardData;

        if (!instance || !clipboard) return false;

        /* A genuine rich-text copy carries its own markup; ProseMirror reads that better than we
        would, so only the plain-text-only case is ours to handle. */
        if (clipboard.getData("text/html").trim()) return false;

        /* Inside a code block the markup is the subject of the note, not its formatting. This is
        also the way to paste markup literally when that is what you want. */
        if (view.state.selection.$from.parent.type.spec.code) return false;

        const text = clipboard.getData("text/plain");

        if (!looksLikeHtml(text)) return false;

        instance.commands.insertContent(text);
        return true;
      },
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  /* The editor does not re-render React on every transaction, so what is bold at the cursor has
  to be subscribed to explicitly. Without this the buttons are unlit switches: you cannot tell
  from the toolbar whether you are already typing in bold. */
  const toolbarState = useEditorState({
    editor,
    selector: ({ editor: instance }): ToolbarState | null => {
      if (!instance) return null;

      const textStyle = instance.getAttributes("textStyle");

      return {
        bold: instance.isActive("bold"),
        italic: instance.isActive("italic"),
        underline: instance.isActive("underline"),
        strike: instance.isActive("strike"),
        bulletList: instance.isActive("bulletList"),
        orderedList: instance.isActive("orderedList"),
        codeBlock: instance.isActive("codeBlock"),
        link: instance.isActive("link"),
        align: getActiveAlignment(instance),
        fontSize: typeof textStyle.fontSize === "string" ? textStyle.fontSize : "",
        color: typeof textStyle.color === "string" ? textStyle.color : "",
        highlight: instance.getAttributes("highlight").color ?? "",
      };
    },
  });

  useEffect(() => {
    if (!editor) return;

    setTitle(noteToEdit?.title ?? "");
    setTagsText(noteToEdit?.tags.join(", ") ?? "");

    editor.commands.setContent(noteToEdit?.contentHtml ?? "<p></p>");
  }, [noteToEdit, editor]);

  /* An open menu closes on the next click outside it or on Escape. The old panels could only be
  closed by clicking their own summary again, so they stacked up and stayed open over the page. */
  useEffect(() => {
    if (openMenu === null) return;

    function handlePointerDown(event: MouseEvent) {
      if (toolbarRef.current?.contains(event.target as Node)) return;

      setOpenMenu(null);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;

      setOpenMenu(null);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu]);

  if (!editor) return null;

  /* ---------------- ACTIONS ---------------- */

  function toggleMenu(menu: OpenMenu) {
    setOpenMenu((currentMenu) => (currentMenu === menu ? null : menu));
  }

  function setFontSize(size: string | null) {
    editor.chain().focus().setMark("textStyle", { fontSize: size }).run();
    setOpenMenu(null);
  }

  function setAlignment(alignment: string) {
    editor.chain().focus().setTextAlign(alignment).run();
    setOpenMenu(null);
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

      <div className={styles.toolbar} ref={toolbarRef}>
        <div className={styles.toolbarGroup}>
          <ToolButton
            label="B"
            title="Bold"
            glyphClass={styles.glyphBold}
            isActive={toolbarState?.bold === true}
            onClick={() => editor.chain().focus().toggleBold().run()}
          />
          <ToolButton
            label="I"
            title="Italic"
            glyphClass={styles.glyphItalic}
            isActive={toolbarState?.italic === true}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          />
          <ToolButton
            label="U"
            title="Underline"
            glyphClass={styles.glyphUnderline}
            isActive={toolbarState?.underline === true}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          />
          <ToolButton
            label="S"
            title="Strikethrough"
            glyphClass={styles.glyphStrike}
            isActive={toolbarState?.strike === true}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          />
        </div>

        <span className={styles.divider} />

        <div className={styles.toolbarGroup}>
          <ToolButton
            label="Bullets"
            title="Bullet list"
            isActive={toolbarState?.bulletList === true}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          />
          <ToolButton
            label="Numbers"
            title="Numbered list"
            isActive={toolbarState?.orderedList === true}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          />
          <ToolButton
            label="Code"
            title="Code block"
            isActive={toolbarState?.codeBlock === true}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          />
          <ToolButton
            label="Link"
            title="Add or edit a link"
            isActive={toolbarState?.link === true}
            onClick={handleSetLink}
          />
        </div>

        <span className={styles.divider} />

        <div className={styles.toolbarGroup}>
          <ToolMenu
            label="Text size"
            isOpen={openMenu === "size"}
            onToggle={() => toggleMenu("size")}
          >
            {fontSizes.map(([label, size]) => (
              <MenuItem
                key={size}
                label={label}
                isActive={toolbarState?.fontSize === size}
                onClick={() => setFontSize(size)}
              />
            ))}
            <MenuItem label="Reset to default" onClick={() => setFontSize(null)} />
          </ToolMenu>

          <ToolMenu
            label="Align"
            isOpen={openMenu === "align"}
            onToggle={() => toggleMenu("align")}
          >
            {alignments.map(([label, alignment]) => (
              <MenuItem
                key={alignment}
                label={label}
                isActive={toolbarState?.align === alignment}
                onClick={() => setAlignment(alignment)}
              />
            ))}
          </ToolMenu>

          {/* The only menu that stays open on use: picking a shade is a few tries, not one click. */}
          <ToolMenu
            label="Color"
            isOpen={openMenu === "color"}
            onToggle={() => toggleMenu("color")}
            alignRight
          >
            <label className={styles.colorRow}>
              <span>Text</span>
              <input
                type="color"
                value={toolbarState?.color || defaultTextColor}
                onChange={(e) =>
                  editor.chain().focus().setColor(e.target.value).run()
                }
              />
            </label>
            <MenuItem
              label="Reset text color"
              onClick={() => editor.chain().focus().unsetColor().run()}
            />

            <span className={styles.menuDivider} />

            <label className={styles.colorRow}>
              <span>Highlight</span>
              <input
                type="color"
                value={toolbarState?.highlight || defaultHighlightColor}
                onChange={(e) =>
                  editor.chain().focus().setHighlight({ color: e.target.value }).run()
                }
              />
            </label>
            <MenuItem
              label="Remove highlight"
              onClick={() => editor.chain().focus().unsetHighlight().run()}
            />
          </ToolMenu>
        </div>
      </div>

      {/* EDITOR */}
      <div className={styles.editorShell}>
        <EditorContent editor={editor} />
      </div>
    </section>
  );
}

/* ---------------- TOOLBAR PIECES ---------------- */

function ToolButton({
  label,
  title,
  isActive = false,
  glyphClass,
  onClick,
}: {
  label: string;
  title: string;
  isActive?: boolean;
  glyphClass?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={isActive}
      className={[styles.toolButton, glyphClass ?? "", isActive ? styles.toolButtonActive : ""]
        .filter((name) => name !== "")
        .join(" ")}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function ToolMenu({
  label,
  isOpen,
  onToggle,
  alignRight = false,
  children,
}: {
  label: string;
  isOpen: boolean;
  onToggle: () => void;
  alignRight?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={styles.menu}>
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={isOpen}
        className={`${styles.toolButton} ${isOpen ? styles.toolButtonActive : ""}`}
        onClick={onToggle}
      >
        {label} <span aria-hidden="true">▾</span>
      </button>

      {/* Absolutely positioned, so opening a menu floats over the page instead of shoving the
      writing area down the screen the way the old inline panels did. */}
      {isOpen && (
        <div className={alignRight ? styles.menuPanelRight : styles.menuPanel}>{children}</div>
      )}
    </div>
  );
}

function MenuItem({
  label,
  isActive = false,
  onClick,
}: {
  label: string;
  isActive?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={isActive ? styles.menuItemActive : styles.menuItem}
      onClick={onClick}
    >
      {label}
    </button>
  );
}
