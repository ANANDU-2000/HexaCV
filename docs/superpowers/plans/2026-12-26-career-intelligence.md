# Career intelligence (Phase 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Executed in the session that wrote it.

**Goal:** Recommendations, gap analysis, interview practice, a career assistant, resume versions, application insight and admin usage, on the existing app.

**Architecture:** Pure rules live in `shared/`; storage and AI calls in `server/career/`; one `career` family of tRPC routers. AI goes through `trackedInvokeLLM`, so usage, quotas, spend ceiling and timeouts apply unchanged.

**Spec:** the Phase 2 request and the four-stage design approved in chat on 26 December 2026.

## Global Constraints

- One credit buys 10 chat messages, one roadmap (30, 60 and 90 days), or one 5-question interview with feedback. A failed call costs nothing.
- Recommendations and gaps are calculated without AI. Jobs shown always come from the job index.
- Learning links come from `shared/learning.ts` only. URLs in AI text are removed.
- Reminders are in-app only. No email.
- One new dependency: `docx`.
- Every user-owned collection is added to `server/account/data.ts`. Admins see counts and cost, never content.
- No deploy, no push to main, no live payments.

## Review Focus

1. Two requests at once must not spend two credits or lose a chat message.
2. AI replies with a job, skill or link it was not given: dropped.
3. AI returns malformed JSON or times out: nothing saved, credit returned.
4. One user passes another's conversation, interview, roadmap or version id: "not found".
5. Empty profile and no resume: pages say what to add instead of showing nothing.

## Tasks

Each task: failing test, implement, test passes.

### 1. Shared rules
- `shared/recommend.ts`: `rankJobs(jobs: JobSummary[], profile: CareerProfile): Recommendation[]`, `educationCheck(description, education): EligibilityCheck | null`
- `shared/gaps.ts`: `jobGaps(job: JobDetail, have: string[]): Gap[]`, `roleGaps(jobs: JobSummary[], have: string[]): Gap[]`
- `shared/learning.ts`: `resourcesFor(skill): Resource[]`
- Profile gains `education` and `employmentTypes`.

### 2. Server: AI gate, recommendations, roadmaps
- `server/career/ai.ts`: `askJson(stage, system, user, schema, userId)`, `withCredit(userId, chargeId, work)`
- `server/career/recommend.ts`, `server/career/roadmap.ts`; router `career`.

### 3. Server: interviews
- `server/career/interview.ts`; router `interview`. Topics fixed in `shared/career.ts`; three attempts per question.

### 4. Server: assistant
- `server/career/assistant.ts`; router `assistant`. One message at a time per user.

### 5. Resume versions and applications
- `shared/resumeDiff.ts`, `shared/resumeAdvice.ts`, `shared/applicationStats.ts`
- `resume.restoreVersion`, `resume.duplicate`, `applications.saveAsResume`, `applications.stats`; fields `interviewAt`, `outcomeNote`.
- `client/src/lib/docxExport.ts`

### 6. Admin
- `featureUsage(from, to)` in `server/admin/reports.ts`: calls, failures, cost and people per feature, cost per day.

### 7. Pages
- `/recommended`, `/gaps`, `/interview`, `/assistant`, `/cv/versions`; updates to applications, profile, admin, navigation.

### 8. Verify and document
- `pnpm run check`, `test`, `test:integration`, `build`, `build:functions`; browser run; update existing docs.
