import { Badge } from "@deutschai/ui/badge";

/** Where an item is in the review workflow. */
export function StatusBadge({
  status,
  submittedAt,
}: {
  status: string;
  submittedAt?: string | null;
}) {
  if (status === "draft" && submittedAt)
    return <Badge className="bg-warning text-warning-foreground">Awaiting review</Badge>;
  if (status === "draft") return <Badge variant="outline">Draft</Badge>;
  if (status === "published")
    return <Badge className="bg-success text-success-foreground">Published</Badge>;
  return <Badge variant="secondary">Archived</Badge>;
}
