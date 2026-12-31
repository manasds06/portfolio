# Manas Shrestha — portfolio

A black page with one grainy sphere. The cursor is the lamp that lights it.
Swipe fast across the sphere to slice it, as many times as you like. The
larger pieces carry the section names (Projects, Experience, About); click
one and it swells to fill the screen and becomes that page. Leave the pieces
alone and each one is pulled into the nearest bigger piece until the blob is whole.

## Run it

```bash
node node_modules/next/dist/bin/next dev
```

Then open http://localhost:3000.

## Edit the content

All text lives in `src/content/site.ts`. The resume served at `/resume.pdf`
is `public/resume.pdf`.

## Where things are

- `src/blob/sim.ts` — the physics: slicing by volume, drift, fusing
- `src/blob/renderer.ts` — the WebGL shader: blob, lighting, texture, dot field, lean toward the cursor
- `src/blob/dust.ts` — the grains a cut sheds
- `src/components/BlobHome.tsx` — cursor, sentence, pointer handling
- `src/components/Cards.tsx` — the stacked cards each section opens
- `src/components/Decode.tsx` — jumbled text and pixel blocks that resolve on open
- `src/components/genie.ts` — the genie animation when a card closes

## Ask the blob

The field under the sentence is a joke: the blob thinks hard and says
something useless. The answers are a list in `src/components/AskBlob.tsx`;
there is no AI behind it, and nothing typed is sent anywhere.

## Put it online

Import the repo in Vercel; no settings are needed. Once you have a domain, set
`NEXT_PUBLIC_SITE_URL` to it so share previews use it.

## Hidden things

- Slice the blob into 10 pieces within 6 seconds and they gather into
  "MDS", drawn as crisp rounded letters, for three seconds before merging back.
- On phones, tilting the phone moves the light.
- Sound is off until the speaker button in the footer turns it on.
