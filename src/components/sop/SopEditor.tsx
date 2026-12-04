'use client'

import { useEffect } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import TextStyle from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import Highlight from '@tiptap/extension-highlight'
import Image from '@tiptap/extension-image'
import Table from '@tiptap/extension-table'
import TableRow from '@tiptap/extension-table-row'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Minus,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react'

/** Cell shading from the original document (e.g. coloured header rows). */
const cellBackground = {
  backgroundColor: {
    default: null as string | null,
    parseHTML: (el: HTMLElement) => el.style.backgroundColor || null,
    renderHTML: (attrs: { backgroundColor?: string | null }) =>
      attrs.backgroundColor ? { style: `background-color:${attrs.backgroundColor}` } : {},
  },
}
const SopCell = TableCell.extend({ addAttributes() { return { ...this.parent?.(), ...cellBackground } } })
const SopHeader = TableHeader.extend({ addAttributes() { return { ...this.parent?.(), ...cellBackground } } })

/** Images sit inside text (logos in header tables) and keep their width. */
const SopImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute('width'),
        renderHTML: (attrs: { width?: string | null }) => (attrs.width ? { width: attrs.width } : {}),
      },
    }
  },
}).configure({ inline: true, allowBase64: false })

const EXTENSIONS = [
  StarterKit.configure({ heading: { levels: [1, 2, 3, 4] }, codeBlock: false, code: false }),
  Underline,
  TextStyle,
  Color,
  Highlight.configure({ multicolor: true }),
  TextAlign.configure({ types: ['heading', 'paragraph'] }),
  SopImage,
  Table.configure({ resizable: false }),
  TableRow,
  SopHeader,
  SopCell,
]

interface Props {
  html: string
  editable: boolean
  onChange?: (html: string) => void
}

/**
 * Shows a document's text and, when `editable`, lets the user change it.
 * Read-only mode is safe for any stored HTML: the editor keeps only the
 * elements it knows (no scripts, frames or event handlers survive).
 * To discard edits, remount it with a new `key`.
 */
export default function SopEditor({ html, editable, onChange }: Props) {
  const editor = useEditor({
    extensions: EXTENSIONS,
    content: html,
    editable,
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange?.(editor.getHTML()),
    editorProps: { attributes: { class: 'sop-doc focus:outline-none' } },
  })

  useEffect(() => {
    editor?.setEditable(editable)
  }, [editor, editable])

  if (!editor) return <div className="sop-doc min-h-[40vh]" />

  return (
    <div>
      {editable && <Toolbar editor={editor} />}
      {/* Anything still wider than the page scrolls here instead of spilling out. */}
      <div className="max-w-full overflow-x-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}

function Btn({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void
  active?: boolean
  disabled?: boolean
  title: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault() /* keep the text selection */}
      onClick={onClick}
      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-sm transition disabled:opacity-30 ${
        active
          ? 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300'
          : 'text-ink-600 hover:bg-cream-100 dark:text-ink-300 dark:hover:bg-ink-700'
      }`}
    >
      {children}
    </button>
  )
}

const Sep = () => <span className="mx-1 h-6 w-px bg-cream-200 dark:bg-ink-700" />

function Toolbar({ editor }: { editor: Editor }) {
  const chain = () => editor.chain().focus()
  const inTable = editor.isActive('table')
  const block = editor.isActive('heading', { level: 1 })
    ? 'h1'
    : editor.isActive('heading', { level: 2 })
      ? 'h2'
      : editor.isActive('heading', { level: 3 })
        ? 'h3'
        : 'p'
  const color = (editor.getAttributes('textStyle').color as string | undefined) || '#000000'

  return (
    <div className="sticky top-0 z-10 mb-3 rounded-xl border border-cream-200 bg-white/95 p-1.5 shadow-sm backdrop-blur dark:border-ink-700 dark:bg-ink-800/95">
      <div className="flex flex-wrap items-center gap-0.5">
        <Btn title="Undo" onClick={() => chain().undo().run()} disabled={!editor.can().undo()}>
          <Undo2 size={16} />
        </Btn>
        <Btn title="Redo" onClick={() => chain().redo().run()} disabled={!editor.can().redo()}>
          <Redo2 size={16} />
        </Btn>
        <Sep />
        <select
          value={block}
          onChange={(e) => {
            const v = e.target.value
            if (v === 'p') chain().setParagraph().run()
            else chain().setHeading({ level: Number(v[1]) as 1 | 2 | 3 }).run()
          }}
          className="h-8 rounded-md border border-cream-200 bg-transparent px-1.5 text-sm text-ink-700 dark:border-ink-600 dark:text-ink-200"
          title="Text style"
        >
          <option value="p">Normal</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
        </select>
        <Sep />
        <Btn title="Bold" active={editor.isActive('bold')} onClick={() => chain().toggleBold().run()}>
          <Bold size={16} />
        </Btn>
        <Btn title="Italic" active={editor.isActive('italic')} onClick={() => chain().toggleItalic().run()}>
          <Italic size={16} />
        </Btn>
        <Btn title="Underline" active={editor.isActive('underline')} onClick={() => chain().toggleUnderline().run()}>
          <UnderlineIcon size={16} />
        </Btn>
        <Btn title="Strikethrough" active={editor.isActive('strike')} onClick={() => chain().toggleStrike().run()}>
          <Strikethrough size={16} />
        </Btn>
        <label
          title="Text colour"
          className="relative inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md hover:bg-cream-100 dark:hover:bg-ink-700"
        >
          <span className="text-sm font-bold" style={{ color, borderBottom: `3px solid ${color}`, lineHeight: 1 }}>
            A
          </span>
          <input
            type="color"
            value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#000000'}
            onChange={(e) => chain().setColor(e.target.value).run()}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
        <Btn
          title="Highlight"
          active={editor.isActive('highlight')}
          onClick={() => chain().toggleHighlight({ color: '#fef08a' }).run()}
        >
          <Highlighter size={16} />
        </Btn>
        <Sep />
        <Btn title="Bullet list" active={editor.isActive('bulletList')} onClick={() => chain().toggleBulletList().run()}>
          <List size={16} />
        </Btn>
        <Btn
          title="Numbered list"
          active={editor.isActive('orderedList')}
          onClick={() => chain().toggleOrderedList().run()}
        >
          <ListOrdered size={16} />
        </Btn>
        <Sep />
        <Btn title="Align left" active={editor.isActive({ textAlign: 'left' })} onClick={() => chain().setTextAlign('left').run()}>
          <AlignLeft size={16} />
        </Btn>
        <Btn title="Centre" active={editor.isActive({ textAlign: 'center' })} onClick={() => chain().setTextAlign('center').run()}>
          <AlignCenter size={16} />
        </Btn>
        <Btn title="Align right" active={editor.isActive({ textAlign: 'right' })} onClick={() => chain().setTextAlign('right').run()}>
          <AlignRight size={16} />
        </Btn>
        <Btn title="Justify" active={editor.isActive({ textAlign: 'justify' })} onClick={() => chain().setTextAlign('justify').run()}>
          <AlignJustify size={16} />
        </Btn>
        <Sep />
        <Btn title="Horizontal line" onClick={() => chain().setHorizontalRule().run()}>
          <Minus size={16} />
        </Btn>
        <Btn
          title="Insert table"
          onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run()}
          disabled={inTable}
        >
          <TableIcon size={16} />
        </Btn>
      </div>

      {inTable && (
        <div className="mt-1 flex flex-wrap items-center gap-0.5 border-t border-cream-200 pt-1 text-xs dark:border-ink-700">
          <span className="px-1.5 font-medium text-ink-500">Table:</span>
          <Btn title="Add row above" onClick={() => chain().addRowBefore().run()}>+ Row above</Btn>
          <Btn title="Add row below" onClick={() => chain().addRowAfter().run()}>+ Row below</Btn>
          <Btn title="Add column left" onClick={() => chain().addColumnBefore().run()}>+ Col left</Btn>
          <Btn title="Add column right" onClick={() => chain().addColumnAfter().run()}>+ Col right</Btn>
          <Sep />
          <Btn title="Delete row" onClick={() => chain().deleteRow().run()}>− Row</Btn>
          <Btn title="Delete column" onClick={() => chain().deleteColumn().run()}>− Col</Btn>
          <Sep />
          <Btn title="Merge selected cells" onClick={() => chain().mergeCells().run()} disabled={!editor.can().mergeCells()}>
            Merge
          </Btn>
          <Btn title="Split cell" onClick={() => chain().splitCell().run()} disabled={!editor.can().splitCell()}>
            Split
          </Btn>
          <Sep />
          <Btn
            title="Delete the whole table"
            onClick={() => {
              if (confirm('Delete this whole table?')) chain().deleteTable().run()
            }}
          >
            <span className="text-danger-600">Delete table</span>
          </Btn>
        </div>
      )}
    </div>
  )
}
