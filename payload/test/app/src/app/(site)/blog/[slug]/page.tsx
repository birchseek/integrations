import config from "@payload-config";
import { RichText } from "@payloadcms/richtext-lexical/react";
import { notFound } from "next/navigation";
import { getPayload } from "payload";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const payload = await getPayload({ config });
  const { docs } = await payload.find({ collection: "posts", where: { slug: { equals: slug }, _status: { equals: "published" } } });
  const post = docs[0] as { title: string; content: never } | undefined;
  if (!post) notFound();
  return (
    <article>
      <h1>{post.title}</h1>
      <RichText data={post.content} />
    </article>
  );
}
