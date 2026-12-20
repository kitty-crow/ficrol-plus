# JSON decoding

The module `src/core/json.ts` decodes stored preferences, cached footer links and package manifests into concrete JSON values.

## Public API

`JsonValue` describes JSON primitives, arrays and objects. `JsonObject` maps string keys to JSON values. `decodeJSON(source)` parses a string and returns a `JsonValue`, throwing `SyntaxError` for invalid syntax or nesting beyond 128 levels. `jsonObject(value)` returns an object or null. `jsonField(value, key)` returns an own property or null. `jsonArray(value)` returns an array or an empty array.

The decoder performs no storage, network or DOM operations. Duplicate object keys retain their last value. Numeric values use JavaScript number precision.
