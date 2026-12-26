---
name: knu-component-video
description: Turn a real UI component into a short, silent, looping intro video. A hand clicks, types and scrolls the running component while a virtual clock records it at an exact 60 fps, light and dark, with a script checker and a video checker.
version: 1.0.0
metadata:
  updatedAt: "2026-12-26"
---

# Component Video

Most component videos are screen recordings: dropped frames, a pointer that wanders, a jump where the loop starts again, a caption that explains what the picture should show. Film the component itself instead. It keeps its own state, timers and transitions. You write what the hand does, and the recorder plays it one frame at a time.

Never draw a copy of a component that exists. If it cannot show a state, give it a prop or leave that state out.

## Behaviours

| Moment | What the video does | Numbers |
| --- | --- | --- |
| Frame 0 | The component is all there, at rest, and says what it is without a title | entrances play 1 s before |
| The hand moves | On a slight arc, quick to leave and slow to arrive | 0.6 to 0.95 s |
| It clicks | After it has landed. The real mouse is pressed, so hover, press and focus are real | 0.1 to 0.2 s after, 0.11 s down |
| Something changes | The hand waits while the viewer reads | 0.5 to 0.8 s, about 0.3 s a word |
| The end | The hand goes home, the used component fades out and the first frame fades in | rest 1 s, fade 0.75 s |
| The whole film | One small job, with at most one setback | 8 to 15 s, square, no sound |

## Use the runtime

It needs `playwright` in the project (`npm i -D playwright && npx playwright install chromium`) and `ffmpeg` on the path. It works with any framework: it only opens a page.

1. Make a plain route that shows the component with ordinary demo state, and start the app.
2. Write the film next to it:

```js
// invite.film.mjs
export default {
  name: "invite",
  url: "http://localhost:3000/film/invite",
  target: "#demo", // the component; everything around it is hidden
  width: 460, // its width in CSS px
  scale: 2.1, // how large it is drawn: 460 x 2.1 fills most of 1080
  length: 9,
  watermark: "example.com",
  beats: [
    { at: 0.5, move: "input[name=email]", dx: 0.4, for: 0.8 },
    { at: 1.45, click: true },
    { at: 1.8, type: "ben@example.com" },
    { at: 3.1, move: "role=button[name='Invite']", for: 0.7 },
    { at: 3.95, click: true },
    { at: 6.5, rest: 1 },
  ],
};
```

3. Check the script, look at stills, then record both themes:

```sh
S=.claude/skills/knu-component-video
node $S/check-component-video.mjs invite.film.mjs
node $S/component-video.js invite.film.mjs --stills 0,2.4,4.4,8
node $S/component-video.js invite.film.mjs
node $S/component-video.js invite.film.mjs --theme dark
node $S/check-component-video.mjs videos/invite-light.mp4 videos/invite-dark.mp4
```

| Beat | Does |
| --- | --- |
| `move`, `for`, `dx`, `dy` | The hand goes to an element (any Playwright selector). `dx` and `dy` say where on it, 0 to 1 |
| `click`, `hold` | Presses where the hand is, for `hold` seconds if given |
| `type`, `for` | Types into the field that has focus |
| `key` | Presses one key, such as `Enter` or `Escape` |
| `scroll`, `by`, `for` | Turns a list by `by` px under the hand |
| `rest` | The hand goes back to where it started |

Also: `size` (1080), `top` and `rest` in video px, `warm` (seconds before frame 0), `darkClass` ("dark"), `block` (URL patterns to stop, such as your analytics), and `prepare(page, { theme })` for a sign-in or a cookie. The page, the dots and the watermark are in `component-video.css`.

## Rules

- Keep the camera still. No headline, caption, click ring or zoom. If the component needs a caption, choose a clearer thing for the hand to do.
- Write what one person does, one thing at a time. If someone would say "slow down", it is too fast.
- Use stand-in data that answers from a timer. A real request takes a different time in every take. `Math.random` is already seeded.
- Shorten a wait if you must, never skip it. The video must not promise a speed the component does not have.
- No real keys, people, customers or prices in the demo state.
- Center the tallest state, such as an open error, not the first one. Set `top` if the component grows.
- Do not scale the component with a transform. One that measures itself on screen then puts menus and indicators in the wrong place. The recorder draws a small page at a high density for this reason.
- Do not edit the app while it records. A hot reload spoils the take.
- A `<video>`, an iframe or a worker keeps its own time and cannot be filmed this way. A canvas is right only if it draws from `requestAnimationFrame` time.

## Accessibility

- The video has no sound and no words of its own, so give it a text alternative that says what happens: "Someone types an address and sends an invitation."
- On a page, use `muted loop playsinline` with the frame 0 picture as `poster`, and let people pause it.

## Reduced motion

The recorder films with motion on. Where the video is shown, do not autoplay it under `prefers-reduced-motion: reduce`: show the poster and a play button.

## Verify

`check-component-video.mjs` reads a script or a video. On a script it flags moves that are too fast, clicks before the hand lands, no time to read, and a hand that never goes home. On a video it finds flashes of one to three frames and a loop that jumps, and it writes a contact sheet. Add `--strict` to fail a build.

- Open every moment it names. A click that swaps a label is fine. A thing that vanishes for a frame is not.
- Read every word on the contact sheet at phone size. The hand must not cover what is being read.
- Look at frame 0 alone. It should show what the component is.
- Play it once at real speed. Stills do not show a rushed beat.
