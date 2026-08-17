'use client'

import { useRef, useState } from 'react'
import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import { StarterKit } from '@tiptap/starter-kit'
import { Placeholder } from '@tiptap/extensions'
import {
  Bold,
  Italic,
  Strikethrough,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Link as LinkIcon,
  Image as ImageIcon,
  Undo,
  Redo,
  Code2,
} from 'lucide-react'

import { createClient } from '@/lib/supabase/client'
import { MAX_IMAGE_BYTES, ALLOWED_IMAGE_MIME } from '@/lib/upload'

import { ResizableImage } from './resizable-image'

type EditorMode = 'rich' | 'html'

function ToolbarButton({
  onClick,
  active,
  disabled,
  label,
  children,
}: {
  onClick: () => void
  active?: boolean
  disabled?: boolean
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      className={`rounded-md p-1.5 text-zinc-600 transition-colors hover:bg-black/4 disabled:pointer-events-none disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-white/6 ${
        active ? 'bg-black/8 text-zinc-950 dark:bg-white/10 dark:text-zinc-50' : ''
      }`}
    >
      {children}
    </button>
  )
}

function SourceToggle({ mode, onToggle }: { mode: EditorMode; onToggle: () => void }) {
  return (
    <ToolbarButton
      label={mode === 'html' ? 'Back to rich text' : 'Edit HTML source'}
      active={mode === 'html'}
      onClick={onToggle}
    >
      <Code2 className="h-4 w-4" />
    </ToolbarButton>
  )
}

function Toolbar({
  editor,
  onImageClick,
  mode,
  onToggleMode,
}: {
  editor: Editor
  onImageClick: () => void
  mode: EditorMode
  onToggleMode: () => void
}) {
  function setLink() {
    const previousUrl = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('URL', previousUrl ?? 'https://')
    if (url === null) return
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-black/8 p-1.5 dark:border-white/14.5">
      <ToolbarButton label="Bold" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Italic" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Strikethrough" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Heading"
        active={editor.isActive('heading', { level: 2 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
      >
        <Heading2 className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Bullet list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Quote" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
        <Quote className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Link" active={editor.isActive('link')} onClick={setLink}>
        <LinkIcon className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Insert image" onClick={onImageClick}>
        <ImageIcon className="h-4 w-4" />
      </ToolbarButton>
      <div className="mx-1 h-5 w-px bg-black/8 dark:bg-white/14.5" />
      <ToolbarButton label="Undo" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>
        <Undo className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton label="Redo" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>
        <Redo className="h-4 w-4" />
      </ToolbarButton>
      <div className="mx-1 h-5 w-px bg-black/8 dark:bg-white/14.5" />
      <SourceToggle mode={mode} onToggle={onToggleMode} />
    </div>
  )
}

export function BlogBodyEditor({
  content,
  onChangeHTML,
}: {
  content: string
  onChangeHTML: (html: string) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [mode, setMode] = useState<EditorMode>('rich')
  const [html, setHtml] = useState(content)

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true, defaultProtocol: 'https' } }),
      ResizableImage,
      Placeholder.configure({ placeholder: 'Write your post…' }),
    ],
    content,
    onUpdate: ({ editor }) => {
      const next = editor.getHTML()
      setHtml(next)
      onChangeHTML(next)
    },
    editorProps: {
      attributes: {
        class: 'blog-content min-h-[300px] max-w-none px-3 py-3 text-sm focus:outline-none',
      },
    },
  })

  function toggleMode() {
    if (!editor) return

    if (mode === 'rich') {
      // Take the current document as-is; nothing is lost going this direction.
      setHtml(editor.getHTML())
      setMode('html')
      return
    }

    // Coming back the other way is lossy: Tiptap reparses through its schema, so any
    // markup it has no node for is dropped. Pushing the source in and then reading the
    // result back means the form always holds exactly what the editor now contains,
    // rather than source the editor has silently discarded.
    editor.commands.setContent(html)
    const normalised = editor.getHTML()
    setHtml(normalised)
    onChangeHTML(normalised)
    setMode('rich')
  }

  async function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !editor) return

    setUploadError(null)
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('Image is too large (max 10MB)')
      return
    }
    if (!ALLOWED_IMAGE_MIME.includes(file.type)) {
      setUploadError('Unsupported image type — use PNG, JPEG, WebP, or GIF')
      return
    }

    setUploading(true)
    const supabase = createClient()
    const path = `${crypto.randomUUID()}-${file.name}`
    const { error } = await supabase.storage.from('blog-images').upload(path, file)
    setUploading(false)

    if (error) {
      setUploadError(error.message)
      return
    }

    const { data } = supabase.storage.from('blog-images').getPublicUrl(path)
    editor.chain().focus().setImage({ src: data.publicUrl, alt: file.name }).run()
  }

  if (!editor) {
    return <div className="min-h-[340px] rounded-md border border-black/8 dark:border-white/14.5" />
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="rounded-md border border-black/8 dark:border-white/14.5 dark:bg-zinc-950">
        {mode === 'rich' ? (
          <Toolbar
            editor={editor}
            onImageClick={() => fileInputRef.current?.click()}
            mode={mode}
            onToggleMode={toggleMode}
          />
        ) : (
          // Formatting buttons act on the editor document, which is not what is on screen
          // in source mode, so only the toggle stays.
          <div className="flex items-center justify-between gap-2 border-b border-black/8 p-1.5 dark:border-white/14.5">
            <span className="pl-1.5 text-sm text-zinc-500 dark:text-zinc-400">HTML source</span>
            <SourceToggle mode={mode} onToggle={toggleMode} />
          </div>
        )}

        {mode === 'rich' ? (
          <EditorContent editor={editor} />
        ) : (
          <textarea
            value={html}
            onChange={(e) => {
              // Written straight to the form: in source mode the raw HTML is the document,
              // so it must not be laundered through the editor schema on the way out.
              setHtml(e.target.value)
              onChangeHTML(e.target.value)
            }}
            spellCheck={false}
            aria-label="HTML source"
            placeholder="<p>Paste or write HTML…</p>"
            className="min-h-[300px] w-full resize-y bg-transparent px-3 py-3 font-mono text-sm leading-relaxed focus:outline-none"
          />
        )}
      </div>

      {mode === 'html' && (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Saved as written. Rendering keeps{' '}
          <code className="rounded bg-black/5 px-1 py-0.5 text-xs dark:bg-white/10">
            p br strong em s u h1 h2 h3 blockquote ul ol li a img code pre hr
          </code>{' '}
          — anything else is stripped on the published page. Switching back to rich text
          reparses through the editor and can drop markup it has no node for.
        </p>
      )}
      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_IMAGE_MIME.join(',')}
        onChange={handleImageChange}
        className="hidden"
      />
      {uploading && <p className="text-sm text-zinc-500">Uploading image…</p>}
      {uploadError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {uploadError}
        </p>
      )}
    </div>
  )
}
