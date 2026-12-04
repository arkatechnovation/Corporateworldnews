import { notFound } from "next/navigation";
import { ArticleStudio } from "@/components/admin/article-studio";

export default async function EditArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = Number((await params).id);
  if (!Number.isFinite(id)) notFound();
  return <ArticleStudio articleId={id} />;
}
