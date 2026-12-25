# Watermark Shield

**Live site:** [https://peterkuo.github.io/watermark-shield/](https://peterkuo.github.io/watermark-shield/)
**Directory:** [TaiOne Web Apps](https://peterkuo.github.io/webApps/)

A calm, 100% offline ID photo, passport, and contract anti-theft watermark tool for phones, tablets, and desktops (`v001 · Beta`). All image decoding, tiled diagonal watermarking, and PNG/JPG/ZIP export run locally inside your browser using HTML5 Canvas — **your files never leave your device**.

## Features

- **100% offline & zero uploads:** Process sensitive IDs, passports, and contracts with no server and no external CDN dependencies. Exporting via Canvas automatically strips original EXIF/GPS metadata.
- **Instant interactive sample:** Opens with a synthetic demo ID card so you can try presets and sliders immediately before adding real photos.
- **Single & batch import:** Drag and drop, pick files, paste screenshots (`Ctrl+V` / `⌘V`), or take a photo directly on mobile (`capture="environment"`). Multi-photo batches bundle into a single **ZIP** file (`watermark-shield-batch.zip`) so mobile browsers do not block multi-file downloads.
- **Quick presets & full controls:** One-tap presets for lease agreements, credit card applications, and job onboarding, plus `+ Date`, custom multi-line text, size, density, angle, opacity, color swatches (plus custom color picker), and PNG/JPG output.
- **Privacy-first persistence:** Only non-sensitive style preferences (size, density, angle, opacity, color, format) and UI language are saved locally. Uploaded images and custom watermark text are never stored.
- **18 languages:** Supports English, Traditional Chinese, Simplified Chinese, Japanese, Korean, Spanish, Portuguese, French, German, Italian, Russian, Turkish, Arabic (RTL), Hindi, Bengali, Indonesian, Vietnamese, and Thai. Automatic mode uses the browser's primary language or English.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/watermark-shield/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, photos, watermark text, and user actions. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it (reloads only when no user-uploaded photos are in memory). Both modes can use their last complete copy offline. Clearing site data can remove cached versions.

With the page focused, press **Ctrl+S** / **⌘S** or open **? → Download offline HTML** to save a standalone single-file HTML copy. Open it directly in any browser with JavaScript enabled, even without internet. The saved file stays on that version; download again for newer releases.

- **iPhone / iPad:** In Safari, tap **Share → Add to Home Screen → Add**.
- **Android:** In Chrome, open the **⋮** menu and choose **Install** or **Add to Home screen**.

## Version history

Open Help (**?**) and expand **Version history** while online. The three most recent older releases appear first with **Open** (fixed version in a separate tab) and **Download** (standalone HTML). Each archived release keeps separate settings.

## Limitations

- Very large photos are exported with their longest edge capped at `4096px` to prevent mobile Canvas memory failures while preserving exact relative watermark proportions.
- HEIC support depends on the browser's native image decoder (iOS Safari supports it natively; desktop Chrome/Windows may require converting to JPG/PNG first).

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Fill and maintain all 18 localized display names in `tools/directory-names.json`. On an authorized release on clean `main`, run `node tools/publish.mjs` (archives any previous release, verifies `tools/verify.mjs`, pushes `main`, and syncs the public directory).

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
