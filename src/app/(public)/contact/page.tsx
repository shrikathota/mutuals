import { z } from "zod";

export const metadata = { title: "Contact" };

export default function Contact() {
  const support = z.email().safeParse(process.env.MUTUALS_SUPPORT_EMAIL);
  return <main id="content" className="mx-auto max-w-3xl space-y-5 px-5 py-14 leading-relaxed sm:px-8">
    <h1 className="text-5xl">Contact Mutuals</h1>
    {support.success ? <p>For account, privacy or community questions, email <a className="font-semibold underline" href={`mailto:${support.data}`}>{support.data}</a>.</p>
      : <p>For account, privacy or community questions during the demo, contact the person who shared your Mutuals invitation.</p>}
    <p>For public technical feedback, use the <a className="font-semibold underline" href="https://github.com/shrikathota/mutuals/issues">project issue tracker</a>. Keep personal information out of public issues.</p>
  </main>;
}
