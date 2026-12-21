# FXN compact name protocol

`names.ts` validates compact suffixes and paired text runs using the currency sign delimiter. It maps fixed-length style codes to the same safe typed formatting nodes as FXP, without requiring brackets, angle brackets or hash characters in name fields. Whole-field name editing combines styles into a single suffix. Chat can also use paired runs. `parseCombinedMarkup` combines independently valid FXP and FXN spans within the existing rendering scope.
