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
        <li>What you add: resume text, career profile, saved jobs, applications, notes, cover letters and hiring posts you paste, including any recruiter address in them.</li>
        <li>Auto Apply: your rules, each email we queue or send for you (address, subject, text, time and Gmail message ID) and a log of what happened.</li>
        <li>Career tools: your assistant chats, interview practice answers and feedback, and learning plans. You can delete each one.</li>
        <li>Payments: the order, amount, date and Razorpay payment ID. We never see your card, UPI or bank details.</li>
        <li>Use of the service: credits spent, AI calls (which feature, which model, size and cost) and support requests.</li>
        <li>Without an account: a random ID kept in your browser, with the times it was used.</li>
      </ul>
    ),
  },
  {
    title: "Uploaded files",
    body: (
      <p>
        When you upload a resume while signed in, we read its text and keep the original file, privately, so it is never lost. We keep
        your five most recent uploads and remove them when you delete your account. Without an account the file is not kept.
      </p>
    ),
  },
  {
    id: "gmail",
    title: "Gmail and automatic sending",
    body: (
      <>
        <p>
          If you connect Gmail, we ask only for permission to send email and to see your address. We cannot read, search or delete your
          mail. We store the permission as an encrypted token, use it only to send the applications you authorised, and delete it when
          you disconnect or delete your account. You can also remove access in your Google Account.
        </p>
        <p>
          HexaCV's use of information received from Google APIs adheres to the Google API Services User Data Policy, including the
          Limited Use requirements. We do not use it for advertising, sell it or use it to train AI models.
        </p>
        <p>
          Each email carries your CV to the address shown to you. Once it is sent, the recipient holds it under their own practices and
          we cannot recall it.
        </p>
      </>
    ),
  },
  {
    id: "extension",
    title: "The browser extension",
    body: (
      <>
        <p>
          If you add the HexaCV extension to Chrome or Edge, it works only when you press Start or Fill this form. It reads the questions
          on that job's form and fills them from your saved details and CV. It never presses Submit, and never fills passwords, one-time
          codes, card or ID numbers.
        </p>
        <p>
          Your job list and CV stay in the browser's memory until it closes. Details you type in the extension stay in your browser.
          When you say a job is submitted, we save that to your account with the answers that can be used again. Answers to questions on
          private subjects such as health, gender or religion are left out. We don't keep a record of the other sites you visit.
        </p>
        <p>
          HexaCV's use of information received through the extension complies with the Chrome Web Store User Data Policy, including the
          Limited Use requirements. We don't sell it or use it for advertising.
        </p>
      </>
    ),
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
        <li>Google Firebase and Google Cloud: sign-in, our server, file storage and our database, which is in Mumbai, India.</li>
        <li>"Apply for me": our own browser on Google Cloud fills the employer's form. It receives your CV and answers only after you agree, and then they go to the employer. We keep a screenshot of the form as your proof.</li>
        <li>Gmail: sends the applications from your account, if you connect it.</li>
        <li>Employers and recruiters: receive the emails and CVs you authorise us to send.</li>
        <li>AI providers, reached through OpenRouter: receive the resume, profile, job text, chat messages, interview answers or spoken answers needed to answer a request. We don't keep the sound. Their servers may be outside India.</li>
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
    <LegalPageShell title="Privacy Policy" contents>
      <LegalSections
        updated="2 January 2027"
        intro={<p>HexaCV is run by HexaStack Solutions in India. This page says what we hold about you and what you can do about it.</p>}
        sections={SECTIONS}
      />
    </LegalPageShell>
  );
}
