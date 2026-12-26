# Landing page redesign

26 December 2026, branch `feat/landing-redesign`, from `main` at `1360a74`. Built and tested locally. Not deployed.

The landing page describes the career tools that are in `main`. **Deploy the Cloud Function before or with this page** (see [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md)).

## 1. Original design audit

- Text-first page with three small demo cards; no picture of the product in the first view.
- Navigation had three links; no resources, features or in-page position.
- No motion, no dark theme, no social share image (a square icon was used).
- Most career tools (assistant, interview practice, gaps) were not mentioned.
- Every screen shipped in one 2,042 KB script.
- White text on the orange accent was 4.07:1, below 4.5:1.
- About 200 lines of unused animation CSS; `framer-motion` installed but unused.

## 2. Design system

| Token | Light | Dark |
|---|---|---|
| Primary (pine) | `#123832` | `#7FBFA8` |
| Accent (burnt orange) | `#B45621` | `#B45621` |
| Background / card | `#F5F8F7` / `#FFFFFF` | `#0D1513` / `#14201D` |
| Text / muted text | `#14201D` / `#51605B` | `#EEF4F2` / `#9FB2AC` |
| Border | `#D9E2DF` | `#2B3D38` |

- **Type:** Bricolage Grotesque for headings, Public Sans for text.
- **Shape:** 12 px controls, 24 px cards. **Shadows:** `--shadow-card`, `--shadow-float`.
- **Motion:** 150, 250 and 600 ms with one easing curve.
- Buttons, inputs, tabs and switches are the existing components.

The colour and type tokens are global, so **signed-in screens also get the new background, accent and heading font**.

## 3 and 4. Components

New, in `components/landing/`: HeroSection, HeroVisual, TrustSection, FeatureSection, FeatureCard, ProductShowcase, HowItWorks, CareerGrowthSection, PricingSection, FAQSection, FinalCTA, ScrollReveal, AnimatedBackground, demos. In `shared/layout/`: MobileNavigation, navLinks.

Updated: Landing, SiteHeader, SiteFooter, LandingFaq, App, `index.css`, `index.html`, marketing copy. Removed: PricingTeaser, ProductDemos (replaced). Kept: the upload, paste and LinkedIn starting points.

## 5. Visual assets

- The hero and previews are drawn in code from the product's own components, filled with labelled demonstration data. In the hero, choosing a skill on the job card highlights the resume lines that mention it.
- `client/public/og-image.jpg` (1200×630), a screenshot of the hero.
- **No stock photography.** The brief put product visuals first, and adding photos means downloading third-party files.

## 6. Animation

CSS only. Headline settle, staggered entrance, one floating note, slow background drift, scroll reveal, hover and press, menu and accordion transitions. `framer-motion` is not used. Content is never hidden without JavaScript, and reduced-motion turns movement off. The job card does not float, so its buttons stay still.

## 7. Accessibility

Skip link; current page or section marked in the navigation; menus close on Escape and return focus; tabs work with arrow keys; skill buttons announce the result; visible focus everywhere; one main heading per screen (the resume preview no longer adds a second); accent contrast fixed; a nameless account no longer appears as "Admin User".

Screen readers were **not** tried.

## 8. Responsive results

320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 px: no sideways scroll, no clipped headings, nothing off screen, one main heading. All landing controls are at least 40 px; the 18 px preview switch sits in a 44 px clickable row. Ten other public pages checked at 320 and 1280 px.

## 9. SEO

New title, description and share image; large Twitter card; FAQ structured data follows the new answers; canonical, sitemap and robots as before (39 pages prerendered).

## 10. Performance

Lighthouse 12 on the production build, served locally with gzip:

| | Performance | Accessibility | Best practices | SEO | First paint | Largest paint | Layout shift |
|---|---|---|---|---|---|---|---|
| Desktop | 98 | 100 | 100 | 100 | 0.7 s | 1.0 s | 0.001 |
| Mobile | 75 | 100 | 100 | 100 | 2.9 s | 4.4 s | 0 |

Main script: 2,042 KB before, about 1,090 KB after (288 KB compressed), by loading signed-in screens only when opened. The old page was not measured with Lighthouse.

## 11. Tests

| Check | Result |
|---|---|
| TypeScript | Pass |
| Unit tests | 382 pass |
| Integration tests (emulators) | 9 pass |
| App and functions builds | Pass |
| Browser: navigation, mobile menu, keyboard, tabs, FAQ, themes, reduced motion | Pass, no console errors |
| Browser: 30 internal links from the home page | All load |
| Browser: register, resume upload, jobs, career tools, Word export, applications (fake AI model) | Pass |

Not tested: a deployed site, a real payment, a real AI model, screen readers, Safari and Firefox.

## 12. Remaining issues

- **Mobile speed:** all public pages share the 1.1 MB script, including the sign-in library. Splitting it further is the next step for the mobile score.
- **Dark theme** covers the landing page only. Builder screens use fixed light colours.
- **No social links or testimonials:** none are verified in the repository.
- **Photos:** none, see section 5.
- "Get the Pro pass" opens the existing billing screen; checkout depends on Razorpay being configured there.
- There is no help centre, so the footer links to Contact and support.

## 13. Screenshots

[Desktop](landing-redesign/desktop.jpg) · [Mobile](landing-redesign/mobile.jpg) · [Dark](landing-redesign/dark.jpg)
