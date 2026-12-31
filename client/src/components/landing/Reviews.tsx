/** What people say. Add only words a real user wrote and agreed to show; with none, the section stays off the page. */
import { block } from "./styles";

const REVIEWS: { quote: string; name: string; about: string }[] = [];

export default function Reviews() {
  if (!REVIEWS.length) return null;
  return (
    <section aria-labelledby="reviews-title" className="bg-background">
      <div className={block}>
        <h2 id="reviews-title" className="loud-2">From people <b>using it.</b></h2>
        <ul className="m-0 mt-7 grid list-none gap-5 p-0 md:grid-cols-3">
          {REVIEWS.map(({ quote, name, about }) => (
            <li key={name} className="rounded-3xl border-[3px] border-coal bg-card p-6">
              <blockquote className="m-0 text-lg leading-snug">{quote}</blockquote>
              <p className="mt-4 font-bold">{name}</p>
              <p className="text-[15px] text-muted-foreground">{about}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
