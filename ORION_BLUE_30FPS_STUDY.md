# Orion Blue at 30 FPS

Study of the supplied [Goober Got Games review](https://youtu.be/X3MzvQUm61Y), alongside its captions and the [developer’s fishing and tutorial notes](https://steamcommunity.com/app/4264000/allnews/). The edit combines different moments and systems. Timing below describes what is visible in the review.

## Capture and review method

- The source video track decoded at **854 × 480, 30/1 FPS, 291.700 seconds**. FFmpeg exported **8,751 sequential screenshots**, one every 33.3 ms. Image 00001 corresponds to 00:00.000.
- I compared a timeline sample every eight seconds with frames sampled just after 62 candidate cuts. I also inspected sixteen short motion strips sampled every six source frames, using the full 30 FPS export as the source. The cut candidates include edits, fades, and large changes within the same shot.
- Frames stayed in temporary storage for the study. To reproduce the export from a local copy of the supplied video, run `ffmpeg -i reference.mp4 -vf fps=30 -q:v 4 frame-%05d.jpg`. A one-based frame number is approximately `floor(seconds × 30) + 1`.

## What reads well in motion

| Reference time | Observation | Willowbank implementation plan |
| --- | --- | --- |
| 00:03–00:08 and 01:02–01:06 | The boat stays legible against a bright body of water. Reflections, lily pads, tiny highlights, and clouds move at different rates. Wide quiet areas make those details stand out. | Zoom the outdoor camera about 12%. Give glints and floating specks separate motion, darken deeper water subtly, and retain a clear area around the farmer. |
| 00:08–00:18 | Opening the boat interior reveals a useful room with a floor, furniture, and an inventory action. The character remains visible while the view stays fixed. | Let players move in the cutaway cabin with touch, clicks, and keyboard. Add solid furniture, a door that works in both directions, a usable bed, and a chest that stores bag stacks. |
| 00:18–00:28 and 02:42–03:05 | Doors, shop fronts, and an item image give scenes an obvious point of interest. A quiet foreground path gives the walk room. Night scenes have separate pools of warm light. | Add clear labels on cabin furniture when close. Keep the existing direct paths and one active request in Willowbank, with warm window and lantern light as landmarks. |
| 00:50–01:18 and 01:24–01:29 | The line and moving bait lead the eye from the surface into depth. Little fish silhouettes and vegetation make water feel occupied between bites. Turquoise edges stand out against dark blue-green water. | Keep our top-down cast. Add understated fish shadows and gradual depth color to the water. Let the camera widen toward its current framing on long casts so the line and bobber remain visible. |
| 01:31–01:44 and 03:12–03:21 | Jungle scenes layer bright lime tips, jade midtones, and dark foreground shapes. The clearing behind the boat is visibly quieter. | Add slow patches of warm canopy light and low mint haze in sheltered areas. Keep foliage motion small and world-anchored. |
| 01:50.40–01:51.40 | The catch has a short visual beat. A flash builds into a ring, followed by the fish and its label above the boat. It clears quickly enough to resume play. | Add a small expanding ring at the landing spot and lift the fish from the end of the line toward the hand, with a brief readable catch name. |
| 01:56–02:12 | A compact grid shows recognizable items. Gear and boat scenes tie catches back to personal progress. | Reuse the bag tiles for the cabin chest. Keep storage actions and feedback on one sheet. Keep Mira’s existing region progression. |
| 02:13–02:33 and 03:48–03:53 | Amber windows and lamp reflections feel warm because nearby sky and water stay indigo. Small sparkles around lights are intermittent. | Blend daylight through peach and lavender into an indigo night. Add concentrated lantern halos, sparse fireflies, and a warm cabin with a cooler edge after dusk. |
| 02:33–02:41 and 03:57–04:04 | The review lingers at the waterline. Water movement continues while the boat or character rests. | Give the coastline a slow rhythm and keep the ambiance active during ordinary pauses. |
| 03:28–03:33 and 03:35–03:48 | Music selection and short character conversations are separate from the moment-to-moment controls. | Keep soundscape choices in settings. Make the window a single room interaction and preserve the simple outdoor HUD. |
| 04:23–04:42 | Docks are framed by quiet open blue. The final underwater sequence has noticeably stronger jade tones and greenery in the forest. | Use the same turquoise-to-blue depth treatment in every body of water, with jade accents in shaded pools. |

## Build order and acceptance checks

1. Build a bounded, interactive cabin. A fresh save wakes beside the bed. The player can walk around furniture, open storage, inspect the window, and leave at the steps. The front door remains usable later in the day. Furniture and the room position survive a reload. The bed advances to morning and restores energy through the established sleep rule.
2. Tighten exploration framing while keeping the fixed top-down angle. Use smooth camera follow. For long casts, keep the bobber, angler, and toolbar in view. Check both landscape sizes and reduced-motion behavior.
3. Build a restrained dawn, day, dusk, and night grade, with layered water, subtle canopy lighting, and a small catch celebration. Keep the source study at 30 FPS for timing comparisons and the game’s animation loop at the browser refresh rate.
4. Verify keyboard and touch travel, chest capacity and reloads, resting and waking, fishing with the new camera, and representative day and night frames. Package the playable build and publish the update.

## Timing used in Willowbank

These frame counts are expressed at the study cadence of 30 FPS. Each effect is driven by elapsed time in the game.

| Effect | Timing |
| --- | --- |
| Fishing reward | The ring and droplets fade over about 470 ms (14 frames). The fish finishes the lift with the 720 ms reel animation (22 frames). |
| Close camera easing | The 110 ms follow time constant gives about ten frames to reach 95% of a large change. The cast widens progressively beyond 155 world units. It also biases toward high or low floats to keep both the player and the bobber in frame. |
| Surface and ambient motion | Surf uses a 5.4-second phase (162 frames). Slow fish-shadow loops use roughly 6.3–8.6 seconds (189–259 frames). Canopy light and haze use slower continuous motion. |
| Cabin and light | Room doors use a short 320 ms visual transition (about ten frames). The room uses the same clock as the island. The shutters change its light immediately, and dusk changes smoothly over several game hours. |

## Fishing expedition update

The island now uses an original underwater inset so the lure, bubbles, fish approach, bite, and reel are visible together. The lure can be nudged after the first request. Field catches feed a fish album with habitat clues and personal size records. Home-grown crops and foraged berries become bait, which is spent on landing a catch. Optional drift lines quietly fish in the current spot while the game is open, with optional automatic selling.

Nori’s Shell Beach dock adds a longer rod, a softer line, and a sea rig for the named skiff. Sail to Moonwater, steer within the bay, and bring back two original fish for Nori’s dock mural. The second request earns a star pennant for the boat. Willowbank uses its own character, map, fish, and illustrated interface.
