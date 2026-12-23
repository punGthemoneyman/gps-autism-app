import Link from "next/link";

export const metadata = { title: "Accessibility information | GPS Autism" };

export default function AccessibilityPage() {
  return <main className="mx-auto max-w-3xl space-y-6 px-5 py-10 text-slate-900">
    <Link prefetch={false} className="font-bold text-[#17446b] underline" href="/">← Return to GPS Autism</Link>
    <header><p className="eyebrow">GPS Autism · Multi-state beta</p><h1 className="mt-2 text-3xl font-extrabold text-[#17446b]">Accessibility information</h1><p className="mt-3 text-lg leading-7">GPS Autism is intended to support disabled people and families. Accessibility work is ongoing, and this beta has not had a complete independent audit.</p></header>
    <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">Current work and known limits</h2><ul className="mt-3 list-disc space-y-2 pl-6 leading-7"><li>The app includes a skip link, labeled controls, keyboard-accessible navigation patterns, and responsive layouts.</li><li>Complete testing with screen readers, voice control, keyboard-only navigation, zoom/reflow, captions, and color-contrast tools has not been completed.</li><li>No WCAG conformance or legal-compliance claim is being made.</li></ul></section>
    <section className="rounded-2xl border bg-white p-5"><h2 className="text-xl font-bold">Report an access barrier</h2><p className="mt-2 leading-7">Use the Support center to report the page, control, and assistive technology involved. Please avoid including health information or personal records. Support requests are stored in the app; email delivery and staffed response times are not connected yet.</p><Link prefetch={false} className="mt-4 inline-flex min-h-11 items-center rounded-xl border px-5 py-3 font-bold text-[#17446b]" href="/sections/support">Open Support center</Link></section>
    <p className="text-sm"><Link prefetch={false} className="font-bold text-[#17446b] underline" href="/pilot">Pilot guide and feature status</Link></p>
  </main>;
}
