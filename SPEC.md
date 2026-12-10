# Snip 2.0 — build prompt

Build **Snip 2.0**, a browser video editor that sits between YouTube's simple editor and CapCut.
It must run as a single artifact page (plus its own asset files) on iPhone, Android/Samsung and desktop.
Goal: **pro features (CapCut, Premiere Pro, After Effects, YouTube Studio) with a simple, one-tap-first UI.**
Every advanced tool has a simple default ("Auto", presets, one big button) and an optional "More" area.

## 1. Main menu (home screen)
- Big "New project" button with an aspect picker (9:16 TikTok/Reels/Shorts, 1:1, 4:5, 16:9 YouTube).
- **Projects**: grid of saved projects with thumbnail, name, length, last edited. Open, rename, duplicate, delete.
  Projects autosave to the device (IndexedDB), media files included, so they survive closing the page.
- **Ways to add videos**: "Videos & photos" (multi-pick from camera roll/files), "Drop files here" on desktop,
  "Start from a template", "Photo slideshow" (pick photos → auto timed slideshow with music), "Blank + colour background".
- Shortcuts: Templates, Thumbnail maker, Music library, Settings.
- Back to the menu from the editor at any time (project autosaves).

## 2. Editor
- Preview canvas with drag-to-move / pinch-style corner handle to scale and rotate the selected layer.
- Timeline with tracks: **Main video**, **Overlays** (picture-in-picture video/photos, stickers),
  **Text**, **Effects**, **Music**. Tap to select, drag the ruler to scrub, zoom in/out, snap to playhead.
- Toolbar: Split, Delete, Duplicate, Undo/Redo, Freeze frame, Play.
- Keyboard: Space, S (split), Delete, Ctrl+Z / Ctrl+Shift+Z, arrows.

### Clip tools (main + overlay)
- Trim start/end, speed (0.25×–4×), volume, audio fade in/out, mute.
- **Transform**: position, scale, rotation, opacity, flip H/V, fit/fill, crop zoom. **All keyframeable.**
- **Keyframes (simple)**: a ◆ button next to every animatable slider. Tap ◆ at the playhead to set a key;
  moving a slider when keys exist updates/creates the key at the playhead. Easing: Linear, Smooth, Bounce.
  One-tap motion presets: Zoom in, Zoom out, Pan left/right, Pop in, Shake, Spin in.
- **Adjust** (Premiere "Lumetri" made simple): brightness, contrast, saturation, exposure, temperature, tint/hue, vignette, blur.
- **Filters**: 16+ looks.
- **Mask**: none, circle, rectangle, rounded, heart, star, split; feather; invert.
- **Blend modes** for overlays (normal, screen, multiply, overlay, lighten, darken, difference…).
- **Green screen (chroma key)**: pick key colour (green/blue/custom), strength, edge softness.
- **Remove background (AI, automatic)**: one button. It detects the main subject itself
  (people with a dedicated person model; pets, cars and other objects with a multi-class model that keeps
  the biggest object near the centre). New background: transparent (shows tracks below), colour, blur, or image.
- Background fill for the canvas: black, colour, or blurred copy of the clip.
- Transition into each clip: 25+ (fades, slides, pushes, zooms, wipes, circle, heart, blinds, pixelate, glitch, spin, flip…), adjustable length.

### Text
- 25+ fonts, size, colour, outline colour/width, shadow, glow, background box with colour/opacity/roundness,
  letter spacing, line height, alignment, bold/uppercase.
- Style presets (CapCut-like), animation **In**, **Out** and **Loop** (pop, fade, slide ×4, typewriter, bounce,
  zoom, wave, spin, wiggle, pulse, float, rainbow, shake). Keyframeable position/scale/rotation/opacity.
- **Captions from a script**: paste text → split into timed caption chunks across the video.

### Stickers
- Emoji stickers, shapes (arrow, circle, star, heart), "Subscribe" button, "Like" button. Behave like overlays.

### Effects (whole-frame, on their own track, with intensity)
Glitch, RGB split, Shake, Zoom pulse, Blur, Pixelate, Mirror, Kaleidoscope, Invert, Strobe, Zoom blur,
VHS, Film grain, Old film, Light leak, Vignette, Movie bars, Snow, Rain, Confetti, Hearts, Sparkles,
Rainbow shift, Black & white flash, Fisheye-ish zoom, Retro scanlines, Dreamy glow, Spotlight.

### Audio
- **Music library with 1,000+ free tracks** made by Snip (generated in the browser, free to use anywhere),
  searchable by name, genre, mood and tempo, with genre chips and a play preview.
- Import your own song. Music volume, fade in/out, start offset. Link to YouTube Audio Library for more.

### Templates
- 12+ one-tap templates that set filters, transitions, effects, text and music, with beat-timed cuts.

## 3. Thumbnail maker (small, YouTube-style)
- 1280×720 canvas. Background: current video frame, an uploaded image, or a gradient preset.
- Add a cut-out subject image (AI remove background) with a white or coloured outline.
- Big title text with outline (fonts from the editor), arrow/circle stickers, emoji.
- Export PNG.

## 4. Settings
- Default aspect, default export quality (720p / 1080p / 1440p), frame rate (24/30/60),
  autosave on/off, transition length default, remove-background quality (fast / accurate),
  show tips, clear all saved projects (with an in-page confirm).

## 5. Export
- MP4 when the browser supports it (Safari, Chrome), else WebM. Real-time render with progress and cancel.
- **Save to phone**: through the page's save permission. iPhone → share sheet → Save Video (camera roll).
  Android/Samsung → Downloads, visible in Gallery and Google Photos.

## Honest limits to tell the user
- Music cannot be pulled from Google; the library is generated by Snip, and songs can be imported.
- Voiceover recording and auto speech captions need the microphone/speech, which artifact pages block.
- Export runs at playback speed.
