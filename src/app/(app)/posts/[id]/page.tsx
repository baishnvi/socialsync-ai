import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { getPostDetail } from "@/lib/post-service";
import { PostDetailView } from "@/components/posts/post-detail-view";
import type { PostDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const session = await requireSession();
  const { id } = await params;
  try {
    const post = await getPostDetail(session.workspace.id, id);
    return { title: post.title };
  } catch {
    return { title: "Post not found" };
  }
}

export default async function PostDetailPage({ params }: Params) {
  const session = await requireSession();
  const { id } = await params;

  let post;
  try {
    post = await getPostDetail(session.workspace.id, id);
  } catch {
    notFound();
  }

  const serialised = JSON.parse(JSON.stringify(post)) as PostDTO;

  return <PostDetailView initialPost={serialised} />;
}
