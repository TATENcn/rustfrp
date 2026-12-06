import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@astryxdesign/core/Toast";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { IconButton } from "@astryxdesign/core/IconButton";
import { TextInput } from "@astryxdesign/core/TextInput";
import { apiDelete, apiGet, apiPost, apiPut } from "@/api/client";
import type { FrpsProfile, LocalProxy, LocalVisitor } from "@/api/types";
import {
  command,
  data,
  useAction,
  useBindings,
  useProfiles,
} from "@/hooks/api";
import { useI18n } from "@/i18n";
import {
  defaultProfile,
  defaultProxy,
  defaultVisitor,
  mappedAddresses,
  type Entity,
  type EntityKind,
} from "@/lib/entities";
import { AppIcon } from "@/components/icon/AppIcon";
import { DataTable, type Column } from "@/components/common/data-table";
import {
  Choice,
  ErrorState,
  Page,
  PageLoading,
} from "@/components/common/page";
import { DeleteDialog, EditorDialog } from "@/components/common/dialogs";
import { ResourceEditor } from "./editor";
import { BatchDialog } from "./batch";

export default function Resources({ kind }: { kind: EntityKind }) {
  const { t, text } = useI18n(),
    navigate = useNavigate(),
    location = useLocation();
  const showToast = useToast();
  const query = useQuery({
    queryKey: [kind],
    queryFn: () => data(apiGet<Entity[]>(`/${kind}`)),
  });
  const profiles = useProfiles(),
    bindings = useBindings();
  const [search, setSearch] = useState(""),
    [protocol, setProtocol] = useState("all"),
    [editing, setEditing] = useState<Entity | null>(null),
    [deleting, setDeleting] = useState<Entity | null>(null),
    [batch, setBatch] = useState(false),
    [selected, setSelected] = useState<string[]>([]),
    [selecting, setSelecting] = useState(false),
    [bulkDeleting, setBulkDeleting] = useState(false);
  const singular =
    kind === "profiles" ? "profile" : kind === "proxies" ? "proxy" : "visitor";
  const defaults = () =>
    kind === "profiles"
      ? defaultProfile()
      : kind === "proxies"
        ? defaultProxy()
        : defaultVisitor();
  const route = location.pathname.split("/")[2];
  const entity =
    editing ??
    (route === "new"
      ? defaults()
      : route
        ? query.data?.find((row) => row.id === Number(route))
        : null);
  const close = () => {
    setEditing(null);
    if (route) navigate(`/${kind}`);
  };
  const save = useAction(
    (value: Entity) =>
      data(
        value.id
          ? apiPut(`/${kind}/${value.id}`, value)
          : apiPost(`/${kind}`, value),
      ),
    text("保存成功", "Saved"),
    close,
  );
  const remove = useAction(
    (value: Entity) => command(apiDelete(`/${kind}/${value.id}`)),
    text("删除成功", "Deleted"),
    (value) => {
      setDeleting(null);
      setSelected((old) =>
        old.filter((key) => key !== String(value.id)),
      );
    },
  );
  const bulkRemove = useAction(
    async () => {
      for (const key of selected) await command(apiDelete(`/${kind}/${key}`));
    },
    text(`已删除 ${selected.length} 项`, `Deleted ${selected.length}`),
    () => {
      setBulkDeleting(false);
      setSelected([]);
      setSelecting(false);
    },
  );
  const getProtocol = (row: Entity) =>
    "transport_protocol" in row
      ? row.transport_protocol
      : "proxy_type" in row
        ? row.proxy_type
        : row.visitor_type;
  const rows = (query.data ?? []).filter(
    (row) =>
      (protocol === "all" || getProtocol(row) === protocol) &&
      [
        row.name,
        "server_addr" in row ? row.server_addr : "",
        "local_ip" in row ? row.local_ip : "",
        "server_name" in row ? row.server_name : "",
      ].some((value) => value.toLowerCase().includes(search.toLowerCase())),
  );
  const columns: Column<Entity>[] = [
    {
      key: "name",
      title: t("common.name"),
      sort: (row) => row.name,
      cell: (row) => <span className="font-medium">{row.name}</span>,
    },
    {
      key: "protocol",
      title: text("协议", "Protocol"),
      cell: (row) => (
        <Badge label={getProtocol(row).toUpperCase()} variant="neutral" />
      ),
    },
  ];
  if (kind === "profiles")
    columns.push(
      {
        key: "endpoint",
        title: text("服务器地址", "Server address"),
        cell: (row) => (
          <code className="text-sm">
            {(row as FrpsProfile).server_addr}:
            {(row as FrpsProfile).server_port}
          </code>
        ),
      },
      {
        key: "tls",
        title: "TLS",
        cell: (row) => (
          <Badge
            variant="neutral"
            label={
              (row as FrpsProfile).tls_enable
                ? text("已启用", "Enabled")
                : text("未启用", "Disabled")
            }
          />
        ),
      },
    );
  if (kind === "proxies")
    columns.push(
      {
        key: "local",
        title: text("本地地址", "Local address"),
        cell: (row) => (
          <code className="text-sm">
            {(row as LocalProxy).local_ip}:{(row as LocalProxy).local_port}
          </code>
        ),
      },
      {
        key: "remote",
        title: t("proxy.remotePort"),
        cell: (row) => (
          <span className="font-mono text-sm">
            {(row as LocalProxy).remote_port ?? "—"}
          </span>
        ),
      },
      {
        key: "security",
        title: text("安全选项", "Security"),
        cell: (row) => (
          <HStack gap={1} wrap="wrap">
            {(row as LocalProxy).use_encryption && (
              <Badge variant="neutral" label={t("proxy.encryption")} />
            )}
            {(row as LocalProxy).use_compression && (
              <Badge variant="neutral" label={t("proxy.compression")} />
            )}
            {!(row as LocalProxy).use_encryption &&
              !(row as LocalProxy).use_compression &&
              "—"}
          </HStack>
        ),
      },
      {
        key: "mapped",
        title: text("映射地址", "Mapped address"),
        cell: (row) => (
          <IconButton
            variant="ghost"
            size="sm"
            label={text("复制地址", "Copy addresses")}
            tooltip={text("复制地址", "Copy addresses")}
            icon={<AppIcon name="copy" />}
            onClick={async () => {
              const addresses = mappedAddresses(
                row as LocalProxy,
                profiles.data ?? [],
                bindings.data ?? [],
              );
              if (!addresses.length)
                return showToast({
                  body: t("proxy.noMappedAddress"),
                  type: "error",
                });
              try {
                await navigator.clipboard.writeText(addresses.join("\n"));
                showToast({
                  body: t("proxy.copySuccess", { count: addresses.length }),
                });
              } catch {
                showToast({ body: t("proxy.copyFailed"), type: "error" });
              }
            }}
          />
        ),
      },
    );
  if (kind === "visitors")
    columns.push(
      {
        key: "server",
        title: text("服务名称", "Server name"),
        cell: (row) => (row as LocalVisitor).server_name,
      },
      {
        key: "bind",
        title: text("绑定地址", "Bind address"),
        cell: (row) => (
          <code className="text-sm">
            {(row as LocalVisitor).bind_addr}:{(row as LocalVisitor).bind_port}
          </code>
        ),
      },
      {
        key: "profile",
        title: text("服务器", "Profile"),
        cell: (row) =>
          profiles.data?.find((p) => p.id === (row as LocalVisitor).profile_id)
            ?.name ?? `#${(row as LocalVisitor).profile_id}`,
      },
      {
        key: "enabled",
        title: text("状态", "Status"),
        cell: (row) => (
          <Badge
            variant="neutral"
            label={
              (row as LocalVisitor).enabled
                ? t("common.enabled")
                : t("common.disabled")
            }
          />
        ),
      },
    );
  if (!selecting)
    columns.push({
      key: "actions",
      title: t("common.actions"),
      align: "end",
      cell: (row) => (
        <HStack gap={1} justify="end">
          <Button
            variant="ghost"
            size="sm"
            label={t("common.edit")}
            onClick={() => setEditing(row)}
          />
          <Button
            variant="ghost"
            size="sm"
            label={t("common.delete")}
            onClick={() => setDeleting(row)}
          />
        </HStack>
      ),
    });
  const protocols = [
    ...new Set((query.data ?? []).map(getProtocol)),
  ].sort();
  return (
    <Page
      title={t(`nav.${kind}`)}
      actions={
        <>
          {selecting && selected.length > 0 && (
            <Button
              variant="destructive"
              label={text(
                `批量删除（${selected.length}）`,
                `Delete ${selected.length}`,
              )}
              icon={<AppIcon name="trash" />}
              onClick={() => setBulkDeleting(true)}
            />
          )}
          {kind === "proxies" && (
            <Button
              variant="secondary"
              label={t("proxy.batchCreate")}
              icon={<AppIcon name="downloads" />}
              onClick={() => setBatch(true)}
            />
          )}
          <Button
            variant="primary"
            label={t(`${singular}.create`)}
            icon={<AppIcon name="plus" />}
            onClick={() => setEditing(defaults())}
          />
        </>
      }
    >
      <ErrorState
        error={
          query.error ||
          profiles.error ||
          (kind === "proxies" && bindings.error)
        }
        retry={() => {
          void query.refetch();
          void profiles.refetch();
          void bindings.refetch();
        }}
      />
      <HStack gap={3} wrap="wrap" align="end">
        <TextInput
          label={t("common.search")}
          isLabelHidden
          type="search"
          width={288}
          startIcon={<AppIcon name="search" />}
          placeholder={text("搜索名称或地址…", "Search by name or address…")}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setSelected([]);
          }}
        />
        <Choice
          label={text("协议筛选", "Filter protocol")}
          value={protocol}
          onChange={(value) => {
            setProtocol(value);
            setSelected([]);
          }}
          width={144}
          options={[
            { value: "all", label: text("所有协议", "All protocols") },
            ...protocols.map((value) => ({
              value,
              label: value.toUpperCase(),
            })),
          ]}
        />
        <Button
          variant={selecting ? "primary" : "secondary"}
          label={selecting ? text("完成", "Done") : text("多选", "Select")}
          icon={<AppIcon name="check" />}
          onClick={() => {
            if (selecting) setSelected([]);
            setSelecting(!selecting);
          }}
        />
        {(search || protocol !== "all") && (
          <Button
            variant="ghost"
            size="sm"
            label={text("重置", "Reset")}
            icon={<AppIcon name="close" />}
            onClick={() => {
              setSearch("");
              setProtocol("all");
            }}
          />
        )}
      </HStack>
      {query.isPending ? (
        <PageLoading />
      ) : (
        <DataTable
          key={search + protocol}
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id!}
          selection={
            selecting ? { selected, onChange: setSelected } : undefined
          }
        />
      )}
      {route && route !== "new" && !query.isPending && !entity && (
        <ErrorState error={new Error(text("记录不存在", "Record not found"))} />
      )}
      <EditorDialog
        open={!!entity}
        title={t(`${singular}.${entity?.id ? "edit" : "create"}`)}
        description=""
        onClose={close}
        busy={save.isPending}
      >
        {entity && (
          <ResourceEditor
            key={`${kind}-${entity.id ?? "new"}`}
            kind={kind}
            initial={entity}
            onSave={save.mutate}
            onCancel={close}
            busy={save.isPending}
          />
        )}
      </EditorDialog>
      <DeleteDialog
        open={!!deleting}
        title={t(`${singular}.delete`)}
        description={t(`${singular}.deleteConfirm`, {
          name: deleting?.name ?? "",
        })}
        busy={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
      />
      <DeleteDialog
        open={bulkDeleting}
        title={text("批量删除", "Delete selected")}
        description={text(
          `确定删除选中的 ${selected.length} 项吗？此操作不可撤销。`,
          `Delete ${selected.length} selected item${selected.length > 1 ? "s" : ""}? This cannot be undone.`,
        )}
        busy={bulkRemove.isPending}
        onClose={() => setBulkDeleting(false)}
        onConfirm={() => bulkRemove.mutate()}
      />
      {batch && (
        <BatchDialog
          existing={(query.data ?? []) as LocalProxy[]}
          onClose={() => setBatch(false)}
        />
      )}
    </Page>
  );
}
