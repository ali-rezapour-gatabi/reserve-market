"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { toFa } from "@/lib/jalali";
import { Input } from "./ui/input";

export type SortDir = "asc" | "desc";

export type DataTableColumn<TData> = {
  key: string;
  header: React.ReactNode;
  accessor?: (row: TData) => string | number | null | undefined;
  cell?: (row: TData) => React.ReactNode;
  sortable?: boolean;
  align?: "start" | "center" | "end";
  className?: string;
  headerClassName?: string;
  mobileSpan?: "full" | "half";
};

type DataTableProps<TData> = {
  columns: DataTableColumn<TData>[];
  data: TData[];
  getRowId: (row: TData, index: number) => string | number;
  initialSort?: { key: string; dir: SortDir };
  searchPlaceholder?: string;
  emptyMessage?: string;
  pageSize?: number;
  enableSearch?: boolean;
  toolbar?: React.ReactNode;
  compactWhenEmpty?: boolean;
  onRowClick?: (row: TData) => void;
  getRowClassName?: (row: TData) => string | undefined;
};

function alignClass(align?: "start" | "center" | "end") {
  if (align === "center") return "text-center";
  if (align === "end") return "text-end";
  return "text-start";
}

function compareValues(
  a: string | number | null | undefined,
  b: string | number | null | undefined,
) {
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;

  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }

  return String(a).localeCompare(String(b), "fa");
}

export function DataTable<TData>({
  columns,
  data,
  getRowId,
  initialSort,
  searchPlaceholder = "جستجو...",
  emptyMessage = "موردی برای نمایش وجود ندارد.",
  pageSize = 10,
  enableSearch = true,
  toolbar,
  compactWhenEmpty = false,
  onRowClick,
  getRowClassName,
}: DataTableProps<TData>) {
  const [sortKey, setSortKey] = React.useState<string | null>(
    initialSort?.key ?? null,
  );
  const [sortDir, setSortDir] = React.useState<SortDir>(
    initialSort?.dir ?? "asc",
  );
  const [query, setQuery] = React.useState("");
  const [page, setPage] = React.useState(0);

  const columnMap = React.useMemo(() => {
    const map = new Map<string, DataTableColumn<TData>>();
    for (const column of columns) {
      map.set(column.key, column);
    }
    return map;
  }, [columns]);

  const searched = React.useMemo(() => {
    const needle = query.trim().toLowerCase();

    if (!needle) {
      return data;
    }

    return data.filter((row) =>
      columns.some((column) => {
        if (!column.accessor) return false;
        const value = column.accessor(row);
        return String(value ?? "")
          .toLowerCase()
          .includes(needle);
      }),
    );
  }, [data, columns, query]);

  const sorted = React.useMemo(() => {
    if (!sortKey) return searched;

    const column = columnMap.get(sortKey);

    if (!column?.accessor) return searched;

    const accessor = column.accessor;
    const factor = sortDir === "asc" ? 1 : -1;

    return [...searched].sort(
      (rowA, rowB) => compareValues(accessor(rowA), accessor(rowB)) * factor,
    );
  }, [searched, sortKey, sortDir, columnMap]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const start = safePage * pageSize;
  const paged = sorted.slice(start, start + pageSize);

  const handleSort = (key: string) => {
    setPage(0);

    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }

    setSortKey(key);
    setSortDir("asc");
  };

  return (
    <div className="min-w-0 w-full space-y-4 sm:space-y-5">
      {(enableSearch || toolbar) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {enableSearch && (
            <Input
              value={query}
              onChange={(event) => {
                setPage(0);
                setQuery(event.target.value);
              }}
              placeholder={searchPlaceholder}
              dir="rtl"
              className="h-11 w-full min-w-0 flex-1 border border-border/70 bg-background px-3 text-base transition-[color,box-shadow,background-color] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 sm:max-w-md md:text-sm lg:h-12"
            />
          )}
          {toolbar && <div className="flex shrink-0 items-center gap-2">{toolbar}</div>}
        </div>
      )}

      {compactWhenEmpty && sorted.length === 0 ? (
        <p className="rounded-2xl border border-dashed bg-card px-4 py-5 text-center text-sm text-muted-foreground">
          {query ? "نتیجه‌ای پیدا نشد." : emptyMessage}
        </p>
      ) : (
        <>
          <div className="flex items-center gap-2 md:hidden">
            <select
              value={sortKey ?? ""}
              onChange={(event) => {
                setPage(0);
                setSortKey(event.target.value || null);
              }}
              aria-label="مرتب‌سازی"
              className="h-11 min-w-0 flex-1 rounded-lg border border-border/70 bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 md:text-sm"
            >
              <option value="">مرتب‌سازی پیش‌فرض</option>
              {columns
                .filter(
                  (column) => column.accessor && column.sortable !== false,
                )
                .map((column) => (
                  <option key={column.key} value={column.key}>
                    {typeof column.header === "string"
                      ? column.header
                      : column.key}
                  </option>
                ))}
            </select>
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              onClick={() =>
                setSortDir((previous) => (previous === "asc" ? "desc" : "asc"))
              }
              disabled={!sortKey}
              aria-label={
                sortDir === "asc" ? "مرتب‌سازی نزولی" : "مرتب‌سازی صعودی"
              }
            >
              {sortDir === "asc" ? (
                <ArrowUp className="size-4" />
              ) : (
                <ArrowDown className="size-4" />
              )}
            </Button>
          </div>

          <div className="space-y-3 md:hidden">
            {paged.length === 0 ? (
              <div className="rounded-2xl border border-border/70 bg-card p-6 text-center text-sm text-muted-foreground shadow-sm">
                {emptyMessage}
              </div>
            ) : (
              paged.map((row, index) => {
                const rowId = getRowId(row, start + index);
                const actions = columnMap.get("actions");

                return (
                  <article
                    key={rowId}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              onRowClick(row);
                            }
                          }
                        : undefined
                    }
                    tabIndex={onRowClick ? 0 : undefined}
                    role={onRowClick ? "button" : undefined}
                    className={cn(
                      "rounded-2xl border border-border/70 bg-card p-4 shadow-sm shadow-foreground/[0.02]",
                      onRowClick &&
                        "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      getRowClassName?.(row),
                    )}
                  >
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-3">
                      {columns
                        .filter((column) => column.key !== "actions")
                        .map((column, columnIndex) => (
                          <div
                            key={column.key}
                            className={cn(
                              "min-w-0",
                              (column.mobileSpan === "full" ||
                                columnIndex === 0) &&
                                "col-span-2",
                            )}
                          >
                            <dt className="text-[10px] text-muted-foreground">
                              {column.header}
                            </dt>
                            <dd
                              className={cn(
                                "mt-1 text-sm leading-6",
                                alignClass(column.align),
                              )}
                            >
                              {column.cell
                                ? column.cell(row)
                                : String(column.accessor?.(row) ?? "")}
                            </dd>
                          </div>
                        ))}
                    </dl>

                    {actions ? (
                      <div className="mt-3 border-t border-border/70 pt-3">
                        {actions.cell ? actions.cell(row) : null}
                      </div>
                    ) : null}
                  </article>
                );
              })
            )}
          </div>

          <div className="hidden overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm shadow-foreground/[0.02] md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  {columns.map((column) => {
                    const sortable =
                      column.sortable !== false && column.accessor;

                    return (
                      <TableHead
                        key={column.key}
                        className={cn(
                          alignClass(column.align),
                          column.headerClassName,
                        )}
                      >
                        {sortable ? (
                          <button
                            type="button"
                            onClick={() => handleSort(column.key)}
                            className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground transition-colors hover:text-primary"
                          >
                            {column.header}
                            {sortKey === column.key && sortDir === "asc" ? (
                              <ArrowUp className="size-3.5" />
                            ) : sortKey === column.key && sortDir === "desc" ? (
                              <ArrowDown className="size-3.5" />
                            ) : (
                              <ArrowUpDown className="size-3.5 opacity-50" />
                            )}
                          </button>
                        ) : (
                          column.header
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>
              <TableBody>
                {paged.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={columns.length}
                      className="h-24 text-center text-muted-foreground"
                    >
                      {emptyMessage}
                    </TableCell>
                  </TableRow>
                ) : (
                  paged.map((row, index) => (
                    <TableRow
                      key={getRowId(row, start + index)}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      onKeyDown={
                        onRowClick
                          ? (event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                onRowClick(row);
                              }
                            }
                          : undefined
                      }
                      tabIndex={onRowClick ? 0 : undefined}
                      className={cn(
                        onRowClick &&
                          "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        getRowClassName?.(row),
                      )}
                    >
                      {columns.map((column) => (
                        <TableCell
                          key={column.key}
                          className={cn(
                            alignClass(column.align),
                            column.className,
                          )}
                        >
                          {column.cell
                            ? column.cell(row)
                            : String(column.accessor?.(row) ?? "")}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              نمایش {toFa(paged.length)} از {toFa(sorted.length)} ردیف
            </p>

            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">
                  صفحه {toFa(safePage + 1)} از {toFa(totalPages)}
                </span>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  onClick={() => setPage((prev) => Math.max(0, prev - 1))}
                  disabled={safePage === 0}
                  aria-label="صفحه قبل"
                >
                  <ChevronRight className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  onClick={() =>
                    setPage((prev) => Math.min(totalPages - 1, prev + 1))
                  }
                  disabled={safePage >= totalPages - 1}
                  aria-label="صفحه بعد"
                >
                  <ChevronLeft className="size-4" />
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
