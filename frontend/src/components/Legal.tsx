export default function Legal({ title, sections }: { title: string; sections: [string, string][] }) {
  return (
    <article className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-4xl font-bold text-ink">{title}</h1>
      <p className="mt-3 rounded-xl bg-accent/20 p-3 text-sm">
        Draft. This page is still waiting for legal review and may change.
      </p>
      {sections.map(([heading, text]) => (
        <section key={heading} className="mt-8">
          <h2 className="text-xl font-bold">{heading}</h2>
          <p className="mt-2 leading-relaxed text-slate-700">{text}</p>
        </section>
      ))}
    </article>
  );
}
