# Attachment wizard

`wizard.tsx` provides the visible public-image attachment flow, including a native same-origin album panel and a manual-link fallback. Public confirmation is required before handing a file to a native upload input. The native upload-form option or the new photo's exact Ocultar del perfil menu action is selected; the wizard waits for confirmation or requests manual handling instead of inserting an unconfirmed upload. A new unique photo ID is resolved without session cookies before its reference is inserted. The wizard never sends the draft.

## Public API

`AttachmentWizard` owns the attachment dialog and coordinates native album discovery, upload confirmation and reference insertion.
