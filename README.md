# GORE-DON

Three crates came aboard. We signed for two.

A handmade VR horror game that runs in a browser, in a headset or on a flat screen. There is a cargo hold to get out of, a mall to be the monster in, a sandbox, a bedroom to be enormous in, and a dinner nobody should have come to. The blood is blue.

## Running it

```bash
bun install
bun run dev         # the game, on port 3000
bun test            # everything that can be checked without playing it
bun run lint:types  # types
```

## Where things are

- `src/routes/index.tsx`: the page, the ship, and most of what holds it together
- `src/components`: things that are drawn
- `src/lib`: how they behave, with no drawing in it
- `public`: models, textures, sounds and fonts
- `scripts`: how the models and textures were made
- `tests`: one file for each part of the game

## Other people's work

The models that are not ours are credited at the bottom of the watch menu, and the font licences are next to the fonts. Both have to stay.
