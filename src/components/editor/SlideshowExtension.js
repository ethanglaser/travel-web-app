import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import SlideshowNodeView from './SlideshowNodeView'

const Slideshow = Node.create({
  name: 'slideshow',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      images: {
        default: [],
        parseHTML: element => {
          try {
            return JSON.parse(element.getAttribute('data-images') || '[]')
          } catch {
            return []
          }
        },
        renderHTML: attrs => ({ 'data-images': JSON.stringify(attrs.images || []) }),
      },
      width: {
        default: '100%',
        parseHTML: element => element.getAttribute('data-width') || '100%',
        renderHTML: attrs => ({ 'data-width': attrs.width || '100%' }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-type="slideshow"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'slideshow' })]
  },

  addNodeView() {
    return ReactNodeViewRenderer(SlideshowNodeView)
  },

  addCommands() {
    return {
      insertSlideshow:
        images =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs: { images } }),
    }
  },
})

export default Slideshow
