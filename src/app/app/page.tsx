import DualInputForm from "./DualInputForm";

export default function AppPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Match &amp; Generate</h1>
      <p className="max-w-3xl text-neutral-600">
        Upload an editable resume (PDF/DOCX) or paste text, then paste the job
        description.
      </p>
      <DualInputForm />
    </section>
  );
}
