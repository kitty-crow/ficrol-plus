# FXP protocol parser

The pure parser in `protocol.ts` turns validated text tags into discriminated text, mark and image nodes, with strict length, token and nesting limits, a British colour alias and allowlisted HTML/XML-style inline tags and styles. The canonical image reference is the normal first-party image page with a versioned fragment. Names are parsed with media disabled. See [syntax](../../../fxp.md).
