import Link from "next/link";
import { FadeIn } from "@/components/ui/fade-in";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0a0f1e] font-sans text-[#f5f0e8] antialiased">
      {/* ================================================================ */}
      {/* HERO                                                             */}
      {/* ================================================================ */}
      <section className="relative flex min-h-screen flex-col">
        {/* Nav */}
        <nav className="flex items-center justify-between px-8 py-6 md:px-16">
          <Link href="/" className="text-xl font-semibold tracking-tight">
            Shift
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-sm text-[#d9d0c0] transition-colors hover:text-[#f5f0e8]"
            >
              Login
            </Link>
            <Link
              href="/signup"
              className="rounded bg-[#d4a24e] px-4 py-2 text-sm font-medium text-[#0a0f1e] transition-colors hover:bg-[#c4922e]"
            >
              Get Started
            </Link>
          </div>
        </nav>

        {/* Hero content */}
        <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
          <FadeIn>
            <h1 className="max-w-3xl text-5xl font-bold leading-tight tracking-tight md:text-6xl lg:text-7xl">
              Turn strategy into adoption
            </h1>
          </FadeIn>
          <FadeIn delay={150}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[#d9d0c0] md:text-xl">
              70% of transformations fail because change is managed with
              spreadsheets and slide decks. Shift uses AI to generate
              persona-level impact assessments, stakeholder risk maps, and
              cascade-ready communications in minutes.
            </p>
          </FadeIn>
          <FadeIn delay={300}>
            <div className="mt-10">
              <Link
                href="/signup"
                className="rounded bg-[#d4a24e] px-8 py-3 text-base font-medium text-[#0a0f1e] transition-colors hover:bg-[#c4922e]"
              >
                Start your first project
              </Link>
              <p className="mt-3 text-sm text-[#d9d0c0]/50">
                No credit card required
              </p>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* ================================================================ */}
      {/* THE PROBLEM                                                      */}
      {/* ================================================================ */}
      <section className="bg-[#f5f0e8] px-8 py-24 text-[#111827] md:px-16">
        <div className="mx-auto max-w-5xl">
          <FadeIn>
            <h2 className="text-center text-3xl font-bold tracking-tight md:text-4xl">
              The gap between strategy and execution is a people problem
            </h2>
          </FadeIn>

          <FadeIn delay={100}>
            <div className="mt-16 grid grid-cols-1 gap-12 md:grid-cols-3">
              <StatBlock number="67%" label="of transformations underperform" source="EY-Oxford" />
              <StatBlock number="70%" label="of software implementations fail on adoption" source="" />
              <StatBlock number="39%" label="of failures caused by employee resistance" source="" />
            </div>
          </FadeIn>

          <FadeIn delay={200}>
            <p className="mx-auto mt-16 max-w-3xl text-center text-lg leading-relaxed text-[#111827]/80">
              Your leadership team has the strategy. Your project team has the
              plan. What&apos;s missing is the connective tissue: specific,
              role-level change communications that tell every person in the
              organization exactly what changes for them, when, and why.
            </p>
          </FadeIn>
        </div>
      </section>

      {/* ================================================================ */}
      {/* HOW IT WORKS                                                     */}
      {/* ================================================================ */}
      <section className="bg-[#111827] px-8 py-24 md:px-16">
        <div className="mx-auto max-w-5xl">
          <FadeIn>
            <h2 className="text-center text-3xl font-bold tracking-tight md:text-4xl">
              Three steps. Every deliverable.
            </h2>
          </FadeIn>

          <div className="mt-16 grid grid-cols-1 gap-8 md:grid-cols-3">
            <FadeIn delay={0}>
              <StepCard
                number="1"
                title="Define the change"
                description="Describe what's changing: process, technology, structure. Upload your org chart or add roles manually."
              />
            </FadeIn>
            <FadeIn delay={150}>
              <StepCard
                number="2"
                title="AI analyzes impact"
                description="Shift maps every change to every role, predicts resistance, and identifies where adoption will stall."
              />
            </FadeIn>
            <FadeIn delay={300}>
              <StepCard
                number="3"
                title="Generate everything"
                description="Persona impact assessments. Stakeholder heat maps. Leadership announcements. Manager talking points. Persona FAQs. All in minutes."
              />
            </FadeIn>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* OUTPUT SHOWCASE                                                   */}
      {/* ================================================================ */}
      <section className="bg-[#f5f0e8] px-8 py-24 text-[#111827] md:px-16">
        <div className="mx-auto max-w-5xl">
          <FadeIn>
            <h2 className="text-center text-3xl font-bold tracking-tight md:text-4xl">
              What Shift generates
            </h2>
          </FadeIn>

          <div className="mt-16 space-y-8">
            {/* Card 1: Persona Impact Assessment */}
            <FadeIn>
              <MockCard title="Persona Impact Assessment">
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#f5f0e8]">
                      Regional Finance Director
                    </span>
                    <span className="rounded bg-[#c4504a]/15 px-1.5 py-0.5 text-xs font-medium text-[#c4504a]">
                      high impact
                    </span>
                    <span className="rounded bg-[#c4504a]/15 px-1.5 py-0.5 text-xs font-medium text-[#c4504a]">
                      high resistance
                    </span>
                  </div>
                  <p className="text-xs uppercase tracking-wider text-[#d9d0c0]/60">
                    What changes for you
                  </p>
                  <div className="space-y-1.5 text-sm text-[#ebe4d8]">
                    <p>Your month-end close process moves from local spreadsheets to SAP S/4HANA.</p>
                    <p>Your team of 7 analysts will report into the New York shared services center.</p>
                    <p>AP/AR approval authority transfers to the centralized finance lead.</p>
                  </div>
                </div>
              </MockCard>
            </FadeIn>

            {/* Card 2: Stakeholder Heat Map */}
            <FadeIn delay={100}>
              <MockCard title="Stakeholder Risk Matrix">
                <div className="relative h-48 rounded bg-[#0a0f1e]">
                  {/* Quadrant labels */}
                  <span className="absolute left-[18%] top-[18%] text-xs text-[#d9d0c0]/20">Address</span>
                  <span className="absolute right-[18%] top-[18%] text-xs text-[#d9d0c0]/20">Priority</span>
                  <span className="absolute left-[18%] bottom-[18%] text-xs text-[#d9d0c0]/20">Monitor</span>
                  <span className="absolute right-[18%] bottom-[18%] text-xs text-[#d9d0c0]/20">Inform</span>
                  {/* Grid lines */}
                  <div className="absolute left-1/2 top-0 h-full w-px bg-[#1f2b3d]" />
                  <div className="absolute left-0 top-1/2 h-px w-full bg-[#1f2b3d]" />
                  {/* Dots */}
                  <div className="absolute left-[72%] top-[22%] h-8 w-8 rounded-full bg-[#c4504a]/70" title="Finance Director" />
                  <div className="absolute left-[68%] top-[28%] h-10 w-10 rounded-full bg-[#d4a24e]/70" title="Finance Analyst" />
                  <div className="absolute left-[30%] top-[65%] h-5 w-5 rounded-full bg-[#6b8fd4]/70" title="Client RM" />
                  <div className="absolute left-[25%] top-[72%] h-4 w-4 rounded-full bg-[#5a9a6b]/70" title="Exec Assistant" />
                  <div className="absolute left-[60%] top-[30%] h-6 w-6 rounded-full bg-[#c474b4]/70" title="Office MD" />
                  {/* Axes */}
                  <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[10px] text-[#d9d0c0]/30">
                    Impact →
                  </span>
                  <span className="absolute left-1 top-1/2 -translate-y-1/2 -rotate-90 text-[10px] text-[#d9d0c0]/30">
                    Resistance →
                  </span>
                </div>
              </MockCard>
            </FadeIn>

            {/* Card 3: Communications */}
            <FadeIn delay={200}>
              <MockCard title="Cascade Communications — Persona FAQ">
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium text-[#f5f0e8]">
                      Will I lose my job?
                    </p>
                    <p className="mt-1 text-sm text-[#ebe4d8]">
                      No. This transformation changes where and how finance work gets
                      done, not whether it gets done. Your analytical skills and
                      process knowledge are critical to the shared services model.
                      Some roles will relocate to hub offices. Relocation decisions
                      will be communicated individually by March 2026.
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-[#f5f0e8]">
                      What happens to my current tools?
                    </p>
                    <p className="mt-1 text-sm text-[#ebe4d8]">
                      QuickBooks and local Access databases will be replaced by SAP
                      S/4HANA. Training begins in Q2 with a dedicated onboarding
                      track for finance analysts.
                    </p>
                  </div>
                </div>
              </MockCard>
            </FadeIn>
          </div>
        </div>
      </section>

      {/* ================================================================ */}
      {/* CTA                                                              */}
      {/* ================================================================ */}
      <section className="bg-[#0a0f1e] px-8 py-24 text-center md:px-16">
        <div className="mx-auto max-w-3xl">
          <FadeIn>
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              Stop managing change with slide decks.
            </h2>
          </FadeIn>
          <FadeIn delay={150}>
            <div className="mt-10">
              <Link
                href="/signup"
                className="rounded bg-[#d4a24e] px-8 py-3 text-base font-medium text-[#0a0f1e] transition-colors hover:bg-[#c4922e]"
              >
                Start your first project
              </Link>
            </div>
            <p className="mt-6 text-sm text-[#d9d0c0]/60">
              Built for change management practitioners. Powered by AI.
            </p>
          </FadeIn>
        </div>
      </section>

      {/* ================================================================ */}
      {/* FOOTER                                                           */}
      {/* ================================================================ */}
      <footer className="border-t border-[#1f2b3d] bg-[#0a0f1e] px-8 py-10 md:px-16">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 md:flex-row">
          <span className="text-sm font-semibold tracking-tight">Shift</span>
          <div className="flex items-center gap-6 text-sm text-[#d9d0c0]/60">
            <Link href="/login" className="hover:text-[#f5f0e8]">Login</Link>
            <Link href="/signup" className="hover:text-[#f5f0e8]">Sign Up</Link>
            <a href="https://joelpeter.me" target="_blank" rel="noopener noreferrer" className="hover:text-[#f5f0e8]">
              Built by Joel Peter
            </a>
          </div>
          <p className="text-xs text-[#d9d0c0]/30">
            © {new Date().getFullYear()} Shift. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function StatBlock({
  number,
  label,
  source,
}: {
  number: string;
  label: string;
  source: string;
}) {
  return (
    <div className="text-center">
      <p className="text-5xl font-bold tracking-tight text-[#111827]">
        {number}
      </p>
      <p className="mt-2 text-sm text-[#111827]/70">{label}</p>
      {source && (
        <p className="mt-1 text-xs text-[#111827]/40">({source})</p>
      )}
    </div>
  );
}

function StepCard({
  number,
  title,
  description,
}: {
  number: string;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded border border-[#1f2b3d] bg-[#1a2332] p-6">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#d4a24e] text-lg font-bold text-[#0a0f1e]">
        {number}
      </div>
      <h3 className="text-lg font-semibold text-[#f5f0e8]">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-[#d9d0c0]">
        {description}
      </p>
    </div>
  );
}

function MockCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded border border-[#1f2b3d] bg-[#1a2332]">
      <div className="border-b border-[#1f2b3d] px-5 py-3">
        <p className="text-xs font-medium uppercase tracking-wider text-[#d9d0c0]/60">
          {title}
        </p>
      </div>
      <div className="px-5 py-4">{children}</div>
    </div>
  );
}
