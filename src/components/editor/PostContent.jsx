import { Fragment } from 'react'
import Slideshow from './Slideshow'
import HighlightsMap from '../map/HighlightsMap'
import SubscribeForm from '../blog/SubscribeForm'

function renderInline(node) {
  let el = node.text ?? ''
  for (const mark of node.marks ?? []) {
    if (mark.type === 'bold') el = <strong>{el}</strong>
    else if (mark.type === 'italic') el = <em>{el}</em>
    else if (mark.type === 'link') {
      el = (
        <a href={mark.attrs?.href} target="_blank" rel="noopener noreferrer">
          {el}
        </a>
      )
    }
  }
  return el
}

function renderNode(node, key, blogId) {
  if (!node) return null
  const kids = (node.content || []).map((child, i) =>
    child.type === 'text' ? <Fragment key={i}>{renderInline(child)}</Fragment> : renderNode(child, i, blogId)
  )

  switch (node.type) {
    case 'doc':
      return <Fragment key={key}>{kids}</Fragment>
    case 'paragraph':
      return <p key={key}>{kids}</p>
    case 'heading': {
      const Tag = `h${node.attrs?.level || 2}`
      return <Tag key={key}>{kids}</Tag>
    }
    case 'bulletList':
      return <ul key={key}>{kids}</ul>
    case 'orderedList':
      return <ol key={key}>{kids}</ol>
    case 'listItem':
      return <li key={key}>{kids}</li>
    case 'blockquote':
      return <blockquote key={key}>{kids}</blockquote>
    case 'horizontalRule':
      return <hr key={key} />
    case 'hardBreak':
      return <br key={key} />
    case 'image': {
      const { src, alt, caption, width } = node.attrs || {}
      return (
        <figure key={key} className="not-prose mx-auto my-3" style={{ width: width || '100%' }}>
          <img src={src} alt={alt || ''} className="rounded-lg block mx-auto w-auto max-w-full" style={{ maxHeight: '80vh' }} />
          {caption && <figcaption className="mt-1.5 text-xs text-gray-500 text-center italic">{caption}</figcaption>}
        </figure>
      )
    }
    case 'slideshow':
      return <Slideshow key={key} images={node.attrs?.images || []} width={node.attrs?.width} />
    case 'miniMap':
      return (
        <div key={key} className="not-prose my-3 mx-auto" style={{ width: node.attrs?.width || '100%' }}>
          <HighlightsMap highlights={node.attrs?.pins || []} />
        </div>
      )
    case 'subscribe':
      // Needs to know which blog to subscribe to; omitted in contexts without one.
      return blogId ? (
        <div key={key} className="not-prose my-4 mx-auto max-w-[65ch]">
          <SubscribeForm blogId={blogId} />
        </div>
      ) : null
    default:
      return <Fragment key={key}>{kids}</Fragment>
  }
}

// Keep text at a readable line length while images/slideshows/maps can still go wider.
const READABLE = '[&>:is(p,h1,h2,h3,h4,ul,ol,blockquote,hr)]:max-w-[65ch] [&>:is(p,h1,h2,h3,h4,ul,ol,blockquote,hr)]:mx-auto'

export default function PostContent({ content, blogId, className = '', emptyMessage = 'No content.', emptyClassName = 'italic text-gray-400' }) {
  if (!content) return <p className={emptyClassName}>{emptyMessage}</p>
  return <div className={`${READABLE} ${className}`}>{renderNode(content, 'root', blogId)}</div>
}
