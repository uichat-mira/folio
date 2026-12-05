# Folio 0.3.0

- [#202](https://github.com/uichat-mira/folio/pull/202): the collapsed article outline bar spans its container on narrow screens. The article text, expanded outline, and desktop layout keep their existing widths.
- [#204](https://github.com/uichat-mira/folio/pull/204): use `FolioArticleReader` from `@uichat-mira/folio` and `renderFolioStaticArticleReader` from `@uichat-mira/folio/vite` to share the React and static article layouts. Consumer sites can supply author credit and footer content without copying the reader.

```sh
npm install @uichat-mira/folio@0.3.0
```

The default author credit and existing entry points are retained. This release does not include the separate Markdown deployment subpath work in [#203](https://github.com/uichat-mira/folio/pull/203).
