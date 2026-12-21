# Fox markup (FicRol Extensions Protocol)

FXP and FXN are bounded, shared markup protocols for personalising FicRol nicknames and chat messages. It runs in both the WebExtension and the WebKit bundle; it requires no new server or external storage.

## Syntax

| Text | Presentation |
| --- | --- |
| `[b]bold[/b]` | Bold |
| `[i]italic[/i]` | Italic |
| `[u]underlined[/u]` | Underlined |
| `[s]struck[/s]` | Strikethrough |
| `[color=#9370db]Kitty[/color]` | Custom RGB text colour |
| `[gradient=#9370db,#00bfa5]Kitty[/gradient]` | Two-colour gradient |
| `[bggradient=#9370db,#00bfa5,135]Kitty[/bggradient]` | Two-colour background gradient (angle in 45° steps; defaults to 90°) |
| `[font=serif]Kitty[/font]` | Allowlisted local font families |
| `[size=24]Text[/size]` | Text size (10–32 px) |
| `[highlight=#fff176]Text[/highlight]` | Background colour |
| `[sup]2[/sup]`, `[sub]2[/sub]` | Superscript and subscript |
| `[spoiler]Hidden text[/spoiler]` | Reveal-on-focus/click spoiler |
| `https://ficrol.com/image/123#fxp-img-v1` | Inline public FicRol image with a normal clickable link fallback |
| `[fp:img:123]` | Compact inline public image reference |

The standard HTML/XML alternatives include `<b>text</b>`, `<strong>`, `<i>`, `<em>`, `<u>`, `<s>`, `<del>`, `<sup>`, `<sub>`, `<mark>`, `<font color="#9370db">` and allowlisted individual CSS properties in `<span style="color:#9370db">`. `colour` is an alias for `color` in FXP tags, XML tags, font attributes and supported colour styles. All tags are interpreted as data; arbitrary attributes, HTML elements, CSS and scripts are never injected.

Open **Formato Aa** in a recognised nickname field or select text in a chat composer. Name fields always use the compact FXN suffix. Chat supports FXP, HTML/XML and FXN in both floating chat windows and the full-page conversation history. The renderer recognises native line breaks between text fragments without replacing stickers, ordinary links or the hidden plain-text message source. The active chat uses its own native tools; nickname fields use the contextual launcher. Text formatting in publications, starters, titles, comments and other fields is disabled in distributed builds, including manually typed markup. The underlying implementation remains in source. Public image references remain supported separately in chat, posts and comments. Open the editor and apply graphical styles or edit markup in its draft. The modal includes a colour palette, custom colour/gradient/font/size controls, syntax selector, live preview, clear-format and whole-field options. It follows FicRol's computed native theme and the visual viewport, with persistent Apply/Cancel buttons. Login and sensitive fields are excluded.

Background gradients also accept safe HTML/XML-style `<span style="background-image:linear-gradient(135deg,#9370db,#00bfa5)">`. Only two hex colours and an allowed angle are accepted. The editor provides two colour pickers, an angle selector and live preview. Ctrl+Z / Ctrl+Shift+Z (Cmd equivalents on macOS) undo or redo draft edits, formatting and whole-field selection within the active modal without affecting the original FicRol field. Each modal session has independent, bounded history.

Formatting supports nesting; incomplete and invalid tags remain text. Names support formatting, not spoilers or images. The renderer constructs escaped nodes using allowlisted styles, local fonts and validated FicRol CDN image URLs. Clients without FXP see the original text and can follow the canonical image link normally.

## FXN name syntax

The delimiter is the literal currency sign `¤` (U+00A4). A name is followed by a compact versioned suffix containing one or more style codes, for example `Kitty¤1B¤` (bold), `Kitty¤1C9370DB¤` (colour) or `Kitty¤1BC9370DB¤` (both). The editor applies styles to the whole name field, never BBCode or HTML/XML. First and last names can be formatted separately. Other compatible formatting surfaces, including chat, also accept paired runs such as `Hello ¤1B¤Kitty¤0¤!`.

| Code | Value |
| --- | --- |
| B, I, U, S, P, Q | Bold, italic, underline, strike, superscript, subscript |
| C, H | Six RGB hex digits for foreground/background |
| G | Twelve hex digits for two text-gradient colours |
| D | Twelve hex digits plus direction index 0–7 for a background gradient |
| F | Two decimal digits indexing the documented font allowlist, starting at 00 |
| Z | Two decimal digits for size 10–32 px |

Malformed or unsupported codes remain literal. The existing publication formatting restrictions are unchanged. Clients without the extension see the literal suffix.

## Album attachments

Use **Adjuntar escena**, choose a file and press **Subir imagen**. The wizard identifies the active character from the signed-in avatar dropdown and checks that the same character is active in the native iframe. It checks the character's album listing, verifies an existing FicRolPlus album is owner-only, or uses the home publisher's native album selector to create it with the first image. The publisher is set to **Solo yo** before the file is handed over and again checked before publishing. The upload creates a private image publication, not a chat message. The target draft is not sent.

The wizard verifies the resulting album's **Compartido con: Solo yo** indicator, checks the new image against the native upload preview path, and immediately inserts the exact CDN URL marked `#fxp-img-v2` into the original draft. No additional profile-hiding or +18 control is used. The CDN link itself is accessible to anyone who has it even though the album is private. No private image page is fetched to recover other people's images. Older `#fxp-img-v1` links remain supported. The existing-image field also accepts the direct CDN URL (with or without its FXP marker), so a previous upload can be reused without uploading again.

If album privacy, the upload or the exact saved image path cannot be confirmed, the wizard stops without inserting a new link. A partially completed private upload may remain in the album; inspect it before retrying. This avoids duplicate publications.

## Verification boundary

The signed-in avatar menu, native publisher's album and photo controls, Solo yo state and album routes were supplied from live DOM captures. The owner confirmed that Solo yo creates a private album whose direct image path remains accessible. Browser fixtures simulate the native upload preview, publication and saved audience, including photo controls which must remain untouched. Inline direct images are loaded normally from the FicRol CDN without requiring CORS; the wizard does not independently verify unauthenticated access. The end-to-end upload still requires acceptance testing on the live site. No undocumented upload API, account secret or session token is captured or stored.

## Image preview

Click a rendered scene in chat, a comment or a publication to open the image in a viewport-aware modal without leaving the current page. **Ver original** opens the exact CDN URL in another tab. **Descargar** requests a browser download of that URL with its original filename; the browser and the CDN response headers determine the final save behaviour. Dismiss the preview with the close button, Escape or the backdrop. Legacy references open the preview once their public image is resolved; unresolved links retain their ordinary FicRol page fallback.
