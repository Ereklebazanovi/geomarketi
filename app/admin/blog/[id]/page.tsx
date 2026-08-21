import BlogForm from "@/components/admin/BlogForm";

export default async function EditBlogPostPage({ params }: PageProps<"/admin/blog/[id]">) {
  const { id } = await params;
  return <BlogForm postId={id} />;
}
