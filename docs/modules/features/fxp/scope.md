# Formatting availability

`PUBLICATION_FORMATTING` is the build-time policy controlling broad text formatting. It is false in distributed builds; the generic implementation is retained but unavailable through publication controls or display rendering. It is not a user preference.

`isNicknameEditor` recognises explicit display-name input names, not login handles or general text fields. Chat eligibility is additionally checked against the native composer by the shared composer runtime. Both WebExtension and WebKit use the same policy.
