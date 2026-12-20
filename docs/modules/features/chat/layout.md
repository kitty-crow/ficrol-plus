# Chat layout

ChatElements groups history, panel, card body and composer elements. layoutChat measures the visual viewport, existing bottom navigation and composer area, then sets the history CSS height. It may adjust outer scrolling on initial display or a changed layout, and returns a layout key for the next comparison. It assumes the existing panel has been configured with the chat stylesheet.
