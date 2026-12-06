# Willowbank Market

Run `npm start` and open `http://localhost:5173/`. The game includes its local art, music, sound effects, and font. Play in portrait or landscape. The camera and touch controls adapt when you rotate your phone.

- Move with WASD, the arrow keys, or the lower-left joystick.
- Walk up to something and tap it or the gold action button. On a keyboard, press E or Space to act and Q to switch between nearby targets.
- Tap Bag to see your items as picture squares. Tap Journal to see your next goal and find it on the path. J opens the journal, I opens the bag, and Escape pauses.
- The first wheat is ready 45 seconds after watering. Crops, fed animals, and recipes keep their completion times while the game is closed.
- Follow the journal through the five market chapters. After Market Day, the farm, fishing spots, scrapbook, and repeatable orders stay open.

Progress is saved in the current browser and site origin. Settings has a confirmed Restart option. In the source repository, the original portrait game's saves use their existing keys and Willowbank has its own save slot.

`npm run build` creates a versioned static site in `dist/`. Serve that directory over HTTP(S) for deployment. `npm test` runs the standalone gameplay, persistence, and loading checks.

## Playtest tools

Open \`index.html?debug=1\`, then use **Playtest tools** on the title screen or tap **Playtest** during the game. **F2** toggles the same menu on desktop.

- **Checkpoints** loads an opening, chapter, ready harvest, or Market Day scenario.
- **Travel** jumps directly to unlocked locations such as the oven or a fishing spot.
- **Tools** advances the playtest clock, fills a pinned delivery, adds coins and supplies, or grants individual items.

The playtest farm and its clock persist across reloads in a separate save. Open the game without \`?debug=1\` to return to your regular farm.

## GDD coverage

The five-chapter campaign and all seven activities are playable. The current build supports portrait play and uses the simplified bag and journal. Villagers use single dialogue cards. Remaining release checks include physical phone and low-end performance, Safari and Edge validation, and supervised Grades 1–3 playtesting.
