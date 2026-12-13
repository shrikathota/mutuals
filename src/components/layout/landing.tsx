import Link from "next/link";
import { ArrowDown, ArrowUpRight, CalendarPlus, Coffee, Compass, HeartHandshake, MapPin, MessageCircle, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableIllustration } from "./table-illustration";

const days = [
  ["Break the ice", "Your AI Table Host welcomes all six of you with an easy first question."],
  ["Find common ground", "Compare favourite places, weekend rituals or the interests that brought you together."],
  ["Tell a story", "Share a small moment from your life and hear what the others remember."],
  ["Make a group choice", "Vote in a poll or try the Host’s daily activity together."],
  ["Stay in touch", "Send up to five private requests. Each accepted or mutual request can open a separate chat when your preferences align."],
];

const questions = [
  ["Is Mutuals free?", "One weekly Table and the core social experience are free. The evaluator can try optional Extra Table Passes and mixer tickets through simulated checkout."],
  ["Can I join just to make friends?", "Yes. Choose Friendship only during profile setup and set the connection preferences that feel right for you."],
  ["Who can see my Day 5 choices?", "Only the person you ask sees your request. A decline stays private."],
  ["Does verified email mean verified identity?", "Email verification confirms access to an inbox. It does not establish a person’s identity."],
  ["What if a Table doesn’t fill?", "Tables open with six eligible members. If there’s no suitable seat, you can join the queue for the next weekly cycle."],
];

export function Landing() {
  const demo = process.env.MUTUALS_DEMO_MODE === "true";
  return <main id="content">
    <section className="mx-auto grid max-w-6xl gap-9 px-5 pb-14 pt-14 sm:px-8 sm:pb-20 sm:pt-20 lg:grid-cols-[1.12fr_0.88fr] lg:items-center">
      <div>
        <h1 className="max-w-[11ch] text-[clamp(3.15rem,7.5vw,6.3rem)] leading-[.96] tracking-[-.06em]">Your person is already here.</h1>
        <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted">Six people, five days, one Table. Meet friends or a date through shared interests, from Saturday badminton to a love of filter coffee.</p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Button asChild><Link href={demo ? "/demo" : "/register"}>{demo ? "Try the evaluator demo" : "Find your table"} <ArrowUpRight aria-hidden="true" /></Link></Button>
          <Button asChild variant="outline"><a href="#how-tables-work">See how it works <ArrowDown aria-hidden="true" /></a></Button>
        </div>
        <p className="mt-4 text-sm text-muted">One free Table each week · Ages 18 and up</p>
      </div>
      <div className="rounded-[2.5rem] border border-[#d7ceba] bg-[#efe6d4] p-3 sm:p-5 lg:rotate-1">
        <TableIllustration />
      </div>
    </section>

    <section className="border-y border-border bg-card">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-13 sm:px-8 lg:grid-cols-2 lg:items-center lg:gap-20">
        <h2 className="text-4xl tracking-tight sm:text-5xl">Endless swiping rarely feels like meeting someone.</h2>
        <p className="max-w-xl text-lg leading-relaxed text-muted">After college, the shared spaces that made it easy to meet people start to disappear. Mutuals brings that kind of setting back with a small group, a reason to talk, and a few days to get to know each other.</p>
      </div>
    </section>

    <section id="how-tables-work" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-14 sm:px-8 sm:py-20">
      <h2 className="text-4xl tracking-tight sm:text-5xl">How Tables of six work</h2>
      <div className="mt-7 grid gap-4 md:grid-cols-3">
        {[
          { Icon: Coffee, title: "Start with an overlap", copy: "A favourite bookshop, a shared language, or the same kind of Sunday gives you a first question worth asking." },
          { Icon: UsersRound, title: "Meet a small group", copy: "A weekly Table brings six people together for group chat, polls, and prompts over five days." },
          { Icon: HeartHandshake, title: "Keep in touch by choice", copy: "On Day 5, you can privately choose who you’d like to talk with one-on-one." },
        ].map(({ Icon, title, copy }) => <article key={title} className="rounded-3xl border border-border bg-card p-6">
          <Icon className="mb-4 size-6 text-primary" aria-hidden="true" />
          <h3 className="font-serif text-2xl text-primary">{title}</h3>
          <p className="mt-2 leading-relaxed text-muted">{copy}</p>
        </article>)}
      </div>
    </section>

    <section className="mx-auto max-w-6xl px-5 pb-14 sm:px-8 sm:pb-20">
      <div className="grid gap-5 rounded-3xl border border-[#d8cca9] bg-[#f1e8d3] p-6 sm:p-9 md:grid-cols-2 md:items-center md:gap-12">
        <div>
          <h2 className="text-3xl tracking-tight sm:text-4xl">Why shared overlaps matter</h2>
          <p className="mt-3 leading-relaxed text-muted">Knowing someone speaks your language or also spends Saturdays on a badminton court gives you an easy first conversation. Where it goes from there is up to you.</p>
        </div>
        <ul className="flex flex-wrap gap-2 text-sm font-semibold text-primary" aria-label="Examples of shared overlaps">
          {["A college town", "A language", "Saturday badminton", "Filter coffee", "A shared line of work"].map((example) =>
            <li key={example} className="rounded-full border border-[#d8c9a8] bg-card px-4 py-2">{example}</li>)}
        </ul>
      </div>
    </section>

    <section className="bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-6xl gap-7 px-5 py-14 sm:px-8 sm:py-18 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <h2 className="text-4xl tracking-tight text-primary-foreground sm:text-5xl">Five days at the Table</h2>
          <p className="mt-4 max-w-sm leading-relaxed text-primary-foreground/80">A little structure makes it easier for the group to find its own conversation.</p>
        </div>
        <ol className="divide-y divide-primary-foreground/20 border-t border-primary-foreground/20">
          {days.map(([title, text], index) => <li key={title} className="grid grid-cols-[4rem_1fr] gap-2 py-4">
            <span className="pt-0.5 text-sm font-semibold text-honey">Day {index + 1}</span>
            <div><h3 className="font-semibold">{title}</h3><p className="mt-1 text-sm leading-relaxed text-primary-foreground/80">{text}</p></div>
          </li>)}
        </ol>
      </div>
    </section>

    <section className="mx-auto grid max-w-6xl gap-5 px-5 py-14 sm:px-8 sm:py-20 md:grid-cols-2">
      <article className="rounded-3xl border border-[#dbc6a5] bg-[#efe4cf] p-7 sm:p-9">
        <MessageCircle className="mb-5 size-6 text-primary" aria-hidden="true" />
        <h2 className="text-3xl">Meet Tasha, your AI assistant</h2>
        <p className="mt-3 leading-relaxed text-muted">Stuck on the first line? Ask Tasha in a private chat for a playful opener, a second take on a reply or a low-key idea for a first meetup. You decide what to send.</p>
        <Link href="/dashboard/tasha" className="mt-5 inline-block font-semibold text-primary underline underline-offset-4">Chat with Tasha</Link>
      </article>
      <article className="rounded-3xl border border-border bg-card p-7 sm:p-9">
        <CalendarPlus className="mb-5 size-6 text-primary" aria-hidden="true" />
        <h2 className="text-3xl">Host an event</h2>
        <p className="mt-3 leading-relaxed text-muted">Start a Sunday run club or bring people together for pottery. Verified individuals and organisations can publish events, choose a ticket price and set the group size.</p>
        <Link href="/host" className="mt-5 inline-block font-semibold text-primary underline underline-offset-4">Explore hosting</Link>
      </article>
      <article className="rounded-3xl border border-border bg-card p-7 sm:p-9">
        <Compass className="mb-5 size-6 text-primary" aria-hidden="true" />
        <h2 className="text-3xl">Safety and mutual consent</h2>
        <p className="mt-3 leading-relaxed text-muted">Mutuals is for adults. On Day 5 you can send up to five connection requests. Private chat opens only when a request is accepted, and a declined request is never revealed. Members can manage blocks and privacy preferences from their settings.</p>
        <Link href="/privacy" className="mt-5 inline-block font-semibold text-primary underline underline-offset-4">Read our privacy policy</Link>
      </article>
      <article className="rounded-3xl border border-[#dbc6a5] bg-[#efe4cf] p-7 sm:p-9">
        <MapPin className="mb-5 size-6 text-primary" aria-hidden="true" />
        <h2 className="text-3xl">Join an experience</h2>
        <p className="mt-3 leading-relaxed text-muted">Book a seat at a board game night or join a coffee walk. Once you connect, open meeting suggestions in your private chat to find restaurants and events in your city.</p>
        <Link href="/dashboard/experiences" className="mt-5 inline-block font-semibold text-primary underline underline-offset-4">Explore experiences</Link>
      </article>
    </section>

    <section className="mx-auto max-w-3xl px-5 pb-16 sm:px-8 sm:pb-22" aria-labelledby="faq">
      <h2 id="faq" className="mb-6 text-4xl tracking-tight">Frequently asked questions</h2>
      <div className="divide-y divide-border border-y border-border">
        {questions.map(([question, answer]) => <details key={question} className="group py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-primary [&::-webkit-details-marker]:hidden">
            {question}<span className="text-xl font-normal group-open:rotate-45 motion-safe:transition-transform" aria-hidden="true">+</span>
          </summary>
          <p className="mt-3 pr-6 leading-relaxed text-muted">{answer}</p>
        </details>)}
      </div>
    </section>
  </main>;
}
