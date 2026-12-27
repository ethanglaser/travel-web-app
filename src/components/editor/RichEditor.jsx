import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import {
  Bold, Italic, List, ListOrdered, Link as LinkIcon,
  Image as ImageIcon, Heading2, Quote, Minus, MapPinned, Mail,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import ImageExtension from './ImageExtension'
import SlideshowExtension from './SlideshowExtension'
import MiniMapExtension from './MiniMapExtension'
import SubscribeExtension from './SubscribeExtension'

function ToolbarButton({ onClick, active, title, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded hover:bg-gray-100 transition-colors ${
        active ? 'bg-gray-200 text-indigo-600' : 'text-gray-600'
      }`}
    >
      {children}
    </button>
  )
}

export default function RichEditor({ content, onChange, placeholder = 'Start writing…' }) {
  const { user } = useAuth()

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false } }),
      ImageExtension,
      SlideshowExtension,
      MiniMapExtension,
      SubscribeExtension,
      Placeholder.configure({ placeholder }),
    ],
    content: content ?? null,
    onUpdate: ({ editor }) => onChange?.(editor.getJSON()),
  })

  if (!editor) return null

  async function handleImageUpload() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = async () => {
      const file = input.files[0]
      if (!file) return

      if (file.size > 5 * 1024 * 1024) {
        alert('Image must be under 5 MB.')
        return
      }

      const path = `${user.id}/${Date.now()}-${file.name.replace(/\s+/g, '_')}`
      const { error } = await supabase.storage.from('post-media').upload(path, file)

      if (error) {
        if (error.message.includes('Bucket not found') || error.message.includes('bucket')) {
          alert(
            'Storage not set up yet.\n\nIn your Supabase dashboard:\n→ Storage → New bucket → name it "post-media" → enable Public\n\nThen try again, or use "Insert image URL" instead.'
          )
        } else {
          alert('Upload failed: ' + error.message + '\n\nTry using "Insert image URL" instead.')
        }
        return
      }

      const { data } = supabase.storage.from('post-media').getPublicUrl(path)
      editor.chain().focus().setImage({ src: data.publicUrl }).run()
    }
    input.click()
  }

  async function handleSlideshowUpload() {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.multiple = true
    input.onchange = async () => {
      const files = Array.from(input.files || [])
      if (files.length === 0) return

      const uploaded = []
      for (const file of files) {
        if (file.size > 5 * 1024 * 1024) continue
        const path = `${user.id}/${Date.now()}-${file.name.replace(/\s+/g, '_')}`
        const { error } = await supabase.storage.from('post-media').upload(path, file)
        if (!error) {
          const { data } = supabase.storage.from('post-media').getPublicUrl(path)
          uploaded.push({ src: data.publicUrl, alt: '' })
        }
      }
      if (uploaded.length > 0) editor.chain().focus().insertSlideshow(uploaded).run()
    }
    input.click()
  }

  function handleImageUrl() {
    const url = window.prompt('Paste an image URL:')
    if (!url) return
    if (!/^https?:\/\/.+\.(jpg|jpeg|png|gif|webp|svg)(\?.*)?$/i.test(url)) {
      if (!window.confirm('This URL may not be an image. Insert anyway?')) return
    }
    editor.chain().focus().setImage({ src: url }).run()
  }

  function handleLink() {
    const url = window.prompt('URL:')
    if (!url) return
    editor.chain().focus().setLink({ href: url }).run()
  }

  return (
    <div className="border border-gray-200 rounded-xl bg-white">
      <div className="sticky top-0 z-10 flex flex-wrap gap-0.5 p-2 border-b border-gray-100 bg-gray-50 rounded-t-xl">
        <ToolbarButton onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive('bold')} title="Bold">
          <Bold className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive('italic')} title="Italic">
          <Italic className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} active={editor.isActive('heading', { level: 2 })} title="Heading">
          <Heading2 className="w-4 h-4" />
        </ToolbarButton>
        <div className="w-px h-6 bg-gray-200 mx-1 self-center" />
        <ToolbarButton onClick={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive('bulletList')} title="Bullet list">
          <List className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleOrderedList().run()} active={editor.isActive('orderedList')} title="Numbered list">
          <ListOrdered className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().toggleBlockquote().run()} active={editor.isActive('blockquote')} title="Quote">
          <Quote className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().setHorizontalRule().run()} title="Divider">
          <Minus className="w-4 h-4" />
        </ToolbarButton>
        <div className="w-px h-6 bg-gray-200 mx-1 self-center" />
        <ToolbarButton onClick={handleLink} active={editor.isActive('link')} title="Link">
          <LinkIcon className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().insertMiniMap().run()} title="Insert mini map">
          <MapPinned className="w-4 h-4" />
        </ToolbarButton>
        <ToolbarButton onClick={() => editor.chain().focus().insertSubscribe().run()} title="Insert email subscribe form">
          <Mail className="w-4 h-4" />
        </ToolbarButton>
        <div className="relative group">
          <ToolbarButton title="Insert image">
            <ImageIcon className="w-4 h-4" />
          </ToolbarButton>
          <div className="absolute left-0 top-full mt-1 hidden group-hover:flex flex-col bg-white border border-gray-200 rounded-lg shadow-lg z-20 min-w-[160px] overflow-hidden">
            <button
              type="button"
              onClick={handleImageUpload}
              className="px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 text-left whitespace-nowrap"
            >
              Upload from device
            </button>
            <button
              type="button"
              onClick={handleImageUrl}
              className="px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 text-left whitespace-nowrap border-t border-gray-100"
            >
              Insert image URL
            </button>
            <button
              type="button"
              onClick={handleSlideshowUpload}
              className="px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 text-left whitespace-nowrap border-t border-gray-100"
            >
              Insert slideshow (multiple photos)
            </button>
          </div>
        </div>
      </div>

      <EditorContent
        editor={editor}
        className="prose prose-sm max-w-none p-4 min-h-[200px] focus:outline-none [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[180px] [&_.ProseMirror_p.is-editor-empty:first-child::before]:content-[attr(data-placeholder)] [&_.ProseMirror_p.is-editor-empty:first-child::before]:text-gray-400 [&_.ProseMirror_p.is-editor-empty:first-child::before]:float-left [&_.ProseMirror_p.is-editor-empty:first-child::before]:pointer-events-none [&_.ProseMirror_img]:rounded-lg [&_.ProseMirror_img]:max-w-full"
      />
    </div>
  )
}
