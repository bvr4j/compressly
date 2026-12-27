# Compressly

A browser-based file optimization starter built with React, TypeScript, Vite and fflate.

## What it currently does

- Accepts any file extension.
- Smart Optimize: converts JPG/PNG/WebP images to JPEG or WebP using the browser canvas API.
- Smart Optimize: packages non-image files into ZIP archives.
- ZIP Archive: packages every selected file into its own ZIP archive.
- Supports multiple file selection and batch download of generated outputs.
- Processes selected files locally in the browser; no file upload endpoint is used.

## Important product limitation

"All file types" means all file types can be packaged into ZIP archives. It does **not** mean every format has a dedicated lossless compressor. ZIP may not reduce already-compressed formats such as MP4, JPG, MP3, PDF, DOCX, APK or ZIP. The image optimizer is lossy and may change PNG transparency or image characteristics when converting to JPEG/WebP. The UI must not claim guaranteed size reduction.

Dedicated video, audio, PDF, Office-document and archive optimization require separate format-specific engines, often WASM codecs and substantial browser memory/CPU. Those should be added as separate, tested modules rather than pretending generic ZIP is compression.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Build

```bash
npm run build
npm run preview
```

## Before public launch

- Add file-size and memory limits, cancellation, progress reporting and robust cleanup.
- Add automated tests for image transparency, very large files, duplicate names and archive extraction.
- Add format-specific compression modules and clearly label unsupported formats.
- Add privacy policy, terms, contact page and abuse reporting.
- Review ad-network policies before adding ads. Keep ad scripts isolated from the file-processing UI.
- Configure a custom domain and analytics with privacy disclosures.
- Run dependency and security audits.

## Suggested next compression engines

1. Images: browser Canvas/WebCodecs; consider Squoosh codecs/WASM for AVIF and advanced PNG/JPEG.
2. PDF: a dedicated PDF optimizer; re-saving with a PDF library is not guaranteed to reduce size.
3. Video/audio: FFmpeg WebAssembly or a server-side transcoding worker. Browser processing is CPU- and memory-intensive.
4. Office documents: unpack/repack OOXML formats only with format-aware validation; ZIP alone rarely helps.
5. Generic files: ZIP packaging as a compatibility fallback.


## Ad placements included (review before production)

The starter now contains isolated, sandboxed iframe placements for the supplied:
- 468×60 banner script
- 160×300 banner script
- `bauval.org/21/...` container script
- Direct-link URL, shown only as a clearly labelled user-clicked sponsored link

The two generic scripts (`abscloud.org/1/...` and `bauval.org/14/...`) are deliberately **not enabled**. Their formats and behavior cannot be established from the script URLs alone. Confirm their exact format in the Adsterra dashboard before enabling them. If either is a popunder, forced redirect, or notification-style ad, do not put it on a file utility without evaluating user experience and publisher policy.

Ad scripts are third-party code. The iframe sandbox limits access to the parent page, but it does not make an ad provider trustworthy or guarantee that ads are safe. Review the publisher account, domains, ad format labels, and current network policies. Test in a clean browser profile before public launch.
