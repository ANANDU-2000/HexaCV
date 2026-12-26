import { Link } from "wouter";
import SupportEmail from "@/components/SupportEmail";
import LegalPageShell from "@/shared/layout/LegalPageShell";
import LegalSections, { type LegalSection } from "@/shared/layout/LegalSections";

/** Keep this in step with what the code does: see docs/ENVIRONMENT_SETUP.md for the services. */
const SECTIONS: LegalSection[] = [
  {
    title: "What we hold",
    body: (
      <ul>
        <li>Your account: name, email address and how you sign in.</li>
        <li>What you add: resume text, career profile, saved jobs, applications, notes and cover letters.</li>
        <li>Career tools: your assistant chats, interview practice answers and feedback, and learning plans. You can delete each one.</li>
        <li>Payments: the order, amount, date and Razorpay payment ID. We never see your card, UPI or bank details.</li>
        <li>Use of the service: credits spent, AI calls (which feature, which model, size and cost) and support requests.</li>
        <li>Without an account: a random ID kept in your browser, with the times it was used.</li>
      </ul>
    ),
  },
  {
    title: "Uploaded files",
    body: <p>When you upload a resume we read its text and do not keep the file.</p>,
  },
  {
    title: "What we use it for",
    body: (
      <p>
        To run the features you ask for, take payment, answer you, stop abuse and see which parts of the product people use. We do not
        sell personal data or show ads.
      </p>
    ),
  },
  {
    title: "Who else handles it",
    body: (
      <ul>
        <li>Google Firebase and Google Cloud: sign-in, our server and our database, which is in Mumbai, India.</li>
        <li>AI providers, reached through OpenRouter: receive the resume, profile, job text, chat messages or interview answers needed to answer a request. Their servers may be outside India.</li>
        <li>Razorpay: processes payments.</li>
        <li>Vercel: serves this website and passes requests to our server.</li>
        <li>Google Fonts: your browser loads fonts from Google, which receives your IP address.</li>
        <li>Google Analytics: only if you accept cookies.</li>
      </ul>
    ),
  },
  {
    id: "ratings",
    title: "Ratings of AI rewrites",
    body: (
      <p>
        If you rate an AI rewrite, we keep the rating to improve our prompts. You can turn this off under Account settings, and then
        nothing is stored.
      </p>
    ),
  },
  {
    id: "cookies",
    title: "Cookies and browser storage",
    body: (
      <p>
        Sign-in is kept in your browser's storage by Firebase Authentication. Google Analytics sets cookies only if you accept them,
        and we do not send it your resume, your search words or your email. See the{" "}
        <Link href="/cookies" className="text-primary underline">Cookie Policy</Link>.
      </p>
    ),
  },
  {
    title: "How long we keep it",
    body: (
      <p>
        Your account data stays until you delete it or your account. A deleted resume stays recoverable until the account is deleted.
        Payment records are kept after deletion for as long as tax and accounting law requires. AI cost records are kept with your ID
        removed, and admin actions stay in an internal log.
      </p>
    ),
  },
  {
    title: "Your choices and rights",
    body: (
      <>
        <p>
          Under Account settings you can download a copy of your data or delete your account at any time. You can also correct what you
          entered, turn analytics off, and ask us about your data or complain about how it is handled.
        </p>
        <p>
          Write to <SupportEmail />. If our answer does not resolve a complaint, you may take it to the Data Protection Board of India
          under the Digital Personal Data Protection Act, 2023.
        </p>
      </>
    ),
  },
  {
    title: "Security",
    body: (
      <p>
        Data travels over HTTPS. The database accepts no direct access from browsers: every request goes through our server, which
        checks who is asking. No system is perfectly secure; if a breach affects you, we will tell you.
      </p>
    ),
  },
  {
    title: "Age",
    body: <p>HexaCV is for people aged 18 and over.</p>,
  },
];

export default function Privacy() {
  return (
    <LegalPageShell title="Privacy Policy">
      <LegalSections
        updated="26 December 2026"
        intro={<p>HexaCV is run by HexaStack Solutions in India. This page says what we hold about you and what you can do about it.</p>}
        sections={SECTIONS}
      />
    </LegalPageShell>
  );
}
