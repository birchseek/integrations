import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Article } from "@birchseek/receiver";
import { copyImages, type RemoteImage } from "@birchseek/receiver/images";
import type { Core } from "@strapi/strapi";

export type MediaFile = Record<string, unknown> & { id: number; url: string };

/** Copies the images of an article into the media library. `files` has them by their new address. */
export async function copyToLibrary(strapi: Core.Strapi, article: Article) {
  const files = new Map<string, MediaFile>();
  const base = strapi.config.get<string>("server.absoluteUrl") ?? "";
  const copy = await copyImages(article, async (image) => {
    try {
      const file = (await findFile(strapi, image.key)) ?? (await upload(strapi, image));
      if (!file) return null;
      // The rich text editors of Strapi write full addresses too.
      const url = file.url.startsWith("/") ? base + file.url : file.url;
      files.set(url, { ...file, url });
      return url;
    } catch (error) {
      strapi.log.warn(`BirchSeek: could not copy ${image.url}: ${(error as Error).message}`);
      return null;
    }
  });
  return { article: copy, files };
}

/** The name of a file is its hash, so an update finds the copy of the first delivery. */
const findFile = (strapi: Core.Strapi, key: string) =>
  strapi.db
    .query("plugin::upload.file")
    .findOne({ where: { name: { $startsWith: `${key}.` } } }) as Promise<MediaFile | null>;

async function upload(strapi: Core.Strapi, image: RemoteImage): Promise<MediaFile | null> {
  const file = await image.load();
  if (!file) return null;
  const name = `${image.key}.${file.extension}`;
  const folder = await mkdtemp(join(tmpdir(), "birchseek-"));
  try {
    const filepath = join(folder, name);
    await writeFile(filepath, file.bytes);
    const [saved] = await strapi
      .plugin("upload")
      .service("upload")
      .upload({
        data: { fileInfo: { name, alternativeText: image.alt } },
        files: { filepath, originalFilename: name, mimetype: file.mime, size: file.bytes.length },
      });
    return saved as MediaFile;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}
