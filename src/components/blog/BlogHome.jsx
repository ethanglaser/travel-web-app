import { Link } from 'react-router-dom'
import { Compass, Pencil } from 'lucide-react'

const MAX_TILES = 6

// A photo tile with a title on top — shared by pinned tags and pinned posts so
// the two sections look like one family.
function Tile({ to, image, title, subtitle }) {
  return (
    <Link
      to={to}
      className="group relative block aspect-[4/3] overflow-hidden rounded-2xl bg-slate-900 border border-slate-800"
    >
      {image ? (
        <img
          src={image}
          alt=""
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
          <Compass className="w-10 h-10 text-slate-600" />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/10 group-hover:from-black/80 transition-colors" />
      <div className="absolute inset-x-0 bottom-0 p-4">
        <p className="font-semibold text-white text-lg leading-snug drop-shadow">{title}</p>
        {subtitle && <p className="text-xs text-slate-300 mt-0.5">{subtitle}</p>}
      </div>
    </Link>
  )
}

// The blog's landing page: cover photo + intro, then pinned tags, then pinned posts.
export default function BlogHome({ blog, tags, pinnedPosts, tagPath, postHref, canEdit, onEdit }) {
  const hasHero = !!blog.cover_url || !!blog.bio?.trim()
  const isEmpty = !hasHero && tags.length === 0 && pinnedPosts.length === 0

  return (
    <div className="max-w-screen-2xl mx-auto px-4 py-8 space-y-14">
      {hasHero && (
        <section>
          {blog.cover_url && (
            <div className="relative overflow-hidden rounded-3xl bg-slate-900">
              <img src={blog.cover_url} alt="" className="w-full h-[45vh] md:h-[60vh] object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <h2 className="absolute bottom-0 left-0 right-0 p-6 md:p-10 text-3xl md:text-5xl font-bold text-white drop-shadow">
                {blog.name}
              </h2>
            </div>
          )}
          {blog.bio?.trim() && (
            <p className="max-w-2xl mx-auto mt-8 text-center text-lg leading-relaxed text-slate-300 whitespace-pre-line">
              {blog.bio}
            </p>
          )}
        </section>
      )}

      {tags.length > 0 && (
        <section>
          <h2 className="text-xs font-semibold tracking-wide text-indigo-400 uppercase mb-4">Explore by adventure type</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {tags.slice(0, MAX_TILES).map(tag => (
              <Tile key={tag.id} to={tagPath(tag.id)} image={tag.image} title={tag.name} />
            ))}
          </div>
        </section>
      )}

      {pinnedPosts.length > 0 && (
        <section>
          <h2 className="text-xs font-semibold tracking-wide text-indigo-400 uppercase mb-4">Highlighted Posts</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {pinnedPosts.slice(0, MAX_TILES).map(post => (
              <Tile
                key={post.id}
                to={postHref(post)}
                image={post.thumbnail_url}
                title={post.title}
              />
            ))}
          </div>
        </section>
      )}

      {isEmpty && (
        <div className="text-center py-16 text-slate-500">
          <p className="text-lg mb-2">Welcome</p>
          {canEdit ? (
            <p className="text-sm">Use “Edit home page” to add a cover photo, an intro and your favorite tags and stories.</p>
          ) : (
            <p className="text-sm">Head to the Timeline to read the latest stories.</p>
          )}
        </div>
      )}

      {canEdit && (
        <div className="text-center">
          <button
            onClick={onEdit}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700"
          >
            <Pencil className="w-3.5 h-3.5" /> Edit home page
          </button>
        </div>
      )}
    </div>
  )
}
