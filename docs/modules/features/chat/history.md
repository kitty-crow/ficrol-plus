# History transitions

MessageId is either the message's DOM id or the element identity. HistoryState describes previous and current message identities, conversation replacement and initial load. classifyHistory returns HistoryChange flags for a new conversation, first messages, appended and prepended content. scrollAction returns the ScrollAction category bottom, anchor, restore or none using the follow preference and previous pinned state. These calculations are independent of browser layout APIs.
