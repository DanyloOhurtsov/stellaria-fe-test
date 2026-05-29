# Stellaria — FE test

Two production deliverables for a pharma marketing FE test:

1. A **300×600 animated HTML5 banner** with a fixed, scrollable ISI panel.
2. A **600 px responsive HTML email** that renders across Gmail, Apple Mail, and Outlook.

Both deliverables are single self-contained HTML files with their own `assets/` folder. No build step.

---

## Run locally

```bash
python3 -m http.server 8080
```

Then open:

- Banner: **http://localhost:8080/banner/**
- Email:  **http://localhost:8080/email/**

To send the email to a real inbox for live client testing, see [Live client testing](#live-client-testing--send-testjs) below.

---

## Project structure

```
stellaria-fe-test/
├── banner/
│   ├── index.html               # 300×600 animated banner (HTML+CSS+JS inline)
│   └── assets/
│       └── stellaria-capsule.png
├── email/
│   ├── index.html               # 600px responsive email, table-based, inline CSS
│   └── assets/
│       └── stellaria-capsule.png
├── send-test.js                 # Node CLI — send email via Gmail SMTP for testing
├── package.json                 # nodemailer + dotenv (only for send-test.js)
├── .env.example                 # template for GMAIL_USER + GMAIL_APP_PASSWORD
├── .gitignore                   # excludes .env, node_modules/, OS noise
└── README.md
```

Each deliverable folder is independently shippable. The Node script exists only for live client testing — `banner/` and `email/` do not depend on it.

---

## Testing matrix

| Client | Method | Result |
|---|---|---|
| Chrome / Safari / Firefox (macOS) | Manual + headless screenshots | ✓ Banner and email render correctly |
| Apple Mail (macOS) | `node send-test.js` via Gmail SMTP | ✓ Renders correctly, images load |
| Gmail web | `node send-test.js` | ✓ Renders correctly, images load |
| Gmail mobile | Same Gmail thread | ✓ Renders correctly |
| New Outlook on Windows | `node send-test.js` | ✓ Hero, capsule, CTA, clinical profile all display as designed |
| Outlook 2016 desktop | Code review only | ⚠ No live device available — VML fallbacks and Word-engine workarounds implemented per Microsoft's email development guidelines |

**Note.** New Outlook on Windows uses Edge WebView2 rendering, which is distinct from Outlook 2016's Word engine. The first sends from `send-test.js` landed in the Outlook **Junk** folder because the personal Gmail SMTP account lacks production-grade SPF / DKIM / DMARC alignment; once moved to Inbox, rendering was correct. Production sends should route through an authenticated ESP (SendGrid, Postmark, etc.).

---

## Outlook 2016 compatibility — code-level implementation

Outlook 2016 / 2019 / 2021 desktop on Windows render HTML email through Microsoft Word's HTML engine, which has no CSS3 support, no flexbox, no grid, partial support for floats, and no support for many common CSS properties. The email is built defensively against this engine. Every workaround applied in `email/index.html`:

| Workaround | What it does |
|---|---|
| **XHTML 1.0 Transitional doctype** | Triggers a stricter, more predictable parsing path in Word's renderer. |
| **`xmlns:v="urn:schemas-microsoft-com:vml"` + `xmlns:o="urn:schemas-microsoft-com:office:office"` on `<html>`** | Required so Outlook reads VML markup. |
| **`<!--[if mso]><o:OfficeDocumentSettings>` block** | Sets `PixelsPerInch=96` and `AllowPNG`, fixing image scaling on Windows displays and enabling alpha-PNG support. |
| **`<!--[if mso]>` font override** | Forces `Helvetica, Arial, sans-serif` across `table/td/div/p/a/h1-h3/span` because Outlook ignores the inline `font-family` chain when it includes `"Helvetica Neue"`. |
| **VML `v:roundrect` for CTA** | Renders the pill-shaped button (`arcsize="50%"`) using VML in Outlook; a non-VML `<a>` is shown to all other clients via `<!--[if !mso]><!-- ... <![endif]-->`. |
| **`border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt;` inline on every table** | Removes Word's default 0.75 pt table padding that otherwise leaks ~1 px on each side. |
| **Explicit `width="600"` HTML attribute on the container table** | Word ignores `max-width` CSS — width has to be set as an HTML attribute. |
| **Width + height attributes on the capsule image** (`width="360" height="360"`) | Word reserves layout space using HTML attributes, not CSS. Prevents content jumps when the image loads. |
| **Padding via `<td>` cells, never via `padding` on `<div>` or `<p>`** | Word's padding implementation on non-table elements is unreliable. |
| **`bgcolor=""` attribute paired with inline `background-color`** | Word respects `bgcolor`; modern clients respect the CSS. Belt + braces. |
| **`mso-line-height-rule: exactly; line-height: …` on every text cell** | Without `mso-line-height-rule: exactly`, Outlook collapses tight line-heights into single-spaced text. |
| **`mso-padding-alt: 0;` on the CTA anchor** | Prevents Word from injecting extra padding around the inline-block button. |
| **No flexbox, no CSS grid, no `position`, no `float` for layout** | None of these work in Word. All layout is `<table>`-driven. |
| **Plain `<table><tr><td>` with `role="presentation"` for accessibility** | Hides layout tables from screen readers. |
| **`<meta name="x-apple-disable-message-reformatting" content="">`** | Stops iOS Mail from auto-resizing tables on small viewports. |
| **Hidden preheader with zero-width spacer characters** | Keeps the inbox snippet pinned to the intended preheader copy. |

---

## Banner specifics — `banner/index.html`

- **468 KB total** (HTML 17 KB + capsule PNG 448 KB) — well under the 1 MB cap.
- **Top 300×300 animates** F1 → F2 → F3 once, then holds. **Bottom 300×300 is a fixed ISI panel** with its own scrollable inner area.
- Animation runs **once** (no `infinite`, no `iteration-count > 1`).
- Only `transform` and `opacity` animated.
- `prefers-reduced-motion: reduce` jumps directly to the F3 final state with no animation; the count-up writes `412` immediately.
- Tested in **Chrome, Safari, Firefox, Edge** (Edge headless + manual).

### Animation timeline

| t (s) | Event |
|---|---|
| 0.1 | F1 headline rises in (translate + fade) |
| 0.5 | F1 sub rises in (staggered) |
| 2.5 | Slot-machine slide: F1 reel translates up, F2 reel translates in — single decelerating ease |
| 3.3 | F2 capsule scales + fades in (centered) |
| 3.3 / 3.6 | F2 copy and sub rise in (staggered) |
| 3.8 | CTA pill enters |
| 5.6 | Cross-transition: capsule glides up-right and scales down; F2 copy crossfades out; F3 stat fades in on the left |
| 6.2 | Count-up `0 → 412` (ease-out cubic, 1.5 s) |
| 6.5 | F3 headline + sub fade in |
| ~7.7 | Final state, held |

CTA is a single element pinned across F2 and F3.

---

## Email specifics — `email/index.html`

- **500 KB total** (HTML 52 KB + capsule PNG 448 KB).
- **600 px single-column, table-based, bulletproof markup.**
- **Inline CSS** on every element. Only `@media (prefers-color-scheme: dark)`, `@media (max-width: 620px)`, `[data-ogsc]/[data-ogsb]` Outlook.com dark hooks, and `:root { color-scheme }` remain in `<style>` — none of these can be inlined.
- **XHTML 1.0 Transitional doctype.**
- **VML fallback for the CTA** (`v:roundrect arcsize="50%"`).
- **Dark mode: nothing breaks.** Verified with Edge `--force-dark-mode` — the dark palette is preserved.
- Tested in **Apple Mail (macOS), Gmail (web + mobile), New Outlook on Windows.**

### Section order

1. Hidden preheader (with zero-width post-padding so clients don't pull body copy into the snippet)
2. Hero — wordmark, eyebrow, headline, body, capsule image, CTA
3. Clinical profile — section heading + three benefit blocks separated by 1-px hairlines
4. References — numbered, two-column hanging-indent table
5. ISI — section heading + bordered Boxed Warning + 6 labeled sections (Indication, Contraindications, Warnings and Precautions, Adverse Reactions, Drug Interactions, Use in Specific Populations)
6. Footer — small wordmark, address, unsubscribe + preferences links, legal

---

## Live client testing — `send-test.js`

Sends `email/index.html` to a real inbox via Gmail SMTP. The capsule PNG is attached inline as `cid:capsule`, so the rendered email is fully self-contained.

### One-time setup

1. **Install dependencies.**

   ```bash
   npm install
   ```

2. **Generate a Gmail App Password.**

   - Go to **https://myaccount.google.com/apppasswords**
   - If the page is blocked, first enable **2-Step Verification** at https://myaccount.google.com/security (App Passwords are only issued on accounts with 2SV on).
   - Name the password something like `stellaria-send-test`, click **Create**, copy the 16-character code Google displays.

3. **Create `.env`.**

   ```bash
   cp .env.example .env
   ```

   Then fill in:

   ```ini
   GMAIL_USER=you@gmail.com
   GMAIL_APP_PASSWORD=abcd efgh ijkl mnop
   ```

   `.env` is gitignored.

### Usage

```bash
node send-test.js recipient@example.com
# or:
npm run send-test -- recipient@example.com
```

On success:

```
→ Verifying SMTP credentials...
  authenticated as you@gmail.com
→ Sending to recipient@example.com...
✓ Sent. messageId=<...@gmail.com>
  accepted: recipient@example.com
```

Send to one address per client you need to verify (Gmail, iCloud / Apple Mail, Outlook 365, Outlook 2016 desktop) and visually check the hero, CTA shape, boxed-warning border, capsule image, and dark-mode behavior.

---

## Known issues & trade-offs

- **F2 banner capsule clears the CTA by ~7 px.** Visually fine, no overlap — but tight. If the capsule asset is later swapped this clearance changes; sanity-check before re-exporting.
- **Capsule asset is 729×729 square** with the pill centered in transparent padding. Re-cropping to the pill's bounding box would shave bytes (currently 448 KB) and tighten layout flexibility.
- **Image dead-space when blocked.** The `height="360"` attribute reserves 360 px in Outlook clients that respect HTML attributes. Removing it would collapse the gap when images are blocked but reintroduce layout jump when they load — current behavior is the bulletproof choice.
- **`data-ogsc` / `data-ogsb` are Microsoft's *unofficial* Outlook.com dark-mode attributes.** Stable in practice for years, but if Microsoft removes them the dark hooks would need to migrate.
- **Outlook 2016 desktop not live-tested.** Flagged as a QA gap. The Word-engine workarounds in the email file are implemented per Microsoft's email development guidelines, but a real Outlook 2016 send-test before production launch is recommended.

---

## Time spent

**~4 hours total** — banner ~1.5 h, email ~2 h, QA + testing + README ~0.5 h.

---

## AI / LLM usage

Used **Claude Code (Sonnet 4.5)** for the bulk of implementation across both deliverables. Workflow:

- Provided the brief, design comp specs, and copy deck as context.
- Claude scaffolded both files with placeholder structure first, then iterated to final.
- I reviewed every change visually in the browser and code-reviewed Outlook-specific markup manually.
- Headless screenshot QA was scripted by Claude; results were inspected by me.
- Final QA pass and README structure was a back-and-forth — Claude suggested checks, I confirmed which mattered.
