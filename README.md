# Gravitationally Challenged

Browser prototype of a tilt-controlled mobile game. Steer a drunk man out of his flat, down the broken stairs and through town to the supermarket, and home again with the groceries. Stand still in the rings to pick things up.

- Phone: open the link, tap Start, allow motion access, lay the phone flat and calibrate.
- Computer: arrow keys or WASD, Shift to walk, Space to fly, Esc for pause.
- Debug panel: three quick taps in the top left corner, or P. "Next room" skips ahead, and after the last one comes an empty test room.

```
npm install
npm run dev
npm test
npm run build
```

Sounds in `src/assets` are CC0 (public domain).

All tuning values and rules are in `src/config.ts`, and the rooms are in `src/levels`. Pushing to `main` deploys to GitHub Pages.
