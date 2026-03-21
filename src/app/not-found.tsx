import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-6 text-slate-200">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-8 text-center shadow-2xl shadow-slate-950/40">
        <p className="text-sm font-medium uppercase tracking-[0.3em] text-indigo-400">
          404
        </p>
        <h1 className="mt-4 text-3xl font-semibold text-slate-50">
          Page not found
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-400">
          The page you were looking for is not available. Head back to the arena
          to continue the conversation.
        </p>
        <Link
          href="/arena"
          className="mt-6 inline-flex items-center justify-center rounded-full bg-indigo-500 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-400"
        >
          Return to arena
        </Link>
      </div>
    </main>
  );
}
