import { BranchEditor } from "@/components/console/branch-editor";

/** Also answers /admin/branches/new. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BranchEditor key={id} id={id} />;
}
