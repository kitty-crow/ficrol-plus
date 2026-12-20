# Login autocomplete

installAutofill annotates login forms with standard username and current-password autocomplete values if exactly one candidate of each type exists. Registration and recovery forms are excluded. It watches newly inserted forms and returns a function that disconnects the observer. It does not read field values.
