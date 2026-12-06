import { useState, type ReactNode } from "react";
import { useI18n } from "@/i18n";
import { EmptyState } from "@/components/common/page";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { HStack } from "@astryxdesign/core/HStack";
import { Pagination } from "@astryxdesign/core/Pagination";
import { Selector } from "@astryxdesign/core/Selector";
import { Table } from "@astryxdesign/core/Table";
import {
  pixel,
  useTableSortable,
  type TableColumn,
} from "@astryxdesign/core/Table";
import type { TableSortState } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";

export type Column<T> = {
  key: string;
  title: string;
  cell: (row: T) => ReactNode;
  sort?: (row: T) => string | number;
  align?: "start" | "center" | "end";
  /** Pixel width, or an Astryx column width such as `proportional(2)`. */
  width?: number | TableColumn<Record<string, unknown>>["width"];
};

export type Selection = {
  /** Row keys currently selected, across pages. */
  selected: string[];
  onChange: (selected: string[]) => void;
};

const PAGE_SIZES = [10, 25, 50, 100] as const;
const DEFAULT_PAGE_SIZE = PAGE_SIZES[0];

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  paginate = true,
  dense = false,
  minWidth = 640,
  selection,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string | number;
  paginate?: boolean;
  dense?: boolean;
  /** Keep wide tables scrollable instead of squeezing each cell. */
  minWidth?: number;
  /** Opt in to a checkbox column and page-level select all. */
  selection?: Selection;
}) {
  const { text } = useI18n();
  const [sort, setSort] = useState<TableSortState>([]);
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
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
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const [page, setPage] = useState(1);
  const current = Math.min(page, pages);
  const visible = paginate
    ? sorted.slice((current - 1) * pageSize, current * pageSize)
    : sorted;

  const selected = new Set(selection?.selected ?? []);
  const visibleKeys = visible.map((row) => String(rowKey(row)));
  const allVisibleSelected =
    visibleKeys.length > 0 && visibleKeys.every((key) => selected.has(key));

  const toggleVisible = (checked: boolean) => {
    if (!selection) return;
    const next = new Set(selected);
    for (const key of visibleKeys) {
      if (checked) next.add(key);
      else next.delete(key);
    }
    selection.onChange([...next]);
  };

  const tableColumns: TableColumn<Record<string, unknown>>[] = [
    ...(selection
      ? [
          {
            key: "__select",
            header: (
              <CheckboxInput
                label={text("全选", "Select all")}
                isLabelHidden
                value={allVisibleSelected}
                onChange={toggleVisible}
              />
            ),
            width: pixel(44),
            renderCell: (row: Record<string, unknown>) => {
              const key = String(rowKey(row as unknown as T));
              return (
                <CheckboxInput
                  label={text("选择此行", "Select row")}
                  isLabelHidden
                  value={selected.has(key)}
                  onChange={(checked) => {
                    const next = new Set(selected);
                    if (checked) next.add(key);
                    else next.delete(key);
                    selection?.onChange([...next]);
                  }}
                />
              );
            },
          } satisfies TableColumn<Record<string, unknown>>,
        ]
      : []),
    ...columns.map((column) => ({
      key: column.key,
      header: column.title,
      align: column.align,
      sortable: column.sort ? true : undefined,
      width:
        typeof column.width === "number"
          ? pixel(column.width)
          : column.width,
      renderCell: (row: Record<string, unknown>) =>
        column.cell(row as unknown as T),
    })),
  ];

  return (
    <>
      <div className="w-full overflow-x-auto">
        <div style={{ minWidth }}>
          <Table
            data={visible as unknown as Record<string, unknown>[]}
            columns={tableColumns}
            idKey={(row) => String(rowKey(row as unknown as T))}
            density={dense ? "compact" : "balanced"}
            hasHover
            textOverflow="wrap"
            plugins={{ sort: sortPlugin }}
            emptyState={
              <EmptyState title={text("没有匹配的记录", "No records found")} />
            }
          />
        </div>
      </div>
      {paginate && sorted.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Text type="supporting">
            {text(
              `共 ${sorted.length} 条记录`,
              `${sorted.length} records`,
            )}
          </Text>
          <HStack gap={2} align="center" wrap="wrap">
            <Text type="supporting">{text("每页", "Rows")}</Text>
            <Selector
              label={text("每页条数", "Rows per page")}
              isLabelHidden
              value={String(pageSize)}
              width={96}
              options={PAGE_SIZES.map((size) => ({
                value: String(size),
                label: String(size),
              }))}
              onChange={(value) => {
                if (value) {
                  setPageSize(Number(value));
                  setPage(1);
                }
              }}
            />
            <Pagination
              page={current}
              totalItems={sorted.length}
              pageSize={pageSize}
              onChange={setPage}
            />
          </HStack>
        </div>
      ) : null}
    </>
  );
}
