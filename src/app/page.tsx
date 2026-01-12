export default function HomePage() {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        Tailor your resume for the role
      </h1>
      <p className="max-w-2xl text-neutral-600">
        The Dual Input module (resume + JD) lives on the protected{" "}
        <code className="rounded bg-neutral-100 px-1.5 py-0.5">/app</code> route.
        Please sign in with Google, then open the app.
      </p>
      <div>
        <a
          href="/app"
          className="inline-flex w-full items-center justify-center rounded-md bg-primary px-5 py-2 text-sm font-medium text-white hover:shadow-md sm:w-auto"
        >
          Open App
        </a>
      </div>
      <div className="rounded-xl border border-neutral-200 bg-white p-5">
        <p className="text-sm text-neutral-700">
          Next step: add your AI API route under{" "}
          <code className="rounded bg-neutral-100 px-1.5 py-0.5">
            src/app/api
          </code>
          .
        </p>
      </div>
    </section>
  );
}
