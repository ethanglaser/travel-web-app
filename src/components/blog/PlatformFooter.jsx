import { Link } from 'react-router-dom'
import { isPlatformHost, PLATFORM_ORIGIN, PLATFORM_DOMAIN } from '../../lib/customDomain'

// "Created on spin-the-globe.com" — always names the platform, even when the
// blog is served from its own domain, and links to the platform's login.
export default function PlatformFooter() {
  const cls = 'text-slate-400 hover:text-slate-200 underline underline-offset-2'
  return (
    <footer className="border-t border-slate-900 py-8 text-center text-xs text-slate-600">
      Created on{' '}
      {isPlatformHost() ? (
        <Link to="/login" className={cls}>{PLATFORM_DOMAIN}</Link>
      ) : (
        <a href={`${PLATFORM_ORIGIN}/login`} className={cls}>{PLATFORM_DOMAIN}</a>
      )}
    </footer>
  )
}
