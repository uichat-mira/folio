## Document reading and navigation

- [#212](https://github.com/uichat-mira/folio/pull/212): static documentation navigation accepts a consumer-provided tree, so React and JavaScript-free output can use the same section order and links. Existing callers keep the default tree.
- [#213](https://github.com/uichat-mira/folio/pull/213): wrap a document shell in `.folio-docs-container` to switch layouts by the container's available width. The existing viewport behavior remains the default. If a resize hides an open mobile outline, Folio closes it and restores body scrolling.
