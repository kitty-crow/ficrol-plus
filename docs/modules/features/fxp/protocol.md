# FXP protocol parser

The pure parser in `protocol.ts` turns validated text tags into discriminated text, mark, image-ID and direct-image nodes, with strict length, token and nesting limits, a British colour alias and allowlisted HTML/XML-style inline tags and styles. The canonical image reference is the normal first-party image page with a versioned fragment. Names are parsed with media disabled. The optional third parameter of `parseMarkup` disables text formatting while retaining the independent media policy, so publication text remains literal while recognised image references still resolve. See [syntax](../../../fxp.md).

## Public API

`IMAGE_FRAGMENT`, `DIRECT_FRAGMENT` and `ALBUM_NAME` define the shared reference conventions; `FONTS` lists supported families. `Mark`, `Syntax`, `FxpNode` and `ParsedMarkup` describe the parser contract. `photoId`, `imageReference` and `markedPhotoId` validate and construct image references. `parseMarkup` produces nodes; `wrappers` constructs paired tags and `removeFormatting` extracts unformatted content.

`backgroundGradient` validates two hex colours and an optional angle from the eight fixed directions, producing a literal CSS linear gradient for the renderer and XML wrapper. Arbitrary CSS declarations and URL values remain invalid.

`GRADIENT_ANGLES` lists the eight supported directions in degrees; use it to populate direction selectors and validate gradient parameters.
