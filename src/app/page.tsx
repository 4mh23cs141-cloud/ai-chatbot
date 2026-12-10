import Link from "next/link";
import { auth } from "@/auth";
import { ArrowRight, ArrowUpRight, AudioLines, Braces, LockKeyhole, Sparkles, WandSparkles } from "lucide-react";

export default async function HomePage() {
  const session = await auth();
  const destination = session?.user ? "/dashboard" : "/signup";

  return (
    <div className="nexus-landing min-h-screen overflow-hidden bg-[#09090d] text-white">
      <div className="landing-glow" aria-hidden="true" />
      <header className="relative z-10 mx-auto flex h-[76px] max-w-7xl items-center justify-between px-6 lg:px-10">
        <Link href="/" className="flex items-center gap-3" aria-label="Nexus AI home">
          <span className="brand-mark"><WandSparkles className="h-5 w-5" /></span>
          <span className="text-[17px] font-semibold tracking-[-0.04em]">nexus<span className="text-violet-300">.ai</span></span>
        </Link>
        <nav className="flex items-center gap-3">
          {session?.user ? <Link href="/dashboard" className="landing-nav-cta">Open workspace <ArrowRight className="h-4 w-4" /></Link> : <>
            <Link href="/login" className="rounded-full px-4 py-2 text-sm text-zinc-300 transition hover:text-white">Log in</Link>
            <Link href="/signup" className="landing-nav-cta">Get started <ArrowUpRight className="h-4 w-4" /></Link>
          </>}
        </nav>
      </header>
      <main className="relative z-10 mx-auto max-w-7xl px-6 lg:px-10">
        <section className="grid min-h-[680px] items-center gap-14 py-20 lg:grid-cols-[1.02fr_.98fr] lg:py-24">
          <div className="max-w-[620px]">
            <div className="eyebrow"><span className="status-dot" /> YOUR THOUGHTS, IN GOOD COMPANY</div>
            <h1 className="mt-7 text-[clamp(3.5rem,7.4vw,6.8rem)] font-semibold leading-[.96] tracking-[-.075em]">Ideas move<br />faster <span className="gradient-ink">together.</span></h1>
            <p className="mt-7 max-w-[490px] text-base leading-7 text-zinc-400 sm:text-lg sm:leading-8">Meet your focused AI workspace. Think out loud, untangle hard problems, and keep every useful conversation close.</p>
            <div className="mt-9 flex flex-wrap items-center gap-4"><Link href={destination} className="landing-primary">Start a conversation <ArrowRight className="h-4 w-4" /></Link>{!session?.user && <Link href="/login" className="text-sm text-zinc-400 transition hover:text-white">I already have an account</Link>}</div>
            <div className="mt-11 flex items-center gap-3 text-xs text-zinc-500"><LockKeyhole className="h-4 w-4 text-violet-300" /> Your chats are private and saved to your account</div>
          </div>
          <div className="preview-wrap">
            <div className="preview-card">
              <div className="preview-top"><div className="flex items-center gap-2"><span className="preview-logo"><WandSparkles className="h-3.5 w-3.5" /></span><span className="text-xs font-medium text-zinc-200">Nexus AI</span></div><span className="model-pill"><span className="status-dot" /> Gemini ready</span></div>
              <div className="preview-body"><div className="preview-user">Help me turn a big idea into a clear first step.</div><div className="flex gap-3"><span className="assistant-orb"><Sparkles className="h-4 w-4" /></span><div className="pt-1"><p className="text-sm leading-6 text-zinc-200">Let’s make it feel manageable. Start with one small experiment you can finish this week.</p><div className="mt-4 space-y-2"><div className="response-line w-[95%]" /><div className="response-line w-[72%]" /></div><div className="mt-5 flex gap-2"><span className="idea-chip"><Braces className="h-3 w-3" /> Break it down</span><span className="idea-chip"><AudioLines className="h-3 w-3" /> Talk it through</span></div></div></div></div>
              <div className="preview-input"><span>Ask Nexus anything...</span><span className="send-orb"><ArrowRight className="h-4 w-4" /></span></div><div className="preview-foot"><span>Thoughtful answers, one prompt at a time</span><span className="flex items-center gap-1.5"><span className="status-dot" /> Streaming</span></div>
            </div>
            <div className="float-note"><span className="note-icon"><Sparkles className="h-4 w-4" /></span><span><b>Stay in the flow</b><small>Your ideas have a home</small></span></div>
          </div>
        </section>
        <section className="feature-strip grid gap-px overflow-hidden rounded-2xl border border-white/[.08] bg-white/[.08] sm:grid-cols-3">
          <div className="feature-cell"><span className="feature-icon"><AudioLines className="h-4 w-4" /></span><div><h2>Live, as you think</h2><p>Answers stream in naturally, so you can follow along.</p></div></div>
          <div className="feature-cell"><span className="feature-icon"><Braces className="h-4 w-4" /></span><div><h2>Made for real work</h2><p>Ask about ideas, code, learning, or whatever’s next.</p></div></div>
          <div className="feature-cell"><span className="feature-icon"><LockKeyhole className="h-4 w-4" /></span><div><h2>Your space, your pace</h2><p>Find past chats and pick up right where you left off.</p></div></div>
        </section>
        <footer className="flex items-center justify-between py-8 text-xs text-zinc-600"><span>© {new Date().getFullYear()} Nexus AI</span><span>Built for the curious.</span></footer>
      </main>
    </div>
  );
}
