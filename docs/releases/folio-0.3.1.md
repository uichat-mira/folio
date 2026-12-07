## Static article navigation

- Pass explicit previous and next links to `renderFolioStaticPageNav` from `@uichat-mira/folio/vite` to reuse the built-in pager with a custom article order ([#208](https://github.com/uichat-mira/folio/pull/208)).
- Existing calls still use Folio's documentation or project order. An explicit empty set omits navigation, and explicit links respect the configured site base path.
