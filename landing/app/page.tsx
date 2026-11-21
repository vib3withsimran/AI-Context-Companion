import PayButton from '@/components/PayButton';

const features = [
  ['Smart prompt improvement', 'Tighten a prompt without bloating it. Your intent, names and code stay untouched.'],
  ['Usage awareness', 'See messages used per tool and get a warning on the page before you hit a limit.'],
  ['Context handoff', 'One click turns a chat into a summary: problem, attempts, decisions, code, next steps.'],
  ['Cross-model continuity', 'Send that summary to ChatGPT, Claude, Gemini and others. No starting over.'],
];

export default function Home() {
  return (
    <main className="mx-auto max-w-4xl px-6 py-20">
      <nav className="mb-24 flex items-center justify-between">
        <span className="flex items-center gap-2 text-sm font-semibold"><span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-indigo-300 to-pink-300" />Context Companion</span>
        <a href={process.env.NEXT_PUBLIC_CHROME_STORE_URL ?? '#'} className="glass rounded-full px-4 py-1.5 text-sm hover:bg-white/10">Add to Chrome</a>
      </nav>

      <section className="max-w-2xl">
        <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">Never lose your AI workflow.</h1>
        <p className="mt-6 text-lg text-white/60">A quiet companion for people who switch between AI tools. Pick up exactly where you left off, anywhere.</p>
        <a href={process.env.NEXT_PUBLIC_CHROME_STORE_URL ?? '#'} className="mt-8 inline-block rounded-xl bg-white/90 px-5 py-3 text-sm font-medium text-slate-900 hover:bg-white">Add to Chrome, it's free</a>
      </section>

      <section className="mt-24 grid gap-4 sm:grid-cols-2">
        {features.map(([t, d]) => (
          <div key={t} className="glass rounded-3xl p-6">
            <h2 className="font-medium">{t}</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/55">{d}</p>
          </div>
        ))}
      </section>

      <section className="mt-24 grid gap-4 sm:grid-cols-2">
        <div className="glass rounded-3xl p-6">
          <h2 className="font-medium">Free</h2>
          <p className="mt-1 text-3xl font-semibold">₹0</p>
          <p className="mt-3 text-sm text-white/55">Local prompt cleanup, usage tracking, handoffs and transfers. Everything stays on your device.</p>
        </div>
        <div className="glass rounded-3xl p-6">
          <h2 className="font-medium">Pro</h2>
          <p className="mt-1 text-3xl font-semibold">₹499<span className="text-sm font-normal text-white/50"> / year</span></p>
          <p className="mb-5 mt-3 text-sm text-white/55">Cloud sync of handoffs across devices and priority support.</p>
          <PayButton />
        </div>
      </section>

      <footer className="mt-24 text-xs text-white/35">Your chats are read only in your browser, only when you ask. Nothing is sent to our servers unless you sync.</footer>
    </main>
  );
}
