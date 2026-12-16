# Music Phrasebook interface design rules

These rules supersede earlier layout-specific notes in README.md.

- Compact defines the shared toolbar positions. At a fixed viewport, switching to Expanded must not move any existing control, change the score or piano height, shift playback controls, or add a new toolbar row.
- Expanded piano controls appear in reserved horizontal spaces on wide screens. On smaller screens they are available in a floating **More piano tools** panel, not an inserted strip. Compact reserves only the trigger's slot; the panel itself never occupies layout space.
- Both modes use the same responsive breakpoints and the same common control sizes. On narrow phones a shared two-row layout is permitted only to preserve readable chord entry and usable tap targets.
- Use a traditional serif family (Georgia, Times New Roman, serif) throughout site, song and welcome titles, control labels, menus, dialogs, tuner and score lettering. The three titles share size, weight, tracking and line-height. Use restrained green, uniform 24×24 icon artwork with fine square-ended lines, and genuine Bravura musical glyphs for notation/durations. Musical toolbar symbols should resemble printed notation (solid noteheads, fine stems, repeat bar and triplet bracket). No stretched or squashed symbols. Avoid rounded, inflated decorative controls.
- Keep suggestions in their reserved inline slot beside Add/Done. Move existing elements using their actual container references, and never append null or undefined DOM values as text.
- Explicit A4 navigation is a separate view, available in both Compact and Expanded. Switching modes does not change the active view. Both modes use the same editable numeric tempo with −/+ buttons, keeping playback controls anchored.

For every UI change, check Compact → Expanded → Compact at desktop, tablet and phone widths. Compare common control bounding rectangles and the score/keyboard boundaries, then check every advanced action is reachable. If automated browser measurement is unavailable, state that limitation rather than assuming positional stability.
- Chord is a shared piano control in both modes. Compact offers root, Major/Minor and octave navigation only; no inversion, voicing-family or colour-tone menus. Editing opens the selected voicing unchanged. On narrow phones the chord-name field stays small and the shared two-row layout avoids squeezing tap targets.
