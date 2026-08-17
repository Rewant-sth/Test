import { BareOnMobile } from '@/components/bare-on-mobile'
import { MountainBackdrop } from '@/components/mountain-backdrop'

import { signInWithGoogle } from './actions'

export default function LoginPage() {
  return (
    <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-zinc-50 px-4 dark:bg-black">
      <BareOnMobile />
      <MountainBackdrop />
      <form className="relative w-full max-w-md space-y-8 rounded-2xl border border-black/[.08] bg-white p-10 text-center shadow-sm dark:border-white/[.145] dark:bg-zinc-900">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-zinc-950 sm:text-3xl dark:text-zinc-50">
            Welcome to <span className="font-bold">Ace</span>Loksewa
          </h1>
          <p className="text-base text-zinc-500 dark:text-zinc-400">
            Join the discussion and help other candidates prepare.
          </p>
        </div>

        <button
          formAction={signInWithGoogle}
          className="flex w-full items-center justify-center gap-2.5 rounded-full border border-black/[.08] px-5 py-3 text-base font-medium transition-colors hover:bg-black/[.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:border-white/[.145] dark:hover:bg-[#1a1a1a]"
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v2.97h3.86c2.26-2.09 3.56-5.17 3.56-8.79z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-2.97c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.07C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.31A7.15 7.15 0 0 1 4.9 12c0-.8.14-1.57.37-2.31V6.62H1.29A11.93 11.93 0 0 0 0 12c0 1.93.46 3.76 1.29 5.38z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.94 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.07C6.22 6.86 8.87 4.75 12 4.75z"
            />
          </svg>
          Continue with Google
        </button>
      </form>
    </div>
  )
}
