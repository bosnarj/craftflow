import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { listReviews, respondReview } from "@/lib/craftflow/api";
import { errorText } from "@/lib/craftflow/errors";
import { useLocale } from "@/lib/craftflow/locale";
import { Button, Textarea } from "@/components/ui";

export const Route = createFileRoute("/app/reviews")({ component: ReviewsPage });

function ReviewsPage() {
  const { locale } = useLocale();
  const de = locale === "de";
  const [rows, setRows] = useState<Awaited<ReturnType<typeof listReviews>>>([]);
  useEffect(() => { listReviews().then(setRows).catch((error) => toast.error(errorText(error))); }, []);
  return (
    <div className="grid gap-4">
      <h1 className="font-serif text-4xl">{de ? "Recenzije" : "Reviews"}</h1>
      <p className="max-w-xl text-sm leading-6 text-ink-soft">
        {de ? "Samo kupac završenog posla može ostaviti provjerenu recenziju." : "Only a customer of a completed job can leave a verified review."}
      </p>
      {rows.map((review) => <ReviewCard key={review.id} review={review} onChange={setRows} />)}
      {rows.length === 0 ? <p className="text-sm text-ink-soft">{de ? "Još nema recenzija." : "No reviews yet."}</p> : null}
    </div>
  );
}

function ReviewCard({
  review,
  onChange,
}: {
  review: Awaited<ReturnType<typeof listReviews>>[number];
  onChange: (rows: Awaited<ReturnType<typeof listReviews>>) => void;
}) {
  const { locale } = useLocale();
  const de = locale === "de";
  const [response, setResponse] = useState(review.response ?? "");
  const [published, setPublished] = useState(review.published);
  return (
    <article className="rounded-2xl border border-line bg-surface p-4">
      <p className="font-semibold">{review.name} · {review.rating}/5 · {review.reference}</p>
      <p className="mt-1 text-sm leading-6">{review.body}</p>
      <Textarea className="mt-3" value={response} onChange={(event) => setResponse(event.target.value)} />
      <label className="mt-2 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={published} onChange={(event) => setPublished(event.target.checked)} />
        {de ? "Javno" : "Published"}
      </label>
      <Button className="mt-2" variant="secondary" onClick={() => respondReview({ data: { id: review.id, response, published } }).then(onChange).catch((error) => toast.error(errorText(error)))}>
        {de ? "Spremi odgovor" : "Save response"}
      </Button>
    </article>
  );
}
