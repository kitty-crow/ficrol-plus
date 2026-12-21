# Attachment wizard

`wizard.tsx` presents a file selector and upload button, with a secondary existing-public-link option. A bounded state machine uses the current character's native publisher to create or reuse the FicRolPlus album with owner-only post privacy. It verifies the saved album, exact uploaded photo and profile hiding. It then confirms anonymous access to the direct CDN image before inserting the new reference. The original destination message is not sent. Failure stops automatic insertion; a partially saved image may remain in FicRol.
