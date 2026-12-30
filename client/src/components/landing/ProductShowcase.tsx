import ProductView from "./ProductView";
import { block, h2, lead } from "./styles";

export default function ProductShowcase() {
  return (
    <section id="product" aria-labelledby="product-title" className="scroll-mt-16 border-y border-border bg-highlight-wash">
      <div className={block}>
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="product-title" className={h2}>Look around before you sign up</h2>
          <p className={`${lead} mx-auto`}>Open a job, view a CV, check the tracker. The menu works.</p>
        </div>
        <div className="mt-10"><ProductView /></div>
      </div>
    </section>
  );
}
