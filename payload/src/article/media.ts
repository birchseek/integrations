import type { Article } from "@birchseek/receiver";
import { copyImages, type RemoteImage } from "@birchseek/receiver/images";
import type { Payload, UploadCollectionSlug } from "payload";

import { collectionConfig } from "../options.ts";
import type { Upload } from "./lexical.ts";

interface MediaFile {
  id: number | string;
  url?: string | null;
}

/** Copies the images of an article into the upload collection. `files` has them by their new address. */
export async function copyToUploads(
  payload: Payload,
  article: Article,
  collection: UploadCollectionSlug,
  altField: string,
): Promise<{ article: Article; files: Map<string, Upload> }> {
  const files = new Map<string, Upload>();
  const copy = await copyImages(article, async (image) => {
    try {
      const file = (await findFile(payload, collection, image.key)) ?? (await upload(payload, collection, altField, image));
      if (!file?.url) return null;
      files.set(file.url, { relationTo: collection, id: file.id });
      return file.url;
    } catch (error) {
      payload.logger.warn({ err: error, msg: `BirchSeek: could not copy ${image.url}` });
      return null;
    }
  });
  return { article: copy, files };
}

/** The name of a file is its hash, so an update finds the copy of the first delivery. */
async function findFile(payload: Payload, collection: UploadCollectionSlug, key: string): Promise<MediaFile | undefined> {
  const { docs } = await payload.find({
    collection,
    where: { filename: { like: key } },
    limit: 1,
    depth: 0,
    pagination: false,
  });
  return docs[0] as MediaFile | undefined;
}

async function upload(
  payload: Payload,
  collection: UploadCollectionSlug,
  altField: string,
  image: RemoteImage,
): Promise<MediaFile | null> {
  const file = await image.load();
  if (!file) return null;
  const hasAlt = collectionConfig(payload, collection).flattenedFields.some(({ name }) => name === altField);
  return (await payload.create({
    collection,
    data: (hasAlt ? { [altField]: image.alt } : {}) as never,
    file: {
      data: Buffer.from(file.bytes),
      mimetype: file.mime,
      name: `${image.key}.${file.extension}`,
      size: file.bytes.length,
    },
  })) as MediaFile;
}
