import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import MiniMapNodeView from './MiniMapNodeView'

const MiniMap = Node.create({
  name: 'miniMap',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      pins: {
        default: [],
        parseHTML: element => {
          try {
            return JSON.parse(element.getAttribute('data-pins') || '[]')
          } catch {
            return []
          }
        },
        renderHTML: attrs => ({ 'data-pins': JSON.stringify(attrs.pins || []) }),
      },
      width: {
        default: '100%',
        parseHTML: element => element.getAttribute('data-width') || '100%',
        renderHTML: attrs => ({ 'data-width': attrs.width || '100%' }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-type="mini-map"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'mini-map' })]
  },

  addNodeView() {
    return ReactNodeViewRenderer(MiniMapNodeView)
  },

  addCommands() {
    return {
      insertMiniMap:
        () =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { pins: [] } }),
    }
  },
})

export default MiniMap
