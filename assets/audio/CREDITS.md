# Sproutville audio sources and mix

All files are shipped locally. No runtime CDN, audio-generation service, voice API or third-party player is used.

## Existing original Sproutville recordings

The music and following effects were selected from the project's original Astrocade export (`games/sproutville/asset_map.json`), rather than retaining the later Web Audio oscillator tune. No new voice was generated. The manifest records the original generation descriptions.

| Shipped file | Original exported asset | Use |
| --- | --- | --- |
| farm-theme.mp3 | ea5a0e17708ac418af71.mp3 / bgm_farm | Warm ukulele, marimba and glockenspiel instrumental, about 53 seconds |
| water.mp3 | 53949d1928fc8d6ba606.mp3 / sfx_water | Watering and milk collection |
| harvest.mp3 | 35f4b14b8ea50e48bbdd.mp3 / sfx_pluck | Picking crops |
| seed.mp3 | 3a7be15376e6c0fbfd80.mp3 / sfx_tap | Small seed/supply actions |
| chime.mp3 | ad1e15bcb729bef02203.mp3 / sfx_chime | A completed farm improvement |
| coins.mp3 | 3923c6df42120fa78c0d.mp3 / sfx_coin | Delivery payment |
| tractor-start.mp3 | acd3fb090628928c8541.mp3 / sfx_tractor | A single departure sound, never looped |

The existing `assets/cow.mp3` and `assets/duck.mp3` remain the animal recordings. Their calls now pass through the same mixer so they can lower the music and synchronize the printed animal name.

## Kenney foley — CC0

Author: Kenney. Pack: [Impact Sounds](https://kenney.nl/assets/impact-sounds). License: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Kenney confirms commercial reuse and that attribution is optional: https://kenney.nl/support.

Downloaded through the public [CC0 Sounds mirror](https://cc0-sounds.exi.software/collection/kenney_impactsounds/) because the source ZIP endpoint returned HTTP 403.

| Shipped file | Original recording |
| --- | --- |
| step-a.mp3 | Audio/footstep_grass_000.ogg |
| step-b.mp3 | Audio/footstep_grass_001.ogg |
| soft-impact.mp3 | Audio/impactSoft_medium_000.ogg |
| wood.mp3 | Audio/impactWood_light_000.ogg |

## Processing and limits

FFmpeg: music high-pass 65 Hz, low-pass 8.5 kHz, loudness target -22 LUFS, true peak target -4 dB, short entry/exit fades. Effects: high-pass 75–85 Hz, low-pass 3.6–5.5 kHz, 6–8 ms entry and 40 ms exit fades, peak balanced around -6 dBFS, MP3 at 44.1 kHz. These processing targets are asset levels, not a guarantee of physical loudness on a child's device.

One continuous instrumental source is retained between farm and delivery. At most three effect voices are allowed, with only one pouring sound, one step and one reward in their respective groups. Busy actions suppress footsteps. Rapid repeated actions have cooldowns; delayed downloads never replay stale taps. The foreground animal call clears competing sounds, lowers music to 15% of its usual farm level and suppresses rewards. A master compressor provides additional headroom. Mute persists; backgrounding suspends audio; returning resumes the same track. Browser autoplay rules are respected through first-gesture activation.

### Expanded farm animal calls

The existing project animal recordings are bundled locally for the connected habitats: `animal-chicken.mp3` from `assets/generated/507b13a4c8dbdd7ddb6f.mp3`; `animal-bird.mp3` from `b8171f6bf7b00cebebc7.mp3`; `animal-bee.mp3` from `bba6b7828c5f5fbd36f2.mp3`; `animal-deer.mp3` from `5e3139a8a6d4bf210d5a.mp3`. These are the same recordings mapped in the project's original Animal Mayhem manifest, reused for the user's connected farm. They use the same foreground limiter, cooldown and music ducking as cow and duck calls.

### Field Guide voice

The `guide-*.mp3` clips are original English prompts for this build, rendered locally with macOS Samantha speech at 145 words per minute and encoded to mono MP3. The activity uses the bundled animal recordings for the identification clues. A silhouetted animal provides a picture clue when sound is muted.
