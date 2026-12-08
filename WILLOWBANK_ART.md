# Willowbank Market artwork

The built-in ImageGen tool produced the original cover, terrain paintings, and transparent sprites from the coastal storybook direction in the GDD. Runtime images are in `assets/willow/`. Cutouts are cropped to their alpha coverage, with placement and foot anchors defined independently in `src/willow/maps.js` and `src/willow/render.js`.

| Prompt | Runtime export |
| --- | --- |
| Rivers, terraces, farm and village market in coastal gouache, warm upper-left daylight and quiet cream space for the title | `cover.webp` |
| Top-down swatches for olive farm grass, ochre village paving, sage riverbank and grove, petal-strewn orchard, and turquoise river brushwork | `ground-*.webp` |
| Twelve isolated buildings, stalls, trees, fountain, bridge and picnic table with dark hand-inked contours and cool shadows | Building and landmark PNGs |
| Isolated crops, basket goods, fish, materials, and decor, painted for small-scale readability | Item PNGs |
| Four-direction child avatar, four villagers, chicken, cow, brick oven and dairy bench, plus short-haired and bun avatars based on the base sprite | Character and station PNGs |
| Three growing stages for each of six crops and a separate sheet of soil, tools, stations, and landmark pieces | Crop phase and detail PNGs |
| Isolated willow, alder, rowan, blossom tree, grasses, fern, cobbles, bramble, wildflowers and petals | Foliage and meadow PNGs |
| Layered rock, bank grasses, and cream foam from the GDD river reference | Eight riverbank PNGs |
| Empty produce stall, shuttered bakery, flower stall, rail fence, and feeding and happy animal poses | Market and animal state PNGs |
| Scalloped sea-glass garden sign with a cream daisy and coral leaf ornament | `gardenSign.png` |

The original 64-second nature theme uses synthesized plucked tones and light outdoor ambience. The farm theme and short effects reuse the local audio credited in `assets/audio/CREDITS.md`.

Tree placements, ground cover, and wind variation use stable positions across visits. Reduced motion keeps plants and airborne details still.

## Spring palette and walk sheets

Built-in ImageGen produced the spring repaint and full-body walking frames. The game uses these exports in `assets/willow/`.

| Prompt | Runtime export |
| --- | --- |
| Preserve the farmer's ochre overalls, boots, proportions, and storybook brushwork. Paint four contact and passing poses from the front, back, right, and left, with opposing arm and leg movement. Render the same cycle with short hair and a high bun. | `willow-walk0.png`, `willow-walk1.png`, `willow-walk2.png` |
| Paint luminous spring grass, peach-colored village stone, mint riverbank, jade forest, pink-petal orchard, and turquoise water as top-down texture swatches. | `dream-ground-*.webp` |
| Paint isolated clover, poppies, lupines, buttercups, pink meadow flowers, grasses, ferns, petals, and mossy creek stones with sunlight and clean alpha edges. | Meadow and shoreline PNGs |
| Paint a spring oak, willow, blossoming cherry, copper peach tree, hydrangea, flowerbox, mossy boulder, and pale cottage fence. | Landmark PNGs |

The walk atlases have 96 × 112 cells, with rows for south, north, east, and west. Advance through the four columns with distance traveled. The breeze bends foliage toward the tips while leaving roots in place. Airborne petals, pollen, and butterfly motion follow the reduced-motion setting.

## Sproutville and Earth Care Rangers art pass

The built-in ImageGen work used the original Sproutville field and building assets for readable shapes and color blocks, and the Earth Care Rangers harbor and shoreline illustrations for ink edges, painted materials, and coastal light. The tile authoring maps supplied the terrain layout. Measurements and edits are independent of collision and save data.

| Prompt set | Runtime export |
| --- | --- |
| Paint the five top-down terrain maps to match the supplied tile layouts. Use open grass, golden dirt, warm village stone, fern-green shade, orchard petals, and a harbor-blue river with foam and layered rocks. Keep building footprints and walking areas clear. | `storybook-farm.webp`, `storybook-village.webp`, `storybook-river.webp`, `storybook-grove.webp`, `storybook-orchard.webp` |
| Paint isolated farm and market buildings with friendly silhouettes, hand ink, warm upper-left daylight, and cool shadows. Include each open and closed stall state. | `storybook-house.png` and the other `storybook-*.png` building cutouts |
| Paint a horizontal cedar footbridge, a blue wave sign, a leaf arch, and a blossom post. Keep each landmark recognizable at walking scale. | `storybook-bridge.png`, `storybook-riverSign.png`, `storybook-groveArch.png`, `storybook-blossomSign.png` |

## Original Sproutville art direction

Willowbank reuses original Sproutville atlas cutouts for the farmhouse, barn, bridge, shop, crops, tools, trees, and wildlife. The book icon comes from the existing Clock & Calendar artwork. Built-in ImageGen supplied matching assets for the scenes, people, and items that needed new art.

| Prompt set | Runtime export |
| --- | --- |
| Match the original Sproutville's heavy dark contours, saturated colors, and clear cartoon shapes for the gameplay buildings, crops, fish, supplies, and plants. | `assets/willow/sprout-*.png` |
| Draw four contact and passing poses in each direction for the straw hat, short hair, and bun options. Preserve the source farmer's blue overalls and green shirt. | `sprout-willow-walk0.png`, `sprout-willow-walk1.png`, `sprout-willow-walk2.png` |
| Paint a bright farm cover and simple lawn, dirt, paving, and water materials. Use the game maps to place paths and riverbanks. | `sprout-cover.webp` and the five `sprout-<area>.webp` backgrounds |

## Island opening art

The built-in image generation tool created the island cabin and the new farmer sheets. The cabin PNG is the playable wake-up scene. Existing Sproutville PNGs supply the outdoor buildings, foliage, crops, and items. World geometry determines the shoreline, trails, collision, and where ripples appear.

| Asset | Generation prompt summary |
| --- | --- |
| `island-cabin.png` | Illustrate the inside of the reference farm cottage in a wide game cutaway. Show the mint bed, teal door and sunlight through a window overlooking the turquoise sea. Match the cottage's bold brown outlines and warm orange wood. |
| `island-walk-diagonal.png` | Keep the reference farmer's straw hat, green shirt and cobalt overalls. Draw four walking phases each for front and back three-quarter views facing right, aligned on a transparent sheet. Mirror both rows in game for the left-facing views. |
| `island-farm-action.png` | Draw three planted-foot phases for gardening against transparency in profile, front three-quarter and back three-quarter views. Leave hands free for the in-game tools. |

The expanded map uses three PNG materials in the cached terrain sections. The built-in image generation prompt requested a flat overhead atlas of apple-green grass, warm packed earth and pale beach sand for a bright painterly farming game, with small low-contrast detail and even lighting. The atlas was cropped and blended into repeating grass, trail and sand textures.

| New sprite sheet | Generation prompt summary |
| --- | --- |
| `island-tool-actions.png` | Match the reference farmer in profile, forward three-quarter and back three-quarter views. Draw separate planted poses holding the watering can, preparing a fishing cast, reeling and cutting with shears. Keep the PNG background transparent and the feet aligned. |

The sheet was generated with the built-in image tool, then cropped and registered to the farmer's feet. The game mirrors each row to cover six headings. The seed basket uses the existing Sproutville crate and seed packet PNGs.

## Cove scenery and animation pass

The following transparent PNGs were generated with the built-in image tool and packed for the game.

| Asset | Generation prompt summary |
| --- | --- |
| `island-jetty.png`, `island-reeds.png`, `island-lilies.png`, `island-driftwood.png`, `island-signpost.png`, `island-market-display.png` | Original three-quarter-view scenery for a coastal farm, with cedar boards, mossy reeds, peach lilies, shells, a blank wooden sign and a low produce table. Separate each sprite on alpha. |
| `island-sandfish.png`, `island-minnow.png`, `island-goldfish.png`, `island-tidefish.png`, `island-shore-crab.png`, `island-sea-bean.png`, `island-sea-bean-seed.png`, `island-seed-basket.png` | Hand-inked inventory shapes that stay readable at small sizes. Give each fish a distinct body shape and color. Include sea beans, their illustrated seed packet and a wheat-and-carrot basket. |
| `island-hand-actions.png` | Four poses for sowing, holding a carrot, eating a berry and raising a coin. Use side, front three-quarter and back three-quarter views of the established farmer. |
| `island-wheat-harvest.png` | Four frames of reaching, pulling, standing and lifting golden wheat. Match the existing farmer in three right-facing views for in-game mirroring. |
| `island-cabin-wake.png` | Four morning frames of the farmer stretching and waking before stepping outside. Match the farmer's proportions, straw hat, overalls and feet alignment. |

`island-first-light.mp3` is an original synthesized plucked score for the island. `island-shore.mp3` is a separate soft surf and water loop. The shoreline crossfades between them while inland areas add the existing nature layer.

Island motion uses the existing PNG foliage. Gusts travel in world space, and the lower part of each tree stays fixed. Tall grass bends away from the farmer as they pass. The water has separate pond, river and shore motion, clipped to the map's water surfaces. Reduced Motion holds foliage, lilies, foam and glints still while retaining the fishing bite cue.

## Unified farmer playback

The `island-farmer-*.png` sheets use 160 × 160 cells and share a ground anchor at (76, 150). The rows are profile, front three-quarter and back three-quarter. Left directions mirror the corresponding row. Eight walk frames advance using actual ground distance. Brief action poses keep the same anchor, and enough movement interrupts the pose so input stays responsive.

The built-in image tool used the existing farmer as a visual reference. The prompts requested an eight-phase walk with alternating contacts, a standing-to-crouch sequence for planting, a watering-can lift and pour, a fishing wind-up and cast followed by a hold and reel, closed-to-open-to-closed shears, and separate eating and coin gestures. The existing wheat harvest was repacked to the same grid. The fishing line leaves the rod after wind-up. Water droplets appear only during the pour.

## Wind meadows and jungle

The built-in image tool produced the six transparent PNGs used for the wind meadows and jungle. The prompt called for separate sprites in the game's high three-quarter view, with long sweeping grass, pale seedheads, small blossoms, split-leaf undergrowth, a vine-covered tropical tree and a palm. The six cutouts are `island-grass-sweep.png`, `island-grass-seedheads.png`, `island-grass-flowers.png`, `island-jungle-leaves.png`, `island-jungle-vines.png` and `island-jungle-palm.png`.

Meadows are placed a little back from paths. The taller grass bends in several bands from its roots to its tips. Jungle plants cluster in pockets around Starter Cove and fill in around Fern Hollow. Overlapping foliage fades near the player. Warm shafts of light, drifting pollen and dusk fireflies keep the clearings luminous.

The farmer has separate north and south idle and walk sheets. The built-in image tool used the established farmer as a reference and generated straight-on and straight-back views in the game's palette. The walk prompt requested eight phases with alternate boot contacts. The atlas mirrors its second half to preserve alternating steps and uses the same 160 × 160 cells and foot anchor as the diagonal and profile sheets.

## Blue-water island palette

Reference colors come from the [Orion Blue review](https://youtu.be/X3MzvQUm61Y) and [official screenshots](https://store.steampowered.com/app/4264000/Orion_Blue/). Willowbank uses blue offshore water, aqua shallows, jade jungle shadows, lavender flowers and evening light, and peach for the paths and cabin roof. Original ImageGen cutouts use smooth outlines and a few flat shades so they read clearly on a phone. Crop the sheets to alpha and export individual PNGs.

| Prompt set | Runtime export |
| --- | --- |
| Rounded peach-roof cabin, teal produce stall and striped skiff, viewed from the island's elevated camera | `island-cove-house.png`, `island-cove-shop.png`, `island-cove-boat.png` |
| Lilac and peach flower box, woven tide basket and gold chime with a lilac ribbon | `island-cove-flowerbox.png`, `island-tide-basket.png`, `island-cove-chime.png` |
| Bright green shade tree, jade vine canopy, lilac blossom tree, tropical leaves, flowering grass and short fern | `island-cel-*.png` |
| Shallow, deep and tidal catches with distinct silhouettes, warm fins, aqua, and periwinkle markings | `island-catch-*.png` |

## Cutaway cabin and cel-cartoon island

The original cutaway cabin looks down across the floor and opens toward the camera. Its bottom stairs anchor the exit animation. The new willow, palm, wildflowers, shoreline reeds and rocks, dock, fences, shopkeeper, crops, and tool cutouts use the same flat color and rounded outlines as the island trees.

| Prompt set | Runtime export |
| --- | --- |
| Steep overhead cutaway of a coastal bedroom with coral bedding, a lilac wave rug, and steps on the open front edge | `island-room-cutaway.png` |
| Saturated flat-color wetland plants, wooden landmarks, shopkeeper, supplies, crops and toolbar icons | `island-cel-*.png` |

## Teal tractor

ImageGen produced the original open-seat tractor and five seated farmer poses. The east, southeast, south, northeast and north views each have their own PNGs. Mirroring supplies the west-facing directions. The fenders, dashboard and steering wheel overlap the driver at the correct depth. The wheels turn based on how far the tractor moves.

## Moonwater expedition

Original cel PNGs add the crescent-tailed Moonfin, mint Lantern ray, bait basket, driftwood workbench, dock guide Nori, and coral star pennant. The underwater panel uses the existing reeds and lilac rocks with animated lure, fish, and bubbles.

## Wind and tide-pool pass

ImageGen supplied six flat flagstone PNGs for the trails, white-flowered wind and ground grasses, dune grass, seashells, an axe, a stump, split logs, a blown leaf, a fish sign, and three UI plates with a square shop tile. The flagstones keep the same ground perspective as the routes turn, with spacing that follows their footprint and room around junctions. The rain and wind layer uses an original synthesized loop, drifting leaves, moving foliage, streaks, and surface rings.

## Reclaimed fields

New plots start with a tree and wind-bent tall grass. A chop animation takes the tree down, then the final grass cut reveals the finished bed. ImageGen supplied matching dry and wet tilled-soil PNGs with furrows and low stone edging. Flowers sit along each finished bed's edge.

Equip the hoe from the bag to reveal the farm grid in unlocked growing areas. Cut tall grass, chop trees, and move stones or stumps before tilling. Each square then uses the regular sow, water, and harvest actions. Empty custom beds can be flattened with the gold action while the hoe is equipped.

`island-farmer-garden-tools.png` packs four 160 × 160 keyframes for each hoe, axe, and watering-can action. The first three rows face front-right and the last three face back-right. Mirroring supplies the left-facing poses. Each frame has a shared foot anchor, and the watering frames have individual spout anchors. Crop and ground changes commit at tool contact.

## Island title and loading screens

The built-in ImageGen tool produced the cove illustration, wooden title sign, and Play button. The screens share the illustration and sign. The cove has a smaller WebP delivery copy with a full PNG fallback. The sign and button use transparent PNGs.

### Final generation prompts

**Cove illustration** (`island-launch-cove.png` and `island-launch-cove.webp`)

> Use case: identity preserve and precise object edit. Input 1 is the edit target; input 2 is the exact game character reference, front view is top half. In the wide island game title illustration, replace only the character by the cabin with our short cartoon adult farmer: male original farmer, plump brown mustache and sideburns, very short brown hair, giant straw hat, green tee, ultramarine blue bib overalls with golden buttons, brown boots, exact proportions and face from reference. Make him smiling, greeting with one hand on the hat brim, painted with the same illustration medium as the environment so the art feels unified. Keep him about the same height in the composition or 10% shorter and the same spot. Retain all environment art and framing, the clean open center, no typography, no labels. 16:9 landscape.

**Title sign** (`island-launch-sign.png`)

> Use case: logo-brand. Single transparent PNG logo for a cozy illustrated farming game, exactly “Willowbank” on the first line and “Market” on the second line, centered text, title case, correctly spelled, strongly legible even small. Thick creamy pale gold hand-carved letters with dark warm shadows, playful rounded typography. A compact shaped artisanal teal-green blue hand-painted wooden shop sign with a double trim in honey-colored wood and only a small sprouting leaf at top. Original silhouette with a wide upper line and a narrower softly curved lower line, restrained leaf accents on the corners, a few tiny pale highlights painted on the letters. Warm storybook cartoon outlines and low texture, rich contrast. Sign fills most of the horizontal 2.4:1 composition with a narrow transparent margin and no outer shadows beyond the sign. Single complete asset, no other elements and no extra text.

**Play button** (`island-launch-play.png`)

> Use case: ui-mockup. Single transparent PNG primary Play button for a warm hand-painted 2D children's cozy island farming game. One softly rounded square tall chunky persimmon orange enamel button, playful depth and tactile bevel, honeyed light along upper-left rounded edge, strong dark warm brown thin cartoon outline, coral-orange to golden ochre, a centered large simple cream right-facing play triangle with softly rounded corners, a small pair of glints on the surface. Slightly exaggerated cozy storybook cartoon, face straight toward camera with no perspective skew, as a carefully painted sprite. Clean outside alpha, only the one button, zero letters, no separate artifacts, fills square canvas with a narrow margin.

## In-game controls

The built-in ImageGen tool produced two transparent button faces and a folded map icon. The interface scales the painted faces behind live button labels.

**Main action, `island-ui-button-honey.png`**

> Use case: ui-mockup. One transparent PNG game UI button background, no icon and no text. An original polished hand-painted 2D storybook island farming game button, landscape approximately 2.7:1 with mostly straight sides and smoothly rounded corners. Warm butter-gold sunlit glazed enamel face, small asymmetric inner specular highlights tucked high left, golden amber rim, a darker burnt honey raised bevel along the bottom eighth and dark warm umber outline. Leave the entire middle flat light gold and clean with delicate paint texture for dark text placed later. Straight-on subtle bevel, no oblique perspective. Very clean crisp silhouette and true alpha outside, little transparent padding. No drop shadow, no additional objects, no decorative illustration. This will be nine-sliced, so preserve consistent rim width along edges and keep each corner detail within one corner.

**Menu buttons and tool tiles, `island-ui-button-shell.png`**

> Use case: ui-mockup. One true transparent PNG button background for an original illustrated cozy island farming game, square softly rounded corners. A richly tactile warm cream parchment-ceramic tile face framed by a fine dark ocean-teal painted line and coastal sage green enamel rim, pale luminous warm edge along upper left, bottom edge dark ocean teal as subtle 3D lift. Hand-drawn friendly storybook art, minimal natural painted grain, restrained and refined. The empty face should be creamy ivory, warmly lit and free of markings for a large icon and small word later. Centered straight-on, narrow transparent margin, clean true alpha outside, no outside shadow, no text, no icons, one single tile filling the canvas. Preserve consistent rims on the edges for nine-slicing.

**Map shortcut, `island-ui-folded-map.png`**

> Use case: ui-mockup. Single clean transparent PNG inventory icon for a children's hand-painted 2D cozy island farming game. Small opened folded paper map with three readable panels, fat warm cream parchment, deep warm outlines, a mint island silhouette, rich ocean turquoise ink and one obvious little persimmon red pin showing the player's position; the map itself must instantly read as a folded map from a tiny 25px square. Friendly hand-painted game cel cartoon styling, simple large forms, similar in weight to a cartoon straw hat or mustard backpack icon, warm highlights. Front three-quarter view, mostly square, bold silhouette, all pixels outside the icon transparent, narrow margin, no background, no text, no letters, no extra objects.
