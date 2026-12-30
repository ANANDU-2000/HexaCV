# HexaCV Co-Pilot (Chrome & Edge MV3)

Human-in-the-loop application autofill extension for Greenhouse, Lever, Ashby, SmartRecruiters, Workday, Google Forms, and portal application forms.

## Safety guarantees
- **Zero portal bots** — runs only when you explicitly click **Fill form on this page**.
- **Never auto-submits** — you review every filled value and submit manually.
- **Minimal permissions** — `activeTab`, `storage`, and `scripting` only (no `<all_urls>` spying).
- **Sensitive fields blocked** — refuses password, OTP, CAPTCHA, card, Aadhaar, PAN, and SSN inputs.
- **Never overwrites** values you already typed.

## Load unpacked in Chrome or Edge
1. Open `chrome://extensions` (or `edge://extensions`).
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this `extension/` directory.

Set **HexaCV app URL** to `https://hexacv.online` (or `http://127.0.0.1:3100` for local testing).
