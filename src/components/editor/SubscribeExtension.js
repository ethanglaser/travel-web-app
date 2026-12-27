import { Node, mergeAttributes } from '@tiptap/core'
import { ReactNodeViewRenderer } from '@tiptap/react'
import SubscribeNodeView from './SubscribeNodeView'

// A block that renders the email-subscribe form inside a post. It stores no
// data: the blog comes from the post it is shown in.
const Subscribe = Node.create({
  name: 'subscribe',
  group: 'block',
  atom: true,
  draggable: true,

  parseHTML() {
    return [{ tag: 'div[data-type="subscribe"]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-type': 'subscribe' })]
  },

  addNodeView() {
    return ReactNodeViewRenderer(SubscribeNodeView)
  },

  addCommands() {
    return {
      insertSubscribe:
        () =>
        ({ commands }) =>
          commands.insertContent({ type: this.name }),
    }
  },
})

export default Subscribe
