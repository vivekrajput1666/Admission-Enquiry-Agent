import { AskButton } from "@/components/AskButton";
import { ChatWidget } from "@/components/ChatWidget";
import { LeadForm } from "@/components/LeadForm";
import { formatInr, institute } from "@/lib/institute";

const NAV = [
  ["Courses", "#courses"],
  ["Why us", "#why"],
  ["Placement", "#placement"],
  ["FAQ", "#faq"],
  ["Contact", "#contact"],
];

export default function Home() {
  const { contact, placementSupport } = institute;
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">
        Skip to content
      </a>
      {institute.isSampleData && (
        <p className="bg-accent px-4 py-2 text-center text-xs font-bold">
          Sample data: names, fees, timings and contact details on this site are placeholders.
        </p>
      )}
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="wrap flex min-h-16 items-center justify-between gap-3">
          <a href="#main" className="flex min-w-0 items-center gap-2 font-extrabold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" width={32} height={32} />
            <span className="truncate">{institute.shortName}</span>
          </a>
          <nav aria-label="Main" className="hidden gap-6 text-sm font-semibold text-muted md:flex">
            {NAV.map(([label, href]) => <a key={href} href={href} className="hover:text-brand">{label}</a>)}
          </nav>
          <AskButton className="btn btn-primary shrink-0 px-4" />
        </div>
      </header>

      <main id="main">
        <section className="on-dark bg-ink text-white">
          <div className="wrap py-16 sm:py-24">
            <p className="text-sm font-bold uppercase tracking-wider text-accent">AI and full stack training</p>
            <h1 className="mt-3 max-w-3xl text-4xl leading-tight font-extrabold tracking-tight sm:text-6xl">{institute.tagline}</h1>
            <p className="mt-5 max-w-2xl text-lg text-indigo-100">{institute.intro}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <AskButton className="btn btn-accent" />
              <a href="#enquire" className="btn border border-white/40 hover:bg-white/10">Request a call back</a>
            </div>
          </div>
        </section>

        <section id="courses" className="wrap py-14 sm:py-20">
          <p className="eyebrow">Courses</p>
          <h2 className="h2">Choose your path</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {institute.courses.map((c) => (
              <li key={c.id} className="card flex flex-col">
                <h3 className="text-lg font-bold">{c.name}</h3>
                <p className="mt-2 text-sm text-muted">{c.summary}</p>
                <ul className="mt-4 list-disc space-y-1 pl-5 text-sm">
                  {c.topics.map((t) => <li key={t}>{t}</li>)}
                </ul>
                <dl className="mt-auto flex justify-between gap-3 border-t border-line pt-4 text-sm">
                  <div><dt className="text-muted">Duration</dt><dd className="font-bold">{c.duration}</dd></div>
                  <div className="text-right"><dt className="text-muted">Fee{institute.isSampleData && " (sample)"}</dt><dd className="font-bold">{formatInr(c.feeInr)}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
          <h3 className="mt-10 font-bold">Batch timings</h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            {institute.batches.map((b) => (
              <li key={b.name} className="rounded-xl bg-surface p-4 text-sm">
                <p className="font-bold">{b.name}</p>
                <p className="text-muted">{b.days}</p>
                <p>{b.time}</p>
              </li>
            ))}
          </ul>
        </section>

        <section id="why" className="bg-surface py-14 sm:py-20">
          <div className="wrap">
            <p className="eyebrow">Why choose us</p>
            <h2 className="h2">Built around doing, not watching</h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {institute.whyChooseUs.map((w) => (
                <li key={w.title} className="card">
                  <h3 className="font-bold">{w.title}</h3>
                  <p className="mt-2 text-sm text-muted">{w.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="placement" className="wrap py-14 sm:py-20">
          <p className="eyebrow">Placement support</p>
          <h2 className="h2">Help with your job search</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {placementSupport.items.map((item) => <li key={item} className="card font-semibold">{item}</li>)}
          </ul>
          <p className="mt-4 text-sm text-muted">{placementSupport.disclaimer}</p>
        </section>

        <section id="faq" className="bg-surface py-14 sm:py-20">
          <div className="wrap max-w-3xl">
            <p className="eyebrow">FAQ</p>
            <h2 className="h2">Common questions</h2>
            <div className="mt-8 space-y-3">
              {institute.faq.map((f) => (
                <details key={f.q} className="card py-0">
                  <summary className="flex min-h-14 cursor-pointer items-center font-bold">{f.q}</summary>
                  <p className="pb-4 text-muted">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="wrap grid gap-10 py-14 sm:py-20 md:grid-cols-2">
          <div>
            <p className="eyebrow">Contact</p>
            <h2 className="h2">Talk to the admissions team</h2>
            <dl className="mt-6 space-y-4">
              {[["Phone", contact.phone], ["Email", contact.email], ["Address", contact.address], ["Office hours", contact.hours]].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div id="enquire" className="card sm:p-7">
            <h2 className="mb-4 text-xl font-extrabold">Request a call back</h2>
            <LeadForm />
          </div>
        </section>
      </main>

      {/* Extra bottom space so the floating chat button never covers the last line. */}
      <footer className="border-t border-line pt-6 pb-24 text-sm text-muted">
        <p className="wrap">© {institute.name}</p>
      </footer>
      <ChatWidget />
    </>
  );
}
