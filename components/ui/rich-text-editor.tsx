"use client";

import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  IndentDecrease,
  IndentIncrease,
  Italic,
  List,
  ListOrdered,
  Redo2,
  Undo2,
} from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface RichTextEditorProps {
  id?: string;
  label?: string;
  labelClassName?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  helperText?: string;
  error?: string;
  disabled?: boolean;
  minHeightClassName?: string;
}

/**
 * Mengonversi teks polos lama (sebelum Tiptap) menjadi paragraf HTML agar
 * tampil rapi di editor tanpa kehilangan baris baru.
 */
function normalizeInitialContent(raw: string): string {
  if (!raw || !raw.trim()) return "";
  if (/<(p|ol|ul|li|strong|em|br)\b/i.test(raw)) {
    return raw;
  }
  return raw
    .split(/\r?\n/)
    .map((line) => (line.trim() ? `<p>${line}</p>` : "<p></p>"))
    .join("");
}

function ToolbarButton({
  active,
  disabled,
  title,
  onClick,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  title: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
        active
          ? "bg-primary-50 text-brand font-bold"
          : "hover:bg-surface hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

/**
 * Rich Text Editor (WYSIWYG) ringan berbasis Tiptap (React 19 + Next.js 16),
 * mendukung Bold, Italic, Daftar Bernomor (1. -> a. b. c.), Bullet, & Indentasi.
 */
export function RichTextEditor({
  id,
  label,
  labelClassName,
  value,
  onChange,
  placeholder,
  helperText,
  error,
  disabled = false,
  minHeightClassName = "min-h-[140px]",
}: RichTextEditorProps) {
  const autoId = useId();
  const labelId = `${id ?? autoId}-label`;
  const editorRef = useRef<Editor | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: false,
        code: false,
        codeBlock: false,
        blockquote: false,
        horizontalRule: false,
      }),
    ],
    content: normalizeInitialContent(value),
    editable: !disabled,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    onCreate: ({ editor: createdEditor }) => {
      editorRef.current = createdEditor;
    },
    onDestroy: () => {
      editorRef.current = null;
    },
    editorProps: {
      attributes: {
        ...(label ? { "aria-labelledby": labelId } : { "aria-label": placeholder || "Editor teks" }),
        class: cn(
          "notulensi-prose w-full px-4 py-3 text-body-sm text-ink outline-none",
          minHeightClassName,
        ),
      },
      handleKeyDown: (_view, event) => {
        const current = editorRef.current;
        if (event.key !== "Tab" || !current) return false;
        if (
          current.isActive("orderedList") ||
          current.isActive("bulletList") ||
          current.isActive("listItem")
        ) {
          event.preventDefault();
          if (event.shiftKey) {
            current.chain().focus().liftListItem("listItem").run();
          } else {
            current.chain().focus().sinkListItem("listItem").run();
          }
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const html = currentEditor.isEmpty ? "" : currentEditor.getHTML();
      onChange(html);
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor || editor.isFocused) return;
    const normalized = normalizeInitialContent(value);
    const currentHtml = editor.isEmpty ? "" : editor.getHTML();
    if (normalized !== currentHtml) {
      editor.commands.setContent(normalized || "", { emitUpdate: false });
    }
  }, [editor, value]);

  return (
    <div className="flex w-full flex-col gap-1.5">
      {label && (
        <span
          id={labelId}
          className={cn("text-body-sm font-medium text-ink", labelClassName)}
        >
          {label}
        </span>
      )}

      <div
        className={cn(
          "overflow-hidden rounded-2xl border bg-card transition-all duration-200 focus-within:ring-2",
          disabled && "bg-surface opacity-75",
          error
            ? "border-danger focus-within:border-danger focus-within:ring-danger/20"
            : "border-border-soft focus-within:border-primary focus-within:ring-primary/15",
        )}
      >
        {!disabled && (
          <div
            role="toolbar"
            aria-label={`Toolbar format ${label ?? "teks"}`}
            className="flex flex-wrap items-center gap-1 border-b border-border-soft bg-surface/60 px-2.5 py-1.5"
          >
            <ToolbarButton
              title="Tebal (Bold)"
              active={editor?.isActive("bold")}
              disabled={!editor}
              onClick={() => editor?.chain().focus().toggleBold().run()}
            >
              <Bold className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              title="Miring (Italic)"
              active={editor?.isActive("italic")}
              disabled={!editor}
              onClick={() => editor?.chain().focus().toggleItalic().run()}
            >
              <Italic className="h-4 w-4" />
            </ToolbarButton>

            <span className="mx-1 h-4 w-px bg-border-soft" />

            <ToolbarButton
              title="Daftar Bernomor (1. 2. 3.)"
              active={editor?.isActive("orderedList")}
              disabled={!editor}
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            >
              <ListOrdered className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              title="Daftar Poin (Bullet)"
              active={editor?.isActive("bulletList")}
              disabled={!editor}
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
            >
              <List className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              title="Sub-poin / Indent (a. b. c.)"
              disabled={!editor?.can().sinkListItem("listItem")}
              onClick={() =>
                editor?.chain().focus().sinkListItem("listItem").run()
              }
            >
              <IndentIncrease className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              title="Kurangi Indentasi"
              disabled={!editor?.can().liftListItem("listItem")}
              onClick={() =>
                editor?.chain().focus().liftListItem("listItem").run()
              }
            >
              <IndentDecrease className="h-4 w-4" />
            </ToolbarButton>

            <span className="mx-1 h-4 w-px bg-border-soft" />

            <ToolbarButton
              title="Urungkan (Undo)"
              disabled={!editor?.can().undo()}
              onClick={() => editor?.chain().focus().undo().run()}
            >
              <Undo2 className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              title="Ulangi (Redo)"
              disabled={!editor?.can().redo()}
              onClick={() => editor?.chain().focus().redo().run()}
            >
              <Redo2 className="h-4 w-4" />
            </ToolbarButton>
          </div>
        )}

        <div className="relative">
          {!value &&
            placeholder &&
            !editor?.isActive("orderedList") &&
            !editor?.isActive("bulletList") && (
              <p className="pointer-events-none absolute left-4 top-3 text-body-sm text-ink-subtle">
                {placeholder}
              </p>
            )}
          <EditorContent editor={editor} />
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-body-sm font-medium text-danger-ink">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-[12px] text-ink-muted">{helperText}</p>
      ) : null}
    </div>
  );
}
