import Link from "next/link";

import { Button } from "@/components/ui/button";
import { withPage, type SearchParams } from "@/lib/logging/query";

export function Pagination({
  pathname,
  params,
  page,
  pageSize,
  total,
}: {
  pathname: string;
  params: SearchParams;
  page: number;
  pageSize: number;
  total: number;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 text-sm text-slate">
      <p>
        {from}–{to} of {total}
      </p>
      <div className="flex gap-2">
        {page > 1 ? (
          <Button asChild size="sm" variant="outline">
            <Link href={withPage(pathname, params, page - 1)}>Previous</Link>
          </Button>
        ) : (
          <Button disabled size="sm" type="button" variant="outline">
            Previous
          </Button>
        )}
        {page < pages ? (
          <Button asChild size="sm" variant="outline">
            <Link href={withPage(pathname, params, page + 1)}>Next</Link>
          </Button>
        ) : (
          <Button disabled size="sm" type="button" variant="outline">
            Next
          </Button>
        )}
      </div>
    </div>
  );
}
