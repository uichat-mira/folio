## URL migration

Folio now uses extensionless URLs without a trailing slash by default. For example, `/blogs/hello` maps to `blogs/hello.html`. Use a host that resolves clean URLs, and rebuild into a clean output directory. Check redirects for existing links before switching. To retain directory output such as `blogs/hello/index.html` and URLs ending in `/`, set `trailingSlash: true`.

## Static publishing and React

- Use appearance controls independently of FolioApp and import only the styles you need.
- Render site navigation, mobile menus, sharing controls and embedded readers in static pages. Reader content stays accessible without JavaScript.
- Share entry data and linked metadata across static and React lists.
- Use the built-in search index, opt into Pagefind or provide an asynchronous search source.
- Set page-specific share images and metadata with a site logo fallback.

[Implementation and verification](https://github.com/uichat-mira/folio/pull/236)
