import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f7f6] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="font-heading text-5xl font-extrabold tracking-tight text-[#bd1e1e]">404</p>
        <h1 className="mt-3 text-lg font-bold text-slate-900">This page could not be found.</h1>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-full bg-[#bd1e1e] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#a71919]"
        >
          Back to AI Drive Assistant
        </Link>
      </section>
    </main>
  );
}
