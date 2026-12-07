---
title: FolioArticleReader
description: 在自有路由中复用 Folio 文章布局、目录与正文。
type: doc
collection: 参考
section: API
order: 65
---

# FolioArticleReader

这是开发版接口，尚未随 0.2.0 发布。它和 FolioApp 使用同一个文章阅读器，不要求接管你的网站路由。

~~~tsx
import { FolioArticleReader, FolioPageNav } from "@uichat-mira/folio";

<FolioArticleReader
  doc={doc}
  metadata={<MyArticleByline authors={authors} />}
  footer={<FolioPageNav previous={previous} next={next} />}
/>;
~~~

不传 `metadata` 时显示 Folio 原生署名，传 `null` 时隐藏。`beforeTitle` 用于标签，`footer` 用于站点作者介绍或分页；传入子节点时只替换 Markdown 正文。预设的移动目录和桌面大纲使用 `doc.headings`；没有标题时不渲染目录。可用 `mobileTocTitle`、`desktopTocTitle` 修改目录导航区的标题，折叠按钮仍为「本页目录」。

静态站通过 `@uichat-mira/folio/vite` 的 `renderFolioStaticArticleReader(doc, options)` 复用结构。站点定制内容可传 `beforeTitleHtml`、`metadataHtml`、`markdownHtml`、`footerHtml`，只应使用构建时生成的可信 HTML。传空字符串隐藏默认署名；不要传入未审核的内容。
