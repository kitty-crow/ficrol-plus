# FicRol Extensions Protocol (design)

FicRol Plus! can extend the presentation of normal FicRol text using a versioned, bounded markup language which all compatible clients interpret identically.

For embedded images, the intended design stores public images in each character's normal FicRol album named `FicRolPlus`, using the existing upload workflow and limits. A chat message, comment or publication would contain a short textual reference to an uploaded image, not its binary data. Compatible clients render a safe image element in the appropriate message; ordinary clients keep the plain reference or a clickable link. Reusing an existing image requires no new upload.

Images in this album would be public independently of conversations. The composer must make this visible before uploading. The extension must not treat a public image as private, circumvent upload limits, execute arbitrary HTML or accept arbitrary external image sources.

Automated album creation, permission/visibility checks, uploads, exact reference syntax, image URL resolution and nickname formatting are unimplemented. They require confirmation of the live site's normal form and rendering contracts, with test accounts and small uploads where necessary. No server API is assumed.
