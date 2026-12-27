import { useState } from 'react'
import { Map, BookOpen, PenLine, Rss, User, Globe, MessageSquare, X } from 'lucide-react'
import FeedbackButton from '../feedback/FeedbackButton'

const STEPS = [
  {
    icon: Globe,
    title: 'Welcome to Spin the Globe',
    body: 'A place to map where you have been, plan where you are going, and share the stories with friends and family. Here is a quick tour of the tabs along the bottom.',
    note: '* Spin the Globe is still under development. Things will change and improve over time, and some rough edges are expected.',
  },
  {
    icon: Map,
    title: 'Home',
    body: 'Your travel map. Places you have posted about show up as pins, and upcoming trips show as a different color that only you can see.',
  },
  {
    icon: BookOpen,
    title: 'Plan',
    body: 'Plan upcoming trips: add stops and dates, track a budget, and keep it all in one place. Plans are private to you.',
  },
  {
    icon: PenLine,
    title: 'Post',
    body: 'Write about a trip with photos, slideshows and mini maps. Publish it to your blog, or save a draft. When you publish, you can choose whether to email your subscribers.',
  },
  {
    icon: Rss,
    title: 'Feed',
    body: 'Catch up on blogs you follow, and search for other blogs and travelers to follow.',
  },
  {
    icon: User,
    title: 'Profile',
    body: 'Set your username, rename your blog, change its look, invite someone to write with you, and see who follows along.',
  },
  {
    icon: MessageSquare,
    title: 'Tell us what you think',
    body: 'Found something confusing, or have an idea? Send feedback or a feature request any time. It goes straight to the person who built this. You will also find the link on your Profile page and at the bottom of every blog.',
    note: '* Remember, this is a work in progress, so your ideas really do shape what comes next.',
    feedback: true,
  },
]

// A short first-run tour. `onClose` is called on finish or skip.
export default function Walkthrough({ onClose }) {
  const [i, setI] = useState(0)
  const step = STEPS[i]
  const Icon = step.icon
  const last = i === STEPS.length - 1

  return (
    <div className="fixed inset-0 z-[1000] bg-black/60 flex items-center justify-center p-4">
      <div role="dialog" aria-modal="true" aria-label="Site walkthrough" className="relative bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center">
        <button onClick={onClose} className="absolute top-3 right-3 text-gray-400 hover:text-gray-600" aria-label="Skip walkthrough">
          <X className="w-5 h-5" />
        </button>

        <div className="mx-auto w-14 h-14 rounded-full bg-indigo-100 flex items-center justify-center mb-4">
          <Icon className="w-7 h-7 text-indigo-600" />
        </div>
        <h2 className="text-lg font-semibold text-gray-900 mb-2">{step.title}</h2>
        <p className="text-sm text-gray-600 leading-relaxed">{step.body}</p>
        {step.feedback && (
          <p className="mt-3">
            <FeedbackButton label="Send feedback now" className="text-sm text-indigo-600 hover:text-indigo-700 underline underline-offset-2" />
          </p>
        )}
        {step.note && <p className="mt-4 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-left">{step.note}</p>}

        <div className="flex justify-center gap-1.5 mt-5" aria-hidden="true">
          {STEPS.map((_, n) => (
            <span key={n} className={`w-1.5 h-1.5 rounded-full ${n === i ? 'bg-indigo-600' : 'bg-gray-300'}`} />
          ))}
        </div>

        <div className="flex items-center justify-between mt-5">
          {i > 0 ? (
            <button onClick={() => setI(i - 1)} className="text-sm text-gray-500 hover:text-gray-700 px-2 py-1">Back</button>
          ) : (
            <button onClick={onClose} className="text-sm text-gray-500 hover:text-gray-700 px-2 py-1">Skip</button>
          )}
          <button
            onClick={() => (last ? onClose() : setI(i + 1))}
            className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg hover:bg-indigo-700"
          >
            {last ? 'Get started' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  )
}
