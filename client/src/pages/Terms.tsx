import { Link } from "wouter";
import SupportEmail from "@/components/SupportEmail";
import LegalPageShell from "@/shared/layout/LegalPageShell";
import LegalSections, { type LegalSection } from "@/shared/layout/LegalSections";

const link = "text-primary underline";

const SECTIONS: LegalSection[] = [
  {
    title: "The service",
    body: (
      <p>
        HexaCV helps you find job listings, compare them with your profile, tailor a resume, write a cover letter and track
        applications. You submit website applications yourself. We email an application for you only through Auto Apply, after you
        switch it on.
      </p>
    ),
  },
  {
    title: "Auto Apply",
    body: (
      <>
        <p>
          When you activate Auto Apply you authorise HexaCV to prepare applications from your CV and profile and email them from your
          Gmail, without asking about each one, within the limits and hours you set. You can cancel a waiting email, pause, stop or
          disconnect at any time. A sent email cannot be recalled.
        </p>
        <p>
          Emails are yours: check your CV and profile are true, use Test mode first if you want to check the emails, and keep to Gmail's rules. Do not use it to send
          bulk or repeated mail. We may limit or stop sending to prevent abuse.
        </p>
      </>
    ),
  },
  {
    title: "No job or interview promise",
    body: <p>We do not promise an interview, a job or any response from an employer. We are not a recruiter or an employment agency.</p>,
  },
  {
    title: "Job listings",
    body: (
      <p>
        Listings come from company job boards and job search providers. They can be out of date, wrong or closed. Check the details on
        the employer's page, and never pay anyone for a job offer.
      </p>
    ),
  },
  {
    title: "AI output",
    body: (
      <p>
        Drafts are produced with AI and can contain mistakes. Read everything before you send it. You are responsible for what you
        submit, and it must be true about you.
      </p>
    ),
  },
  {
    title: "Credits and the Pro pass",
    body: (
      <p>
        Free accounts get a monthly credit allowance. A Pro pass is a single payment for a fixed number of days and credits, shown on
        the <Link href="/pricing" className={link}>pricing page</Link>. It does not renew by itself, and unused credits end with the
        pass. Refunds follow the <Link href="/refund" className={link}>Refund Policy</Link>.
      </p>
    ),
  },
  {
    title: "Your account",
    body: (
      <p>
        You must be 18 or over, give accurate details and keep your sign-in safe. You can delete your account at any time under Account
        settings.
      </p>
    ),
  },
  {
    title: "What you must not do",
    body: (
      <ul>
        <li>Upload someone else's data without their permission, or anything unlawful.</li>
        <li>Invent qualifications or pretend to be someone else.</li>
        <li>Scrape the site, resell access, or get round limits or security.</li>
      </ul>
    ),
  },
  {
    title: "Suspension",
    body: (
      <p>
        We may suspend an account that breaks these terms. A suspended account can still download or delete its data. If you think we
        got it wrong, write to <SupportEmail />.
      </p>
    ),
  },
  {
    title: "Your content",
    body: <p>Your resume and other content stay yours. You allow us to process them only to run the service for you.</p>,
  },
  {
    title: "Liability",
    body: (
      <p>
        The service is provided as it is. As far as the law allows, HexaStack Solutions is not liable for indirect losses, and our
        total liability to you is limited to what you paid us in the twelve months before the claim. Nothing here removes rights you
        have under consumer law.
      </p>
    ),
  },
  {
    title: "Changes and law",
    body: (
      <p>
        If we change these terms in a way that matters, we will say so on this page. Indian law applies, and disputes go to the courts
        in India.
      </p>
    ),
  },
];

export default function Terms() {
  return (
    <LegalPageShell title="Terms of Service" contents>
      <LegalSections
        updated="26 December 2026"
        intro={<p>By using HexaCV, run by HexaStack Solutions, you agree to these terms.</p>}
        sections={SECTIONS}
      />
    </LegalPageShell>
  );
}
