# Willowbank Market

Willowbank is a landscape browser game. Wake in the cabin above Starter Cove, grow wheat and carrots, fish at the nearby starter pond or walk out to Cove Beach, and trade with Mira. Clearing paths opens Fern Hollow, Willow River, and Shell Beach.

- [Island game design document](Willowbank_Market_GDD_v2.docx)
- [Standalone game and controls](STANDALONE.md)
- [Artwork and audio](WILLOWBANK_ART.md)

Run `npm start` and open `http://localhost:5173/`. Add `?playtest` for scene jumps, crop ripening, energy, coins, path unlocks, and clock checks. The previous market campaign is available at `?campaign`, with its original save.

Run `npm run build` to produce the standalone site in `dist/`.

Cove Beach and Lily Pond are about 32 and 39 seconds from the cabin on the marked trails. The camera follows the farmer from a fixed top-down view.

## Verification

Run `npm test`. The island tests verify access to each area, planting and harvesting, fishing and selling, full bags, energy, midnight, and reload. The campaign tests still cover its existing progression and saves.

Physical phone performance, Safari and Edge release checks, and supervised Grades 1–3 playtesting remain to be verified.
