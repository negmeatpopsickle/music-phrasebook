# Music Phrasebook

A personal music notebook for choosing piano voicings, learning passages and building up a complete song. Compact offers semibreves, minims and crotchets for simple entry. Compact chord building offers Major and Minor types. Expanded adds the full chord-type list, quavers, semiquavers, dotted notes and more notation and voicing tools.

## Licence and commercial enquiries

Copyright (c) 2026 Robert Dempsey. The original project is **source-available**, under the [Music Phrasebook Noncommercial and State-School Licence](LICENSE.txt). It is not offered under MIT, AGPL or another open-source licence.

- Personal learning, noncommercial projects and ordinary state-school teaching are free, including use by salaried state-school teachers.
- Private institutions and private tuition providers require a separate paid commercial agreement, even when a particular offering is free or the institution is a nonprofit. A learner's own independent personal practice remains free wherever they study.
- Resale, commercial hosting, rebranding or integration into a commercial course, platform, subscription or service requires a separate paid commercial agreement. Offering the tool free does not make a commercial activity noncommercial.
- Keep attribution and licence notices when sharing permitted copies or adaptations. Your music and exported practice pages do not become subject to this software licence merely because you made them with the app.

For commercial permission and agreed fees, email [hello@robertdempsey.ie](mailto:hello@robertdempsey.ie). No automatic fee or royalty is imposed by the licence. The full terms in `LICENSE.txt` govern; this paragraph is a summary. Third-party libraries and fonts retain their own licences in `dist/licenses/` and `dist/vendor/README.md`.

The build copies `LICENSE.txt` to `dist/licence.txt` so the same full terms are available from About on the website. Before proposing substantial code contributions, contact Robert to agree the permissions needed for this licensing model; contributors retain their rights unless separately agreed.

## Run locally

There is no build or dependency installation step. Serve the static app:

```sh
python3 -m http.server 8080 --directory dist
```

Open http://localhost:8080. JavaScript modules require a web server rather than opening the HTML file directly.

## Publish on Netlify

Import this GitHub repository as a new Netlify project:

- Production branch: `main`
- Build command: leave empty
- Publish directory: `dist`

The included `netlify.toml` sets the publish directory and response headers. Changes published to `main` can deploy automatically after connecting the repository.

## Use the notebook

- The single-line piano toolbar puts chord controls on the left, note lengths in the middle and playback/editing on the right. It scrolls sideways on narrow screens.
- New songs start with one treble-clef bar. Older untouched starter drafts are updated once to the same single-bar start, while saved songs and edited drafts keep their bars. Choose a note length, tap piano keys and press Add. Select a chord to edit it, or double-tap a notehead to edit one note.
- The editor uses a shared, evenly spaced beat grid across both clefs.
- Tap a chord name above the stave to edit it or remove it with the trash button. Deleting a written chord also clears its name. Bass accompaniment and individual chord tones do not inherit names when duplicated; names chosen in the builder or entered by you stay above the stave.
- Faint beat guides mark cursor positions in each editor bar, following the time signature. Switch them off in the stave menu; they never print.
- Hover over or tap the circled question mark in Build a chord to learn about chord types, voicings and inversions. Compact uses a simpler explanation for a parent and child to read together, with a listening activity; Expanded keeps the fuller explanation. Tap it again, press Escape or tap outside the explanation to close it.
- Drag the Build a chord window by its header to clear the music. Its position stays put while comparing suggestions.
- Build a chord offers root, chord type, voicing, inversions and optional colour tones. Previous and Next compare suggestions; the keyboard stays in place. Notes use the clef needing fewer ledger lines, with no prescribed fingering.
- Drag the rectangle on the 88-key overview to move along the keyboard. Blue-green marks Middle C. There is one keyboard navigator.
- Tap the key or time signature on the stave to edit the song’s settings. Changing time safely rebars existing music; changing key changes the notation without transposing the pitches. Song settings are shown directly at the top of the stave menu, including transposition. The same menu can delete a phrase.
- Edit the song title directly in its text box, which fits the title up to the available window width. The small arrow box attached on its right opens the saved-song dropdown, including New song. The current song saves before switching or starting a new song. Reorder phrases by dragging their tabs; arrange the practice page directly on A4.
- Open Instrument tuner from the main three-dot menu. Its own page starts with standard guitar tuning, with bass, ukulele and violin/mandolin presets. By ear shows metallic strings across a wooden fretboard, with thicker wound strings for lower notes. Tap a string to hear a guitar-like pluck ring out for six seconds, tap again to repeat, or use Stop sound. Playing strings vibrate unless reduced motion is enabled. The sound is synthesised on your device, with no sample downloads. Edit string notes and octaves or add/remove strings for custom tunings; settings stay in this browser and update both views. Switch to Microphone and press Start to grant microphone access and measure your tuning. Sound is analysed locally. Switching views, changing tuning, hiding the page or leaving it stops reference playback; switching views, hiding the page or leaving it also releases the microphone.
- Play uses selected music when present. Play becomes Stop during playback. Loop and tempo are beside the song title. Change tempo with − / + or the BPM field while playing to hear the speed change from the current beat, with held notes and highlighting kept in time.
- Lyrics are switched on or off separately for each phrase. Turning them off hides them in the editor and print, without deleting their text.
- Drag phrase tabs to reorder them and double-tap a title to rename it.
- Arrange and resize phrases and text on A4 for practice, print or PDF. Music fits its box live during resizing and music-size or spacing adjustments. Selected boxes have a clear outline. Text has a size slider. The layout can include phrases from different saved songs. A4 Undo/Redo changes only page formatting, preserving the music.
- A4 formatting uses one permanent strip. Select a phrase or text box to adjust Size; irrelevant controls stay disabled and the page does not move when selection changes. On narrow screens the strip scrolls sideways.
- On phones, A4 actions sit in one icon row and Zoom / Fit page stay together at the bottom. Compact / Expanded stays beside the app name in the top header.
- Tap or click outside a popup to close it.
- Keyboard shortcut help is shown on devices without a touchscreen. Touch controls remain available on phones and tablets.

## Saved songs and moving to another address

Users keep separate songs, drafts and voicings in this browser, separately for each website address. Users can be created, switched, renamed and removed with confirmation in the top-right menu. These local profiles do not use passwords; anyone with this browser can switch between them. Earlier saved songs are preserved in the first profile, My notebook. They are not uploaded to this repository or synced to an account. Before switching from another hosted copy, use **Save a copy** there; then **Open a saved song** on the new site. Use the same export/import process between devices. Private browsing and clearing browser data can remove locally saved songs.

## Checks

```sh
npm test
```

The app bundles VexFlow and local fonts. Their notices are in `dist/licenses/` and `dist/vendor/README.md`.


### Publishing updates

Run `npm run build` before every publication (also runs automatically before `npm test`). This stamps the HTML and `dist/release.json` with the same fingerprint of the deployed files. Netlify runs this build automatically. Include the build command in Sites packaging when it has not already run after the latest source changes. Do not edit release fingerprints by hand.

Open tabs check for a new release every minute and on returning to the page or reconnecting. Refresh is voluntary and saves the active notebook first. Playback, unfinished note entry, open dialogs, and save failures prevent the requested refresh. Later dismisses that release for the current tab. Versions published before this checker was added need one manual reload to acquire it.

### Interface layout rule: stable Compact controls

Compact is the positional baseline for the editor. Switching to Expanded must reveal additional controls without relocating or resizing the controls already present in Compact, at the same viewport and scroll position. Use shared responsive grids and reserve horizontal space for Expanded-only controls where practical, rather than shifting shared slots. Advanced piano controls live in a separate score-side strip that appears only in Expanded, taking space from the score rather than pushing or shrinking the keyboard. Avoid reserving empty vertical space above the keys in Compact. Invisible reserved controls must not be focusable or clickable. Keep the primary playback controls, phrase/history actions, chord entry, common note lengths, delete and sound buttons anchored. On narrow screens use a separately scrollable advanced strip instead of pushing primary controls off screen. The compact tempo slider spans 40–180 BPM in steps of five; Expanded retains the exact 20–300 BPM entry. Simply switching modes does not change song tempo. Explicitly changing to the A4 workspace is a separate navigation action, not an ordinary toolbar mode switch.

When modifying control layout, test both directions of the mode switch at desktop, tablet and phone widths, including narrow phones. Compare the shared controls' positions and check that all advanced tools are reachable.
