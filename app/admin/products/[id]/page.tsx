import ProductForm from "@/components/admin/ProductForm";

/**
 * ფორმა კლიენტის კომპონენტია (Firestore-ის live ჩაწერები, ატვირთვა),
 * params კი Next 16-ში Promise-ია — ამიტომ id აქ, სერვერზე იშლება.
 */
export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  return <ProductForm productId={id} />;
}
