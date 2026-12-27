import { NodeViewWrapper } from '@tiptap/react'
import { Mail, Trash2 } from 'lucide-react'

// Editor-side stand-in; readers see the real form (see PostContent).
export default function SubscribeNodeView({ deleteNode }) {
  return (
    <NodeViewWrapper className="my-3">
      <div className="not-prose flex items-center justify-between gap-2 border border-dashed border-indigo-300 bg-indigo-50 rounded-lg px-3 py-2.5">
        <p className="flex items-center gap-2 text-sm text-indigo-700">
          <Mail className="w-4 h-4 shrink-0" />
          Email subscribe form — readers see an email box and Subscribe button here
        </p>
        <button type="button" onClick={deleteNode} className="text-gray-400 hover:text-red-500" title="Remove">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </NodeViewWrapper>
  )
}
