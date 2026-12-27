import { Link } from 'react-router-dom'
import { isPlatformHost, PLATFORM_ORIGIN, PLATFORM_DOMAIN } from '../../lib/customDomain'
import FeedbackButton from '../feedback/FeedbackButton'

// "Create your own on spin-the-globe.com" — always names the platform, even when the
// blog is served from its own domain, and links to the platform's login.
export default function PlatformFooter() {
  const cls = 'text-slate-400 hover:text-slate-200 underline underline-offset-2'
  return (
    <footer className="border-t border-slate-900 py-8 text-center text-xs text-slate-600 space-y-2">
      <p>
        Create your own on{' '}
        {isPlatformHost() ? (
          <Link to="/login" className={cls}>{PLATFORM_DOMAIN}</Link>
        ) : (
          <a href={`${PLATFORM_ORIGIN}/login`} className={cls}>{PLATFORM_DOMAIN}</a>
        )}
      </p>
      <p><FeedbackButton className={cls} label="Send feedback or ideas" /></p>
    </footer>
  )
}
