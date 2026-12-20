# Fox markup (FicRol Extensions Protocol)

FXP is a bounded, shared markup protocol for personalising FicRol nicknames and chat messages. It runs in both the WebExtension and the WebKit bundle; it requires no new server or external storage.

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

Select text in a recognised nickname field or chat composer and open **Formato Aa**. The active chat uses its own native tools; nickname fields use the contextual launcher. Text formatting in publications, starters, titles, comments and other fields is disabled in distributed builds, including manually typed markup. The underlying implementation remains in source. Public image references remain supported separately in chat, posts and comments. Open the editor and apply graphical styles or edit markup in its draft. The modal includes a colour palette, custom colour/gradient/font/size controls, syntax selector, live preview, clear-format and whole-field options. It follows FicRol's computed native theme and the visual viewport, with persistent Apply/Cancel buttons. Login and sensitive fields are excluded.

Background gradients also accept safe HTML/XML-style `<span style="background-image:linear-gradient(135deg,#9370db,#00bfa5)">`. Only two hex colours and an allowed angle are accepted. The editor provides two colour pickers, an angle selector and live preview. Ctrl+Z / Ctrl+Shift+Z (Cmd equivalents on macOS) undo or redo draft edits, formatting and whole-field selection within the active modal without affecting the original FicRol field. Each modal session has independent, bounded history.

Formatting supports nesting; incomplete and invalid tags remain text. Names support formatting, not spoilers or images. The renderer constructs escaped nodes using allowlisted styles, local fonts and validated FicRol CDN image URLs. Clients without FXP see the original text and can follow the canonical image link normally.

## Album attachments

The attachment control is added to recognised chat, comment and publication composers. Choose an existing public image ID/link, or enter your own character handle, choose an image and find or create the public **FicRolPlus** album. The wizard uses the site's native form, CSRF protection and upload limits. It only creates an album automatically when it recognises a single create control and a form with an explicit public privacy option. Confirm that the album belongs to your character and is public before handing the image to FicRol's upload control. If FicRol requires confirmation in that control, complete it there. The extension selects an explicitly labelled **Ocultar del perfil** checkbox in the native upload form when present. Otherwise it looks for the exact action belonging to the newly uploaded photo (including its native menu and photo page), selects it and checks for the inverse action, **Mostrar en el perfil**. Existing images are not modified. If neither a marked native upload option nor the inverse menu state can be verified, the wizard stops automatic insertion and asks the user to hide the image manually. Hiding from the profile does not make the album photo private.

Images are public independently of the conversation, including private chats. The wizard checks the image page without session cookies before inserting the versioned link in the draft. Submission remains a separate action using FicRol's native send control. If the album controls are not recognised or the site prevents framing, open the album in a separate tab, complete the upload through FicRol, select Ocultar del perfil, and paste its image link into the wizard instead.

## Verification boundary

Public image-page markup and profile/album routes were inspected on the live site while signed out. The authenticated album creation and upload controls have not been verified against a live character account; the automated native-form and profile-hiding workflows are tested against synthetic fixtures. A live acceptance test using an authorised account is needed before relying on automation. There is no assumed private upload API.
