# Album control discovery

`album.ts` validates first-party character and album routes, finds the exact named album and public visibility option, and identifies unambiguous native controls. It fills the recognised creation form and allows the native handler to submit it. The album helpers also recognise an exact native upload visibility checkbox and scope the profile-hiding menu to the newly uploaded photo ID. Authenticated selectors are provisional until live acceptance testing.

## Public API

- `AlbumLocation` describes a validated character, album ID and canonical URL; `HideControl` distinguishes hidden, action, menu and missing states.
- `characterName`, `albumListURL`, `albumLocation` and `sameCharacter` validate and compare character routes.
- `albumLink` finds the named album; `photoIds` collects validated photo identifiers.
- `albumFileInput` selects a unique image input; `isRasterFile` checks the supported MIME types and nonempty content.
- `createAlbumControl`, `findCreationForm` and `fillCreationForm` locate and operate the native public album creation form.
- `markUploadHidden` checks the native visibility option; `profileHideControl` locates the photo-specific visibility action.
