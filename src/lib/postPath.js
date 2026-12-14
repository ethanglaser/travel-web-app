import { blogHome } from './customDomain'

// A post's permanent address: /b/<blog>/<title-words>-<post id>.
// The post is looked up by the id on the end, so the link keeps working even
// if the title (or the rest of the address) is edited later.
const UUID_AT_END = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function slugify(text) {
  return (text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/g, '')
}

export function postPath(blogSlug, post) {
  const words = slugify(post.title)
  const leaf = `${words ? `${words}-` : ''}${post.id}`
  // On a blog's own domain its posts sit at the root: globespinners.com/<leaf>.
  const home = blogHome(blogSlug)
  return home === '/' ? `/${leaf}` : `${home}/${leaf}`
}

export function postIdFromSlug(postSlug) {
  return postSlug?.match(UUID_AT_END)?.[0] ?? null
}
