import { useState, type ReactNode } from "react";
import { useI18n } from "@/i18n";
import { EmptyState } from "@/components/common/page";
import { Pagination } from "@astryxdesign/core/Pagination";
import { Table } from "@astryxdesign/core/Table";
import { useTableSortable } from "@astryxdesign/core/Table";
import type {
  TableColumn,
  TableSortState,
} from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";

export type Column<T> = {
  key: string;
  title: string;
  cell: (row: T) => ReactNode;
  sort?: (row: T) => string | number;
  align?: "start" | "center" | "end";
};

const PAGE_SIZE = 10;

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  paginate = true,
  dense = false,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  paginate?: boolean;
  dense?: boolean;
}) {
  const { text } = useI18n();
  const [sort, setSort] = useState<TableSortState>([]);
  const sortPlugin = useTableSortable({
    sort,
    onSortChange: setSort,
  });
  const active = sort[0];
  const activeColumn = active
    ? columns.find((column) => column.key === active.sortKey)
    : undefined;
  const sorted =
    activeColumn?.sort && active
      ? [...rows].sort((left, right) => {
          const a = activeColumn.sort!(left);
          const b = activeColumn.sort!(right);
          const result =
            typeof a === "number" && typeof b === "number"
              ? a - b
              : String(a).localeCompare(String(b));
          return active.direction === "ascending" ? result : -result;
        })
      : rows;
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const [page, setPage] = useState(1);
  const current = Math.min(page, pages);
  const visible = paginate
    ? sorted.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
    : sorted;

  const tableColumns: TableColumn<Record<string, unknown>>[] = columns.map(
    (column) => ({
      key: column.key,
      header: column.title,
      align: column.align,
      sortable: column.sort ? true : undefined,
      renderCell: (row) => column.cell(row as unknown as T),
    }),
  );

  return (
    <>
      <div className="w-full overflow-x-auto">
        <div className="min-w-[640px]">
          <Table
            data={visible as unknown as Record<string, unknown>[]}
            columns={tableColumns}
            idKey={(row) => String(rowKey(row as unknown as T))}
            density={dense ? "compact" : "balanced"}
            hasHover
            textOverflow="wrap"
            plugins={{ sort: sortPlugin }}
            emptyState={
              <EmptyState
                title={text("没有匹配的记录", "No records found")}
                description={text(
                  "添加一条记录，或尝试调整筛选条件。",
                  "Create a record or try changing your filters.",
                )}
              />
            }
          />
        </div>
      </div>
      {paginate && sorted.length > PAGE_SIZE ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Text type="supporting">
            {text(
              `共 ${sorted.length} 条记录`,
              `${sorted.length} records`,
            )}
          </Text>
          <Pagination
            page={current}
            totalItems={sorted.length}
            pageSize={PAGE_SIZE}
            onChange={setPage}
          />
        </div>
      ) : null}
    </>
  );
}
