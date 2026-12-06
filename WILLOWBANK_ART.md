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
