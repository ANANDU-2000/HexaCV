# HexaCV browser extension (Chrome and Edge, Manifest V3)

Fills the empty fields of a job application with details you saved, when you press **Fill this form**. You check every answer and submit it yourself.

This is separate from Auto Apply, which sends emails from your Gmail. The extension never submits a website application.

## What it does and doesn't do
- Runs only after you press the button. Permissions are `activeTab`, `storage` and `scripting`.
- Never presses Submit, Apply or Next.
- Never changes a field that already has a value, and leaves fields the page hides alone.
- Never fills passwords, one-time codes, CAPTCHAs, cards, Aadhaar, PAN or passport numbers.
- Lists what it left for you: choices, file uploads, private fields and questions it doesn't know.
- Your details stay in this browser. It can't read your HexaCV account, so "CV you are using" is a reminder you type.

## Where it works
It matches fields by their labels, so it can work on any page with ordinary labelled text fields. It has been checked on a local test form only. No job site is listed as supported until it has been tried on that site's own form. Forms inside a frame from another site are not reached.

## Try it
1. Open `chrome://extensions` or `edge://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and pick this `extension/` folder.
3. For local testing, set **HexaCV address** to `http://127.0.0.1:3100` under **Edit details**.
