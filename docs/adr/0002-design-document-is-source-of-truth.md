# The Design document is the source of truth; Fabric.js is only a view

A **Design** is stored as our own plain data document, and every change goes through a shared set of commands that edit that document. Fabric.js draws the document and turns pointer gestures into commands, but never owns state. We chose this because outside agents edit **Designs** on the server, where no canvas exists, and because undo/redo, saving and **Print File** rendering all need one canonical shape that is not tied to a rendering library. Validation of the document is kept minimal in the prototype.
