# HexaCV

A job search and application assistant for early-career tech job seekers in India: find listings, compare them with your profile, tailor a resume, write a cover letter and track applications. You apply on the employer's own page.

Run by HexaStack Solutions at <https://www.hexacv.online>.

## Stack

React 19, Vite, Tailwind 4 and tRPC on the front; Express and tRPC on Firebase Cloud Functions; Firebase Auth and Firestore; OpenRouter for AI; Razorpay for payments; Vercel serves the site.

## Run it locally

```powershell
pnpm install
```

Start the sign-in emulator in one terminal:

```powershell
npx firebase-tools emulators:start --only auth --project demo-hexacv
```

Start the app in another, with a temporary in-memory database:

```powershell
npm run dev:local
```

## Check a change

```powershell
npm run check
```

```powershell
npm test
```

Sign-in and database tests on the Firebase emulators (needs Java 21 or later):

```powershell
npm run test:integration
```

```powershell
npm run build
```

## Documents

- [Environment setup](docs/ENVIRONMENT_SETUP.md)
- [Deployment checklist](docs/DEPLOYMENT_CHECKLIST.md)
- [Test report](docs/TEST_REPORT.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
- [Everything else](docs/README.md)

Do not add new Markdown files at the repo root.
