# Preference contract

Preferences stores the three boolean display settings autoScroll, showEncryptionNotice and compactFooter. DEFAULT_PREFERENCES is the default value. normalisePreferences accepts arbitrary input, retains the provided fallback for absent or non-boolean fields, and returns a fresh object. Platform defines reading, saving and observing preferences, an optional native settings action, version and readiness notification. Platform objects do not hold credentials.
