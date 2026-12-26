import LegalPageShell from "@/shared/layout/LegalPageShell";
import { LegalPlaceholder } from "@/shared/layout/LegalPageLayout";

export default function Privacy() {
  return (
    <LegalPageShell title="Privacy Policy">
      <div className="mt-8 flex flex-col gap-8 text-foreground">
        <section>
          <h2 className="font-display text-lg font-semibold text-foreground">1. Resume content as personal data</h2>
          <LegalPlaceholder>
            Name, contact details, work history, and other resume fields are personal data and how HexaCv stores them.
          </LegalPlaceholder>
        </section>
        <section>
          <h2 className="font-display text-lg font-semibold text-foreground">2. Guest data retention</h2>
          <LegalPlaceholder>
            How long guest-session data is kept and what happens on signup conversion.
          </LegalPlaceholder>
        </section>
        <section>
          <h2 className="font-display text-lg font-semibold text-foreground">3. Sharing with AI providers</h2>
          <LegalPlaceholder>
            OpenRouter / Anthropic / Gemini / other configured providers may receive resume content to generate output — disclose plainly.
          </LegalPlaceholder>
        </section>
        <section id="evaluation-opt-out">
          <h2 className="font-display text-lg font-semibold text-foreground">4. Evaluation-dataset opt-out</h2>
          <LegalPlaceholder>
            Users may opt out of contributing AI quality ratings (thumbs) to the evaluation dataset via Account Settings. When off, evaluations are not stored.
          </LegalPlaceholder>
        </section>
        <section id="cookies">
          <h2 className="font-display text-lg font-semibold text-foreground">5. Cookies and session</h2>
          <LegalPlaceholder>
            Sign-in is kept in your browser's storage by Firebase Authentication. Google Analytics sets cookies only if you accept them. See the Cookie Policy page.
          </LegalPlaceholder>
        </section>
        <section>
          <h2 className="font-display text-lg font-semibold text-foreground">6. Contact</h2>
          <LegalPlaceholder />
        </section>
      </div>
    </LegalPageShell>
  );
}
