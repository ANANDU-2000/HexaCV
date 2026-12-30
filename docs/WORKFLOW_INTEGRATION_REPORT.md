# Workflow integration report

30 December 2026, branch `fix/workflow-audit`, based on `main` at `a59282e`.

## How far each part is proven

| Part | Implemented | Tested locally | Tested with emulators | Real external service | Deployed and verified |
|---|---|---|---|---|---|
| Sign-in (email) | Yes | Yes | Yes | No | No |
| Sign-in (Google) | Yes | No | Yes | No | No |
| CV build, upload, save | Yes | Yes | Yes | No (Cloud Storage not exercised) | No |
| Jobs from Greenhouse, Lever and Kerala parks | Yes | Yes | Stored listings only | Public listings loaded locally | No |
| JSearch | Yes | Unit tests only | No | No | No |
| Matching, gaps, roadmap | Yes | Yes | Yes (stand-in AI) | No | No |
| Application drafts and tracker | Yes | Yes | Yes (stand-in AI) | No | No |
| Interview practice | Yes | Yes | Yes (stand-in AI) | No | No |
| AI through OpenRouter | Yes | Stand-in | Stand-in | **No** | No |
| Gmail connect and send | Yes | Stand-in | Stand-in | **No. No real email has been sent** | No |
| Razorpay checkout and webhook | Yes | Stand-in | Stand-in order, real signature checks | **No completed payment** | No |
| Admin | Yes | Yes | Yes | No | No |
| Export and deletion | Yes | Yes | Yes | No | No |

## How the modules connect

| From | To | Through |
|---|---|---|
| CV | Profile | `profile.skillsFromResume` |
| Profile | Jobs, gaps, Auto Apply | Target roles, skills, places |
| Job | Application | The job id; a second "prepare" returns the same application |
| CV | Application | A copy of the CV sections; accepted changes apply to the copy |
| Application | CV | "Save as resume" makes a new CV |
| Auto Apply | Tracker | A queued item creates or reuses an application; a send records delivery on it |
| Payment | Credits and sends | The verified callback or signed webhook, granted once in a transaction |
| Every module | Export and deletion | `server/account/data.ts` |

## Fixed in this pass

The six problems B1 to B6 and the Home gap I1 are described in [COMPLETE_WORKFLOW_AUDIT.md](COMPLETE_WORKFLOW_AUDIT.md). Each has a test that failed first, except:

- B5: the storage hook test failed first and the browser journey reproduced it.
- B6: found and re-checked by the browser journey only.

## Still open

Security observations S1 to S5 in the audit are unchanged and need your decision. The ones with a cost attached:

- **S1:** some AI tools need a credit balance but never spend a credit. Daily and spend limits bound them.
- **S2:** CV parsing uses paid AI for guests, limited per IP address.
- **S3:** a disabled account or changed password can still be used for up to an hour.

Also open: I2 and I3 (product decisions), and unused `ai.*` procedures that any user with a credit can still call.

## Production readiness

**Not ready to sell.** The code passes its checks, but none of the three paid-path services (AI model, Gmail, Razorpay) has been proven against the real thing, and nothing has been deployed.

Before launch:

1. **Check that `hexacv.online` renews.** The deployment checklist records expiry on 13 January 2027.
2. Set the production secrets and deploy following [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md).
3. Run one real AI draft, one real Test mode email to your own inbox, and one test-mode payment with its webhook and refund.
4. Get Google's verification for the Gmail scope before public use.
5. Turn on Firestore backups; none are set up.
6. Have the Privacy, Terms, Refund and Cookie pages reviewed.
7. After deploy, check the visitor IP setting used by rate limits.
