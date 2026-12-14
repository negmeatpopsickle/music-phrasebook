# Music Phrasebook

A personal music notebook for choosing piano voicings, learning passages and building up a complete song. Use Compact for everyday entry or Expanded for more notation and voicing tools.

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

- Choose a note length, tap piano keys and press Add. Select a chord to edit it, or double-tap a notehead to edit one note.
- Build a chord offers root, chord type, voicing, inversions and optional colour tones. Previous and Next compare suggestions; the keyboard stays in place. Notes use the clef needing fewer ledger lines, with no prescribed fingering.
- Drag the rectangle on the 88-key overview to move along the keyboard. Blue-green marks Middle C. There is one keyboard navigator.
- Tap the key or time signature on the stave to edit the song’s settings. Changing time safely rebars existing music; changing key changes the notation without transposing the pitches. Song settings includes transposition.
- Play uses selected music when present. Play becomes Stop during playback. Loop and tempo are beside the song title.
- Drag phrase tabs to reorder them and double-tap a title to rename it.
- Arrange and resize phrases and text on A4 for practice, print or PDF. The layout can include phrases from different saved songs.
- Keyboard shortcut help is shown on devices without a touchscreen. Touch controls remain available on phones and tablets.

## Saved songs and moving to another address

Songs and voicings are stored only in the browser, separately for each website address. They are not uploaded to this repository or synced to an account. Before switching from another hosted copy, use **Save a copy** there; then **Open a saved song** on the new site. Use the same export/import process between devices. Private browsing and clearing browser data can remove locally saved songs.

## Checks

```sh
npm test
```

The app bundles VexFlow and local fonts. Their notices are in `dist/licenses/` and `dist/vendor/README.md`.
