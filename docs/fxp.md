# Fox markup (FicRol Extensions Protocol)

FXP is a bounded, shared markup protocol for enhancing ordinary FicRol text. It runs in both the WebExtension and the WebKit bundle; it requires no new server or external storage.

## Syntax

| Text | Presentation |
| --- | --- |
| `[b]bold[/b]` | Bold |
| `[i]italic[/i]` | Italic |
| `[u]underlined[/u]` | Underlined |
| `[s]struck[/s]` | Strikethrough |
| `[color=#9370db]Kitty[/color]` | Custom RGB text colour |
| `[gradient=#9370db,#00bfa5]Kitty[/gradient]` | Two-colour gradient |
| `[font=serif]Kitty[/font]` | Serif (also sans-serif or monospace) |
| `[spoiler]Hidden text[/spoiler]` | Reveal-on-focus/click spoiler |
| `https://ficrol.com/image/123#fxp-img-v1` | Inline public FicRol image with a normal clickable link fallback |
| `[fp:img:123]` | Compact inline public image reference |

Formatting supports nesting; incomplete and invalid tags remain text. Names support formatting, not spoilers or images. FXP does not execute user HTML or permit arbitrary CSS, remote fonts or third-party image URLs. Clients without FXP see the original text and can follow the canonical image link normally.

## Album attachments

The attachment control is added to recognised chat, comment and publication composers. Choose an existing public image ID/link, or enter your own character handle, choose an image and find or create the public **FicRolPlus** album. The wizard uses the site's native form, CSRF protection and upload limits. It only creates an album automatically when it recognises a single create control and a form with an explicit public privacy option. Confirm that the album belongs to your character and is public before handing the image to FicRol's upload control. If FicRol requires confirmation in that control, complete it there.

Images are public independently of the conversation, including private chats. The wizard checks the image page without session cookies before inserting the versioned link in the draft. It never sends a message or comment for you. If the album controls are not recognised or the site prevents framing, open the album in a separate tab, complete the upload through FicRol, and paste its image link into the wizard instead.

## Verification boundary

Public image-page markup and profile/album routes were inspected on the live site while signed out. The authenticated album creation and upload controls have not been verified against a live character account; the automated native-form workflow is tested against synthetic fixtures. A live acceptance test using an authorised account is needed before relying on automation. There is no assumed private upload API.
