import { normalizeRoutePath } from "./paths";
import type { FolioEntryTagLink } from "./entry-list";
import { buildFolioArticleArchiveIndex } from "./article-archive";
import type {
  FolioArticleArchiveGroup,
  FolioArticleArchiveIndex,
} from "./article-archive";
import {
  folioCollectionIndexes,
  normalizeFolioCollectionPath,
  selectFolioCollectionDocs,
  type FolioCollectionIndex,
} from "./collection-index";
import type {
  FolioArticleArchiveConfig,
  FolioConfig,
  FolioDoc,
} from "../types";

export type FolioArticleArchiveCollection = {
  collection: FolioCollectionIndex;
  archive: true | FolioArticleArchiveConfig;
  index: FolioArticleArchiveIndex;
};

export type FolioArticleArchiveRoute = {
  path: string;
  collection: FolioCollectionIndex;
  group: FolioArticleArchiveGroup;
};

export type FolioArticleArchiveModel = {
  collections: FolioArticleArchiveCollection[];
  byCollection: ReadonlyMap<string, FolioArticleArchiveCollection>;
  routes: FolioArticleArchiveRoute[];
  tagsByDoc: ReadonlyMap<string, readonly FolioEntryTagLink[]>;
};

/**
 * A category/tag archive URL inside one configured collection path. The Core
 * group `slug` is URL-safe by contract; `segment` stays decoded so the static
 * writer creates the same path a browser requests after percent-decoding.
 */
export function folioArticleArchiveRoutePath(
  collectionPath: string,
  kind: FolioArticleArchiveGroup["kind"],
  slug: string,
): string {
  return `${normalizeRoutePath(collectionPath)}/${kind}/${slug}`;
}

function archiveConfigFor(
  config: FolioConfig,
  collectionPath: string,
): true | FolioArticleArchiveConfig | undefined {
  const configured = (config.collections ?? []).find(
    (collection) =>
      normalizeFolioCollectionPath(collection.path) === collectionPath,
  );
  const archive = configured?.archive;
  return archive ? archive : undefined;
}

/**
 * Build every opted-in archive page and the per-document tag links used by the
 * collection index and article metadata.
 *
 * React and static builds must reject the same archive collisions before rendering.
 */
export function buildFolioArticleArchiveModel(
  docs: readonly FolioDoc[],
  config: FolioConfig,
): FolioArticleArchiveModel {
  const collections = folioCollectionIndexes(config);
  const owners = new Map<string, string>();

  // Existing duplicate-route handling belongs to the static writer; here we
  // only need to know which non-archive surfaces already own a route so an
  // archive page can never shadow them.
  const remember = (path: string, owner: string): void => {
    const normalized = normalizeRoutePath(path);
    if (!owners.has(normalized)) owners.set(normalized, owner);
  };

  const claimArchive = (path: string, owner: string): string => {
    const normalized = normalizeRoutePath(path);
    const previous = owners.get(normalized);
    if (previous) {
      throw new Error(
        "folio article archive route conflict: " +
          JSON.stringify(normalized) +
          " (" +
          owner +
          ") conflicts with " +
          previous,
      );
    }
    owners.set(normalized, owner);
    return normalized;
  };

  remember("/", "site home");
  for (const collection of collections) {
    remember(collection.path, `collection index ${JSON.stringify(collection.title)}`);
  }
  for (const doc of docs) {
    remember(doc.path, `document ${JSON.stringify(doc.title)}`);
  }

  const archiveCollections: FolioArticleArchiveCollection[] = [];
  const byCollection = new Map<string, FolioArticleArchiveCollection>();
  const routes: FolioArticleArchiveRoute[] = [];
  const tagsByDoc = new Map<string, FolioEntryTagLink[]>();

  for (const collection of collections) {
    const archive = archiveConfigFor(config, collection.path);
    if (!archive) continue;

    const index = buildFolioArticleArchiveIndex(
      selectFolioCollectionDocs(docs, collection.path),
      archive,
    );
    const entry: FolioArticleArchiveCollection = { collection, archive, index };
    archiveCollections.push(entry);
    byCollection.set(collection.path, entry);

    for (const group of [...index.categories, ...index.tags]) {
      const path = claimArchive(
        folioArticleArchiveRoutePath(collection.path, group.kind, group.slug),
        `${group.kind} archive ${JSON.stringify(group.title)} of ${JSON.stringify(collection.title)}`,
      );
      routes.push({ path, collection, group });

      if (group.kind !== "tag") continue;
      for (const doc of group.docs) {
        const links = tagsByDoc.get(doc.path) ?? [];
        links.push({ label: group.title, href: path });
        tagsByDoc.set(doc.path, links);
      }
    }
  }

  return {
    collections: archiveCollections,
    byCollection,
    routes,
    tagsByDoc,
  };
}
