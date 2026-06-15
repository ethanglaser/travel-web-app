export function jsonToHtml(json) {
  if (!json) return ''
  if (typeof json === 'string') return json

  const renderNode = node => {
    if (!node) return ''
    const children = () => (node.content || []).map(renderNode).join('')
    switch (node.type) {
      case 'doc': return children()
      case 'paragraph': return `<p>${children()}</p>`
      case 'heading': return `<h${node.attrs?.level || 2}>${children()}</h${node.attrs?.level || 2}>`
      case 'text': {
        let t = node.text || ''
        for (const mark of node.marks ?? []) {
          if (mark.type === 'bold') t = `<strong>${t}</strong>`
          else if (mark.type === 'italic') t = `<em>${t}</em>`
          else if (mark.type === 'link') t = `<a href="${mark.attrs?.href}" target="_blank" rel="noopener">${t}</a>`
        }
        return t
      }
      case 'bulletList': return `<ul>${children()}</ul>`
      case 'orderedList': return `<ol>${children()}</ol>`
      case 'listItem': return `<li>${children()}</li>`
      case 'blockquote': return `<blockquote>${children()}</blockquote>`
      case 'horizontalRule': return '<hr />'
      case 'image': return `<img src="${node.attrs?.src}" alt="${node.attrs?.alt || ''}" />`
      case 'hardBreak': return '<br />'
      default: return children()
    }
  }

  return renderNode(json)
}
