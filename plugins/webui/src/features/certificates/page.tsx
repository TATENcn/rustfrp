import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@astryxdesign/core/Toast";
import {
  applyCertificate,
  attachSource,
  bindCertificate,
  createCertdChannel,
  createCertdConfig,
  createSource,
  deleteCertdConfig,
  deleteCertificate,
  deleteSource,
  importFromPath,
  importPem,
  listCertdConfigs,
  listCertificates,
  listSources,
  promoteSource,
  runSource,
  unbindCertificate,
  updateCertificate,
  updateCertdConfig,
  updateSource,
  type CertdConfig,
  type CertdConfigInput,
  type Certificate,
  type CertificateSource,
  type CreatedSource,
  type SourceKind,
} from "@/api/certificates";
import { command, data, useAction, useProxies } from "@/hooks/api";
import { useI18n } from "@/i18n";
import { extractApiError } from "@/api/errors";
import { AppIcon } from "@/components/icon/AppIcon";
import { ActionButton } from "@/components/common/action-button";
import { DataTable, type Column } from "@/components/common/data-table";
import {
  Choice,
  EmptyState,
  ErrorState,
  Page,
  PageLoading,
} from "@/components/common/page";
import { DeleteDialog, EditorDialog } from "@/components/common/dialogs";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Selector } from "@astryxdesign/core/Selector";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { Switch } from "@astryxdesign/core/Switch";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";

/** Sort order for the status column: problems first, healthy last. */
const STATUS_ORDER: Record<Certificate["status"], number> = {
  expired: 0,
  not_yet_valid: 1,
  pending: 2,
  expiring_soon: 3,
  active: 4,
};

export default function Certificates() {
  const { t, text } = useI18n();
  const [importing, setImporting] = useState(false);
  const [deleting, setDeleting] = useState<Certificate | null>(null);
  const [channelsFor, setChannelsFor] = useState<Certificate | null>(null);
  const [editing, setEditing] = useState<Certificate | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [selecting, setSelecting] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [certdOpen, setCertdOpen] = useState(false);

  const certificates = useQuery({
    queryKey: ["certificates"],
    queryFn: () => data(listCertificates()),
  });
  // One request for every channel: the table needs to say how each certificate
  // is kept up to date, and asking per row would be a request per certificate.
  const sources = useQuery({
    queryKey: ["certificate-sources", "all"],
    queryFn: () => data(listSources()),
  });

  const remove = useAction(
    (id: number) => command(deleteCertificate(id)),
    text("证书已删除", "Certificate deleted"),
    (id) => setSelected((old) => old.filter((key) => key !== String(id))),
  );
  const bulkRemove = useAction(
    async () => {
      for (const key of selected) await command(deleteCertificate(Number(key)));
    },
    text(`已删除 ${selected.length} 项`, `Deleted ${selected.length}`),
    () => {
      setBulkDeleting(false);
      setSelected([]);
      setSelecting(false);
    },
  );
  const apply = useAction(
    (id: number) => data(applyCertificate(id)),
    text("证书已写入配置文件", "Certificate written to the configured files"),
  );
  const pull = useAction(
    async (row: Certificate) => {
      const mine = (sources.data ?? []).filter(
        (source) => source.certificate_id === row.id && source.kind !== "push",
      );
      if (!mine.length)
        throw new Error(text("没有可拉取的更新方式", "No pull channel configured"));
      for (const source of mine) await data(runSource(source.id));
    },
    text("已重新拉取", "Fetched again"),
  );
  // Bind and unbind share one dialog: the row menu offers whichever applies.
  const [binding, setBinding] = useState<Certificate | null>(null);
  const bindTarget = (row: Certificate) => setBinding(row);

  if (certificates.isLoading) return <PageLoading />;
  if (certificates.error)
    return (
      <Page title={text("证书", "Certificates")} description="">
        <ErrorState
          error={certificates.error}
          retry={() => void certificates.refetch()}
        />
      </Page>
    );

  const rows = certificates.data ?? [];
  const selectedIds = selected.filter((key) =>
    rows.some((row) => String(row.id) === key),
  );
  // Unattached channels (an older shape, or one whose certificate was deleted)
  // are surfaced in the empty state instead of being silently invisible.
  const orphans = (sources.data ?? []).filter(
    (source) => source.certificate_id === null,
  );

  const channelLabel = (kind: CertificateSource["kind"]) =>
    ({ push: text("推送", "Push"), certd: text("Certd 拉取", "Certd pull"), url: text("URL 拉取", "URL pull") })[kind];
  const updateSummary = (row: Certificate) => {
    const mine = (sources.data ?? []).filter(
      (source) => source.certificate_id === row.id,
    );
    if (!mine.length) return text("仅手动", "Manual only");
    return mine
      .map((source) => {
        const flags = [
          source.is_primary ? text("优先", "Preferred") : "",
          source.last_status === "failed" ? text("失败", "Failed") : "",
          source.enabled === false ? text("已停用", "Disabled") : "",
        ].filter(Boolean);
        return `${channelLabel(source.kind)}${flags.length ? `（${flags.join("、")}）` : ""}`;
      })
      .join("；");
  };
  const columns: Column<Certificate>[] = [
    {
      key: "domain",
      title: text("域名", "Domain"),
      sort: (row) => row.primary_domain,
      cell: (row) => (
        <HStack gap={2} align="center" wrap="nowrap">
          <Text weight="medium" className="whitespace-nowrap">
            {row.primary_domain}
          </Text>
          {row.sans.length > 1 && (
            <Badge
              variant="neutral"
              label={text(`${row.sans.length} 个域名`, `${row.sans.length} SANs`)}
            />
          )}
        </HStack>
      ),
    },
    {
      key: "note",
      title: text("备注", "Note"),
      cell: (row) =>
        row.note ? (
          <Text className="whitespace-nowrap">{row.note}</Text>
        ) : (
          <Text type="supporting">—</Text>
        ),
    },
    {
      key: "status",
      title: text("状态", "Status"),
      sort: (row) => STATUS_ORDER[row.status],
      cell: (row) => (
        <Badge
          variant={
            row.status === "active"
              ? "success"
              : row.status === "expiring_soon"
                ? "warning"
                : row.status === "pending"
                  ? "neutral"
                  : "error"
          }
          label={
            {
              active: text("可用", "Active"),
              expiring_soon: text("即将到期", "Expiring soon"),
              expired: text("已过期", "Expired"),
              not_yet_valid: text("尚未生效", "Not yet valid"),
              pending: text("待拉取", "Pending"),
            }[row.status]
          }
        />
      ),
    },
    {
      key: "expiry",
      title: text("到期时间", "Expires"),
      sort: (row) => row.not_after,
      cell: (row) =>
        row.not_after ? (
          <Text className="whitespace-nowrap">{row.not_after.slice(0, 10)}</Text>
        ) : (
          <Text type="supporting">—</Text>
        ),
    },
    {
      key: "remaining",
      title: text("剩余", "Days"),
      sort: (row) => row.days_remaining ?? Number.MAX_SAFE_INTEGER,
      cell: (row) => {
        const days = row.days_remaining;
        if (days === null)
          return <Text type="supporting">{text("待拉取", "Pending")}</Text>;
        const percent = Math.max(0, Math.min(100, (days / 90) * 100));
        const color =
          days < 0
            ? "var(--color-error)"
            : days <= 30
              ? "var(--color-warning)"
              : "var(--color-success)";
        return (
          <HStack gap={2} align="center" wrap="nowrap">
            <div
              className="h-1.5 w-10 shrink-0 overflow-hidden rounded-full"
              style={{ backgroundColor: "var(--color-background-muted)" }}
            >
              <div
                className="h-full rounded-full"
                style={{ width: `${percent}%`, backgroundColor: color }}
              />
            </div>
            <Text
              type="supporting"
              hasTabularNumbers
              className="whitespace-nowrap"
            >
              {days < 0
                ? text(`已过期 ${-days} 天`, `${-days} days ago`)
                : text(`${days} 天`, `${days} days`)}
            </Text>
          </HStack>
        );
      },
    },
    {
      key: "channels",
      title: text("更新方式", "Updates"),
      cell: (row) => <Text className="whitespace-nowrap">{updateSummary(row)}</Text>,
    },
    {
      key: "actions",
      title: "",
      // One menu keeps the table from scrolling horizontally.
      cell: (row) => (
        <MoreMenu
          label={t("common.actions")}
          items={[
            {
              label: text("编辑证书", "Edit certificate"),
              onClick: () => setEditing(row),
            },
            {
              label: text("重新拉取", "Fetch again"),
              isDisabled: !(sources.data ?? []).some(
                (source) =>
                  source.certificate_id === row.id && source.kind !== "push",
              ),
              onClick: () => pull.mutate(row),
            },
            {
              label: text("更新方式", "Channels"),
              onClick: () => setChannelsFor(row),
            },
            {
              label: text("应用到文件", "Apply to files"),
              isDisabled: row.bindings.length === 0 || !row.usable,
              onClick: () => apply.mutate(row.id),
            },
            {
              label: row.bindings.length
                ? text("解绑", "Unbind")
                : text("绑定代理", "Bind proxy"),
              onClick: () => bindTarget(row),
            },
            { type: "divider" },
            {
              label: t("common.delete"),
              variant: "destructive",
              onClick: () => setDeleting(row),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <Page
      title={text("证书", "Certificates")}
      actions={
        <>
          <Button
            variant={selecting ? "primary" : "secondary"}
            label={
              selecting ? text("完成", "Done") : text("多选", "Select")
            }
            icon={<AppIcon name="check" />}
            onClick={() => {
              if (selecting) setSelected([]);
              setSelecting(!selecting);
            }}
          />
          {selecting && selectedIds.length > 0 && (
            <Button
              variant="destructive"
              label={text(
                `批量删除（${selectedIds.length}）`,
                `Delete ${selectedIds.length}`,
              )}
              icon={<AppIcon name="trash" />}
              onClick={() => setBulkDeleting(true)}
            />
          )}
          <Button
            variant="secondary"
            label={text("Certd 配置", "Certd configs")}
            icon={<AppIcon name="certificates" />}
            onClick={() => setCertdOpen(true)}
          />
          <Button
            variant="primary"
            label={text("导入证书", "Import")}
            icon={<AppIcon name="plus" />}
            onClick={() => setImporting(true)}
          />
        </>
      }
    >
      {rows.length === 0 ? (
        <VStack gap={4}>
          <EmptyState
            title={text("还没有证书", "No certificates yet")}
          />
          {/* A channel whose first fetch failed used to leave this page looking
              untouched, which reads as "my configuration was not saved". */}
          {orphans.length > 0 && (
            <Card>
              <VStack gap={3}>
                <VStack gap={1}>
                  <Heading level={3}>
                    {text(
                      "已配置更新方式，但还没有拉到证书",
                      "A channel is configured but has not delivered a certificate",
                    )}
                  </Heading>
                  <Text type="supporting">
                    {text(
                      "证书会在首次成功推送或拉取后出现在上面。失败原因如下。",
                      "The certificate appears above once a push or fetch succeeds. Here is why it has not yet.",
                    )}
                  </Text>
                </VStack>
                {orphans.map((source) => (
                  <Card key={source.id} elevation="none">
                    <VStack gap={1}>
                      <HStack gap={2} wrap="wrap" align="center">
                        <Text weight="medium">{source.name}</Text>
                        <Badge
                          variant="neutral"
                          label={
                            {
                              push: text("推送", "Push"),
                              certd: "Certd",
                              url: "URL",
                            }[source.kind]
                          }
                        />
                        <Text type="supporting">{source.domain}</Text>
                        {source.last_status === "failed" && (
                          <Badge variant="error" label={text("失败", "Failed")} />
                        )}
                      </HStack>
                      {source.last_error && (
                        <Text type="supporting" color="primary">
                          {source.last_error}
                        </Text>
                      )}
                      {source.next_run_at && (
                        <Text type="supporting">
                          {text("下次检查", "Next check")}{" "}
                          {source.next_run_at.slice(0, 16)}
                        </Text>
                      )}
                    </VStack>
                  </Card>
                ))}
              </VStack>
            </Card>
          )}
        </VStack>
      ) : (
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(row) => row.id}
          selection={
            selecting
              ? { selected: selectedIds, onChange: setSelected }
              : undefined
          }
          dense
        />
      )}

      {certdOpen && (
        <CertdConfigsDialog onClose={() => setCertdOpen(false)} />
      )}
      {editing && (
        <CertificateEditDialog
          certificate={editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            void certificates.refetch();
            void sources.refetch();
          }}
        />
      )}

      {binding && (
        <BindDialog
          certificate={binding}
          onClose={() => setBinding(null)}
          onDone={() => {
            setBinding(null);
            void certificates.refetch();
          }}
        />
      )}

      <ImportDialog
        open={importing}
        onClose={() => {
          setImporting(false);
          void sources.refetch();
        }}
      />

      {channelsFor && (
        <ChannelsDialog
          certificate={channelsFor}
          onClose={() => {
            setChannelsFor(null);
            void sources.refetch();
          }}
        />
      )}

      <DeleteDialog
        open={deleting !== null}
        title={text("删除证书", "Delete certificate")}
        description={
          deleting
            ? text(
                `删除 ${deleting.primary_domain}？已绑定的证书必须先解绑。`,
                `Delete ${deleting.primary_domain}? Bound certificates must be unbound first.`,
              )
            : ""
        }
        busy={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting)
            remove.mutate(deleting.id, {
              onSuccess: () => setDeleting(null),
            });
        }}
      />
      <DeleteDialog
        open={bulkDeleting}
        title={text("批量删除", "Delete selected")}
        description={text(
          `确定删除选中的 ${selectedIds.length} 个证书吗？已绑定的证书必须先解绑。`,
          `Delete ${selectedIds.length} selected certificate${selectedIds.length > 1 ? "s" : ""}? Bound certificates must be unbound first.`,
        )}
        busy={bulkRemove.isPending}
        onClose={() => setBulkDeleting(false)}
        onConfirm={() => bulkRemove.mutate()}
      />
    </Page>
  );
}

/** Reusable Certd connections, independent of any certificate. */
function CertdConfigsDialog({ onClose }: { onClose: () => void }) {
  const { text } = useI18n();
  const client = useQueryClient();
  const showToast = useToast();
  const configs = useQuery({
    queryKey: ["certd-configs"],
    queryFn: () => data(listCertdConfigs()),
  });
  const sources = useQuery({
    queryKey: ["certificate-sources", "all"],
    queryFn: () => data(listSources()),
  });
  const [editing, setEditing] = useState<CertdConfig | null>(null);
  const [deleting, setDeleting] = useState<CertdConfig | null>(null);
  const [name, setName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [enabled, setEnabled] = useState(true);
  const reset = () => {
    setEditing(null);
    setName("");
    setBaseUrl("");
    setKeyId("");
    setKeySecret("");
    setEnabled(true);
  };
  const create = useMutation({
    mutationFn: (body: CertdConfigInput) => data(createCertdConfig(body)),
    onSuccess: async () => {
      reset();
      await client.invalidateQueries();
    },
    onError: (error) =>
      showToast({ body: extractApiError(error).message, type: "error" }),
  });
  const update = useMutation({
    mutationFn: (body: CertdConfigInput) =>
      data(updateCertdConfig(editing!.id, body)),
    onSuccess: async () => {
      reset();
      await client.invalidateQueries();
    },
    onError: (error) =>
      showToast({ body: extractApiError(error).message, type: "error" }),
  });
  const remove = useAction(
    (id: number) => command(deleteCertdConfig(id)),
    text("Certd 配置已删除", "Certd configuration deleted"),
    () => setDeleting(null),
  );
  const partialCredentials = !!keyId.trim() !== !!keySecret;
  const ready =
    !!name.trim() &&
    !!baseUrl.trim() &&
    !partialCredentials &&
    (!!editing || (!!keyId.trim() && !!keySecret));
  const usage = (id: number) =>
    (sources.data ?? []).filter((source) => source.certd_config_id === id)
      .length;
  const submit = () => {
    if (!ready) return;
    const body: CertdConfigInput = {
      name: name.trim(),
      base_url: baseUrl.trim(),
      enabled,
      ...(keyId.trim() || keySecret
        ? { key_id: keyId.trim(), key_secret: keySecret }
        : {}),
    };
    if (editing) update.mutate(body);
    else create.mutate(body);
  };
  return (
    <>
      <EditorDialog
        open
        title={text("Certd 配置", "Certd configs")}
        description=""
        busy={create.isPending || update.isPending}
        onClose={onClose}
        width={680}
      >
        <VStack gap={4}>
          <Card elevation="none">
            <VStack gap={3}>
              <Grid columns={2} gap={3}>
                <TextInput
                  label={text("名称", "Name")}
                  value={name}
                  onChange={setName}
                />
                <TextInput
                  label={text("Certd 地址", "Certd base URL")}
                  placeholder="https://certd.example.com"
                  value={baseUrl}
                  onChange={setBaseUrl}
                />
                <TextInput
                  label="keyId"
                  value={keyId}
                  placeholder={
                    editing ? text("留空保持不变", "Leave blank to keep") : ""
                  }
                  onChange={setKeyId}
                />
                <TextInput
                  label="keySecret"
                  type="password"
                  value={keySecret}
                  placeholder={
                    editing ? text("留空保持不变", "Leave blank to keep") : ""
                  }
                  onChange={setKeySecret}
                />
              </Grid>
              <Switch
                label={text("启用", "Enabled")}
                value={enabled}
                onChange={setEnabled}
              />
              {partialCredentials && (
                <Text color="primary">
                  {text(
                    "keyId 与 keySecret 需要同时填写",
                    "Fill both keyId and keySecret",
                  )}
                </Text>
              )}
              <HStack justify="end" gap={2}>
                {editing && (
                  <Button
                    variant="secondary"
                    label={text("取消编辑", "Cancel edit")}
                    onClick={reset}
                  />
                )}
                <Button
                  variant="primary"
                  label={
                    editing
                      ? text("保存配置", "Save config")
                      : text("添加配置", "Add config")
                  }
                  isDisabled={!ready}
                  isLoading={create.isPending || update.isPending}
                  onClick={submit}
                />
              </HStack>
            </VStack>
          </Card>
          <ErrorState
            error={configs.error}
            retry={() => void configs.refetch()}
          />
          {configs.isLoading && <Text type="supporting">…</Text>}
          {(configs.data ?? []).length === 0 && !configs.isLoading && (
            <Text color="secondary">
              {text("还没有 Certd 配置。", "No Certd config yet.")}
            </Text>
          )}
          {(configs.data ?? []).map((config) => (
            <Card key={config.id} elevation="none">
              <HStack justify="between" align="start" wrap="wrap" gap={3}>
                <VStack gap={1}>
                  <HStack gap={2} align="center" wrap="wrap">
                    <Text weight="semibold">{config.name}</Text>
                    {!config.enabled && (
                      <Badge
                        variant="neutral"
                        label={text("已停用", "Disabled")}
                      />
                    )}
                    {usage(config.id) > 0 && (
                      <Badge
                        variant="neutral"
                        label={text(
                          `${usage(config.id)} 个通道`,
                          `${usage(config.id)} channels`,
                        )}
                      />
                    )}
                  </HStack>
                  <Text className="font-mono text-xs">{config.base_url}</Text>
                </VStack>
                <HStack gap={2}>
                  <Button
                    variant="secondary"
                    size="sm"
                    label={text("编辑", "Edit")}
                    onClick={() => {
                      setEditing(config);
                      setName(config.name);
                      setBaseUrl(config.base_url);
                      setKeyId("");
                      setKeySecret("");
                      setEnabled(config.enabled);
                    }}
                  />
                  <Button
                    variant="destructive"
                    size="sm"
                    label={text("删除", "Delete")}
                    onClick={() => setDeleting(config)}
                  />
                </HStack>
              </HStack>
            </Card>
          ))}
        </VStack>
      </EditorDialog>
      <DeleteDialog
        open={!!deleting}
        title={text("删除 Certd 配置", "Delete Certd config")}
        description={text(
          `删除 ${deleting?.name ?? ""}？已创建的通道仍可继续使用，但不再跟随这个配置。`,
          `Delete ${deleting?.name ?? ""}? Existing channels keep working but no longer follow this config.`,
        )}
        busy={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </>
  );
}

/** Edit the operator note on a certificate; material stays untouched. */
function CertificateEditDialog({
  certificate,
  onClose,
  onDone,
}: {
  certificate: Certificate;
  onClose: () => void;
  onDone: () => void;
}) {
  const { text } = useI18n();
  const [note, setNote] = useState(certificate.note);
  const sources = useQuery({
    queryKey: ["certificate-sources", certificate.id],
    queryFn: () => data(listSources(certificate.id)),
  });
  const save = useAction(
    () => data(updateCertificate(certificate.id, { note: note.trim() })),
    text("备注已保存", "Note saved"),
    onDone,
  );
  return (
    <EditorDialog
      open
      title={text("编辑证书", "Edit certificate")}
      description=""
      busy={save.isPending}
      onClose={onClose}
      width={620}
    >
      <VStack gap={4}>
        <TextInput
          label={text("备注", "Note")}
          value={note}
          placeholder={text("例如：生产环境主域名", "e.g. production primary domain")}
          onChange={setNote}
        />
        <Grid columns={{ minWidth: 220 }} gap={3}>
          <VStack gap={1}>
            <Text type="supporting">{text("域名", "Domain")}</Text>
            <Text className="break-words">{certificate.primary_domain}</Text>
          </VStack>
          <VStack gap={1}>
            <Text type="supporting">{text("状态", "Status")}</Text>
            <Badge
              variant={
                certificate.status === "active"
                  ? "success"
                  : certificate.status === "expiring_soon"
                    ? "warning"
                    : certificate.status === "pending"
                      ? "neutral"
                      : "error"
              }
              label={
                {
                  active: text("可用", "Active"),
                  expiring_soon: text("即将到期", "Expiring soon"),
                  expired: text("已过期", "Expired"),
                  not_yet_valid: text("尚未生效", "Not yet valid"),
                  pending: text("待拉取", "Pending"),
                }[certificate.status]
              }
            />
          </VStack>
          <VStack gap={1}>
            <Text type="supporting">{text("到期时间", "Expires")}</Text>
            <Text>{certificate.not_after.slice(0, 10) || "—"}</Text>
          </VStack>
          <VStack gap={1}>
            <Text type="supporting">{text("密钥算法", "Key algorithm")}</Text>
            <Text>{certificate.key_algo || "—"}</Text>
          </VStack>
          <VStack gap={1}>
            <Text type="supporting">SHA-256</Text>
            <Text className="font-mono text-xs">
              {certificate.fingerprint_sha256.slice(0, 16) || "—"}
            </Text>
          </VStack>
        </Grid>
        <VStack gap={1}>
          <Text type="supporting">
            {text("证书覆盖的域名（SAN）", "Domains covered (SANs)")}
          </Text>
          <Text className="break-words">
            {certificate.sans.length
              ? certificate.sans.join(", ")
              : certificate.primary_domain}
          </Text>
        </VStack>
        <Card elevation="none">
          <VStack gap={2}>
            <Text weight="semibold">{text("更新方式", "Channels")}</Text>
            {(sources.data ?? []).length ? (
              (sources.data ?? []).map((source) => (
                <HStack key={source.id} gap={2} wrap="wrap" align="center">
                  <Text>
                    {{
                      push: text("推送", "Push"),
                      certd: text("Certd 拉取", "Certd pull"),
                      url: text("URL 拉取", "URL pull"),
                    }[source.kind]}
                  </Text>
                  <Text type="supporting">
                    {source.domain || source.domains.join(", ")}
                  </Text>
                  {source.is_primary && (
                    <Badge variant="success" label={text("优先", "Preferred")} />
                  )}
                  {source.last_status === "failed" && (
                    <Badge variant="error" label={text("失败", "Failed")} />
                  )}
                </HStack>
              ))
            ) : (
              <Text type="supporting">{text("仅手动导入", "Manual only")}</Text>
            )}
          </VStack>
        </Card>
        <HStack justify="end" gap={2} className="border-t border-border pt-4">
          <Button
            variant="secondary"
            label={text("取消", "Cancel")}
            isDisabled={save.isPending}
            onClick={onClose}
          />
          <ActionButton
            variant="primary"
            busy={save.isPending}
            icon={<AppIcon name="check" />}
            onClick={() => save.mutate()}
          >
            {text("保存", "Save")}
          </ActionButton>
        </HStack>
      </VStack>
    </EditorDialog>
  );
}

/** Bind a certificate to a proxy, or unbind the one it already has. */
function BindDialog({
  certificate,
  onClose,
  onDone,
}: {
  certificate: Certificate;
  onClose: () => void;
  onDone: () => void;
}) {
  const { text } = useI18n();
  const proxies = useProxies();
  const [proxyId, setProxyId] = useState("");
  const bound = certificate.bindings[0];

  // Only proxies that can actually hold a certificate are offered.
  const candidates = (proxies.data ?? []).filter(
    (proxy) =>
      typeof proxy.plugin_config === "object" &&
      proxy.plugin_config !== null &&
      ["https2http", "https2https", "tls2raw"].includes(
        String((proxy.plugin_config as Record<string, unknown>).type ?? ""),
      ),
  );
  const bind = useAction(
    (body: { cert_id: number; proxy_id: number }) => data(bindCertificate(body)),
    text("已绑定", "Bound"),
    onDone,
  );
  const unbind = useAction(
    (id: number) => command(unbindCertificate(id, false)),
    text("已解绑，目标文件已保留", "Unbound; files kept on disk"),
    onDone,
  );

  if (bound) {
    return (
      <EditorDialog
        open
        title={text("解绑", "Unbind")}
        description={text(
          "解除后目标文件保留在磁盘上，证书本身不被删除。",
          "The files stay on disk; the certificate itself is not deleted.",
        )}
        busy={unbind.isPending}
        onClose={onClose}
        width={480}
      >
        <VStack gap={4}>
          <Text>
            {text("当前绑定到", "Currently bound to")}{" "}
            <Text weight="medium">
              {bound.proxy_name || `#${bound.proxy_id}`}
            </Text>
          </Text>
          <div>
            <Button
              variant="destructive"
              label={text("确认解绑", "Unbind")}
              isDisabled={unbind.isPending}
              onClick={() => unbind.mutate(bound.id)}
            />
          </div>
        </VStack>
      </EditorDialog>
    );
  }

  return (
    <EditorDialog
      open
      title={text("绑定到代理", "Bind to a proxy")}
      description={text(
        "只列出配置了 https2http / https2https / tls2raw 插件的代理。证书会写入该代理声明的 crtPath 与 keyPath。",
        "Only proxies with an https2http / https2https / tls2raw plugin are listed. The certificate is written to the paths that plugin declares.",
      )}
      busy={bind.isPending}
      onClose={onClose}
      width={560}
    >
      <VStack gap={4}>
        {candidates.length === 0 ? (
          <Text color="secondary">
            {text(
              "没有可用的代理。请先在代理中添加 https2http / https2https / tls2raw 插件与证书路径。",
              "No eligible proxy. Add an https2http / https2https / tls2raw plugin with certificate paths first.",
            )}
          </Text>
        ) : (
          <Choice
            label={text("代理", "Proxy")}
            value={proxyId}
            options={candidates.map((proxy) => ({
              value: String(proxy.id),
              label: proxy.name,
            }))}
            onChange={setProxyId}
          />
        )}
        <div>
          <Button
            variant="primary"
            label={text("确认绑定", "Bind")}
            isDisabled={!proxyId || bind.isPending}
            onClick={() =>
              bind.mutate({ cert_id: certificate.id, proxy_id: Number(proxyId) })
            }
          />
        </div>
      </VStack>
    </EditorDialog>
  );
}

function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { text } = useI18n();
  const showToast = useToast();
  const [tab, setTab] = useState("pem");
  const [cert, setCert] = useState("");
  const [key, setKey] = useState("");
  const [crtPath, setCrtPath] = useState("");
  const [keyPath, setKeyPath] = useState("");
  const [note, setNote] = useState("");

  // Channel-first import: the certificate is created before any material
  // exists, and the channel that will supply it is configured in the same step.
  const [channelKind, setChannelKind] = useState<SourceKind>("certd");
  const [domain, setDomain] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [allowDomains, setAllowDomains] = useState("");
  const client = useQueryClient();

  const reset = () => {
    setCert("");
    setKey("");
    setCrtPath("");
    setKeyPath("");
    setNote("");
    setDomain("");
    setBaseUrl("");
    setKeyId("");
    setKeySecret("");
    setAllowDomains("");
  };
  const done = () => {
    reset();
    onClose();
  };

  const importPasted = useAction(
    (body: { cert: string; key: string; note?: string }) => data(importPem(body)),
    text("证书已导入", "Certificate imported"),
    done,
  );
  const importPath = useAction(
    (body: { crt_path: string; key_path: string; note?: string }) =>
      data(importFromPath(body)),
    text("证书已导入", "Certificate imported"),
    done,
  );

  // A channel-only import needs no material, so it uses the channel endpoint
  // directly and lets the first fetch fill the certificate in.
  const createChannel = useMutation({
    mutationFn: (body: Parameters<typeof createSource>[0]) =>
      data(createSource(body)),
    onSuccess: async (result) => {
      if (result.source.kind === "push" && result.plaintext) {
        setCreatedToken(result);
      } else {
        showToast({ body: text("更新方式已配置", "Channel configured") });
        done();
      }
      await client.invalidateQueries();
    },
    onError: (error) =>
      showToast({ body: extractApiError(error).message, type: "error" }),
  });
  const [createdToken, setCreatedToken] = useState<CreatedSource | null>(null);

  // Push is configured against a domain allowlist; certd/url against one domain.
  const channelReady =
    channelKind === "push"
      ? allowDomains.trim().length > 0
      : domain.trim().length > 0 && baseUrl.trim().length > 0;

  return (
    <EditorDialog
      open={open}
      title={text("导入证书", "Import certificate")}
      description={text(
        "证书与私钥只存于本机，加密保存；界面不会再次显示内容，也不提供下载。",
        "The certificate and key stay on this host, encrypted at rest. They are never shown again and cannot be downloaded.",
      )}
      busy={importPasted.isPending || importPath.isPending || createChannel.isPending}
      onClose={onClose}
    >
      <VStack gap={4}>
        <TabList value={tab} onChange={setTab} hasDivider>
          <Tab value="pem" label={text("粘贴 PEM", "Paste PEM")} />
          <Tab value="path" label={text("本机路径", "Local path")} />
          <Tab value="channel" label={text("推送 / 自动拉取", "Push / pull")} />
        </TabList>
        {tab === "pem" && (
          <VStack gap={3}>
            <TextArea
              label={text("证书（可含中间证书）", "Certificate (fullchain allowed)")}
              rows={6}
              placeholder="-----BEGIN CERTIFICATE-----"
              value={cert}
              onChange={setCert}
            />
            <TextArea
              label={text("私钥", "Private key")}
              rows={5}
              placeholder="-----BEGIN PRIVATE KEY-----"
              value={key}
              onChange={setKey}
            />
            <TextInput
              label={text("备注（可选）", "Note (optional)")}
              value={note}
              onChange={setNote}
            />
            <div>
              <Button
                variant="primary"
                label={text("导入", "Import")}
                isDisabled={!cert.trim() || !key.trim() || importPasted.isPending}
                isLoading={importPasted.isPending}
                onClick={() =>
                  importPasted.mutate({
                    cert,
                    key,
                    note: note.trim() || undefined,
                  })
                }
              />
            </div>
          </VStack>
        )}
        {tab === "path" && (
          <VStack gap={3}>
            <Text type="supporting">
              {text(
                "适用于本机已有 acme.sh / certbot 输出的场景：只读取一次并加密存入数据库，不复制或监视文件。",
                "For certificates an existing acme.sh / certbot run already writes. Read once and stored encrypted; the file is not copied or watched.",
              )}
            </Text>
            <TextInput
              label={text("证书路径", "Certificate path")}
              placeholder="/etc/letsencrypt/live/example.com/fullchain.pem"
              value={crtPath}
              onChange={setCrtPath}
            />
            <TextInput
              label={text("私钥路径", "Key path")}
              placeholder="/etc/letsencrypt/live/example.com/privkey.pem"
              value={keyPath}
              onChange={setKeyPath}
            />
            <div>
              <Button
                variant="primary"
                label={text("导入", "Import")}
                isDisabled={!crtPath.trim() || !keyPath.trim() || importPath.isPending}
                isLoading={importPath.isPending}
                onClick={() =>
                  importPath.mutate({ crt_path: crtPath, key_path: keyPath })
                }
              />
            </div>
          </VStack>
        )}
        {tab === "channel" && (
          <VStack gap={3}>
            <Text type="supporting">
              {text(
                "现在只配置来源：证书条目会先建立，等推送或首次拉取到达时才有内容。拉取到的证书必须覆盖下面填写的域名，否则会被拒绝。",
                "Configure the source only. The certificate entry is created now; its material arrives with the first push or fetch. A fetched certificate must cover the domain below or it is refused.",
              )}
            </Text>
            <Choice
              label={text("类型", "Kind")}
              value={channelKind}
              options={[
                {
                  value: "push",
                  label: text("推送（Certd webhook）", "Push (Certd webhook)"),
                },
                {
                  value: "certd",
                  label: text("自动拉取（Certd）", "Pull (Certd)"),
                },
                {
                  value: "url",
                  label: text("自动拉取（HTTPS）", "Pull (HTTPS)"),
                },
              ]}
              onChange={(next) => setChannelKind(next as SourceKind)}
            />
            {channelKind === "push" ? (
              <TextInput
                label={text(
                  "允许的域名（逗号分隔）",
                  "Allowed domains (comma separated)",
                )}
                placeholder="*.example.com"
                value={allowDomains}
                onChange={setAllowDomains}
              />
            ) : (
              <VStack gap={3}>
                <TextInput
                  label={text("域名", "Domain")}
                  placeholder="example.com"
                  value={domain}
                  onChange={setDomain}
                />
                <TextInput
                  label={
                    channelKind === "certd"
                      ? text("Certd 地址", "Certd base URL")
                      : text("证书地址", "Certificate URL")
                  }
                  placeholder={
                    channelKind === "certd"
                      ? "https://certd.example.com"
                      : "https://example.com/bundle.json"
                  }
                  value={baseUrl}
                  onChange={setBaseUrl}
                />
                {channelKind === "certd" && (
                  <Grid columns={2} gap={3}>
                    <TextInput
                      label="keyId"
                      value={keyId}
                      onChange={setKeyId}
                    />
                    <TextInput
                      label="keySecret"
                      type="password"
                      value={keySecret}
                      onChange={setKeySecret}
                    />
                  </Grid>
                )}
              </VStack>
            )}
            {createdToken?.plaintext ? (
              <Card variant="muted" elevation="none">
                <VStack gap={2}>
                  <Text weight="semibold">
                    {text("令牌只显示这一次", "This token is shown once")}
                  </Text>
                  <code className="block break-all rounded-md p-2 font-mono text-xs">
                    {createdToken.plaintext}
                  </code>
                  <div>
                    <Button
                      variant="secondary"
                      size="sm"
                      label={text("我已保存", "Saved it")}
                      onClick={() => {
                        setCreatedToken(null);
                        done();
                      }}
                    />
                  </div>
                </VStack>
              </Card>
            ) : (
              <div>
                <Button
                  variant="primary"
                  label={text("创建", "Create")}
                  isDisabled={!channelReady}
                  isLoading={createChannel.isPending}
                  onClick={() =>
                    createChannel.mutate({
                      kind: channelKind,
                      name: `certd-${Date.now()}`,
                      ...(channelKind === "push"
                        ? {
                            domains: allowDomains
                              .split(",")
                              .map((value) => value.trim())
                              .filter(Boolean),
                          }
                        : {
                            domain: domain.trim(),
                            base_url: baseUrl.trim(),
                            ...(channelKind === "certd"
                              ? {
                                  key_id: keyId.trim() || undefined,
                                  key_secret: keySecret || undefined,
                                }
                              : {}),
                          }),
                    })
                  }
                />
              </div>
            )}
          </VStack>
        )}
      </VStack>
    </EditorDialog>
  );
}

/** Channels for one certificate: show, switch primary, run, detach, delete. */
function ChannelsDialog({
  certificate,
  onClose,
}: {
  certificate: Certificate;
  onClose: () => void;
}) {
  const { text } = useI18n();
  const client = useQueryClient();
  const [adding, setAdding] = useState(false);
  const sources = useQuery({
    queryKey: ["certificate-sources", certificate.id],
    queryFn: () => data(listSources(certificate.id)),
  });

  const refresh = () => client.invalidateQueries();
  const run = useAction(
    (id: number) => data(runSource(id)),
    text("拉取完成", "Pull finished"),
    () => void refresh(),
  );
  const promote = useAction(
    (id: number) => data(promoteSource(id)),
    text("已设为优先", "Preferred channel updated"),
    () => void refresh(),
  );
  const detach = useAction(
    (id: number) => data(attachSource(id, null)),
    text("已解除关联", "Channel detached"),
    () => void refresh(),
  );
  const remove = useAction(
    (id: number) => command(deleteSource(id)),
    text("已删除", "Channel deleted"),
    () => void refresh(),
  );

  if (adding)
    return (
      <AddChannelDialog
        certificate={certificate}
        onClose={() => setAdding(false)}
        onDone={() => {
          setAdding(false);
          void sources.refetch();
        }}
      />
    );

  return (
    <EditorDialog
      open
      title={text("更新方式", "Channels")}
        description=""
        onClose={onClose}
      >
        <VStack gap={3}>
          <HStack justify="end">
            <Button
              variant="secondary"
              size="sm"
              label={text("添加更新方式", "Add channel")}
              icon={<AppIcon name="plus" />}
              onClick={() => setAdding(true)}
            />
          </HStack>
          {sources.isLoading && <Text type="supporting">…</Text>}
          {(sources.data ?? []).length === 0 && (
            <Text color="secondary">
              {text("还没有更新方式。", "No channel yet.")}
            </Text>
          )}
          {(sources.data ?? []).map((source) => (
            <ChannelRow
              key={source.id}
              source={source}
              busy={
                run.isPending ||
                promote.isPending ||
                detach.isPending ||
                remove.isPending
              }
              onRun={() => run.mutate(source.id)}
              onPromote={() => promote.mutate(source.id)}
              onDetach={() => detach.mutate(source.id)}
              onDelete={() => remove.mutate(source.id)}
            />
          ))}
        </VStack>
    </EditorDialog>
  );
}

/** Attach a new push or pull channel to an existing certificate. */
function AddChannelDialog({
  certificate,
  onClose,
  onDone,
}: {
  certificate: Certificate;
  onClose: () => void;
  onDone: () => void;
}) {
  const { text } = useI18n();
  const showToast = useToast();
  const client = useQueryClient();
  const certdConfigs = useQuery({
    queryKey: ["certd-configs"],
    queryFn: () => data(listCertdConfigs()),
  });
  const [kind, setKind] = useState<SourceKind>("certd");
  const [configId, setConfigId] = useState("");
  const [domain, setDomain] = useState(certificate.primary_domain);
  const [baseUrl, setBaseUrl] = useState("");
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const [allowDomains, setAllowDomains] = useState(certificate.primary_domain);
  const [created, setCreated] = useState<CreatedSource | null>(null);
  const usingConfig = kind === "certd" && !!configId;
  const ready =
    kind === "push"
      ? allowDomains.trim().length > 0
      : domain.trim().length > 0 &&
        (usingConfig ||
          (baseUrl.trim().length > 0 &&
            (kind !== "certd" || (!!keyId.trim() && !!keySecret))));
  const create = useMutation({
    mutationFn: (
      body:
        | Parameters<typeof createSource>[0]
        | { __certdConfig: number; certificate_id: number; domain: string },
    ) =>
      "__certdConfig" in body
        ? data(
            createCertdChannel(body.__certdConfig, {
              certificate_id: body.certificate_id,
              domain: body.domain,
            }),
          )
        : data(createSource(body)),
    onSuccess: async (result) => {
      await client.invalidateQueries();
      if (result.plaintext) {
        setCreated(result);
        return;
      }
      if (result.source.kind !== "push") {
        try {
          await data(runSource(result.source.id));
        } catch (error) {
          showToast({
            body: extractApiError(error).message,
            type: "error",
          });
        }
      }
      onDone();
    },
    onError: (error) =>
      showToast({ body: extractApiError(error).message, type: "error" }),
  });

  return (
    <EditorDialog
      open
      title={text("添加更新方式", "Add channel")}
      description=""
      busy={create.isPending}
      onClose={onClose}
      width={560}
    >
      <VStack gap={3}>
        <Choice
          label={text("类型", "Kind")}
          value={kind}
          options={[
            {
              value: "push",
              label: text("推送（Certd webhook）", "Push (Certd webhook)"),
            },
            { value: "certd", label: text("自动拉取（Certd）", "Pull (Certd)") },
            { value: "url", label: text("自动拉取（HTTPS）", "Pull (HTTPS)") },
          ]}
          onChange={(next) => setKind(next as SourceKind)}
        />
        {kind === "certd" && (
          <Selector
            label={text("Certd 配置", "Certd configuration")}
            value={configId}
            options={[
              { value: "", label: text("手动填写", "Enter manually") },
              ...(certdConfigs.data ?? [])
                .filter((config) => config.enabled)
                .map((config) => ({
                  value: String(config.id),
                  label: config.name,
                })),
            ]}
            onChange={setConfigId}
          />
        )}
        {kind === "push" ? (
          <TextInput
            label={text("允许的域名", "Allowed domains")}
            placeholder="*.example.com"
            value={allowDomains}
            onChange={setAllowDomains}
          />
        ) : (
          <Grid columns={2} gap={3}>
            <TextInput
              label={text("域名", "Domain")}
              value={domain}
              onChange={setDomain}
            />
            {!usingConfig && (
              <TextInput
                label={
                  kind === "certd"
                    ? text("Certd 地址", "Certd base URL")
                    : text("证书地址", "Certificate URL")
                }
                placeholder={
                  kind === "certd"
                    ? "https://certd.example.com"
                    : "https://example.com/bundle.json"
                }
                value={baseUrl}
                onChange={setBaseUrl}
              />
            )}
          </Grid>
        )}
        {kind === "certd" && !usingConfig && (
          <Grid columns={2} gap={3}>
            <TextInput label="keyId" value={keyId} onChange={setKeyId} />
            <TextInput
              label="keySecret"
              type="password"
              value={keySecret}
              onChange={setKeySecret}
            />
          </Grid>
        )}
        {created?.plaintext ? (
          <Card variant="muted" elevation="none">
            <VStack gap={2}>
              <Text weight="semibold">
                {text("令牌只显示这一次", "This token is shown once")}
              </Text>
              <code className="block break-all rounded-md p-2 font-mono text-xs">
                {created.plaintext}
              </code>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  label={text("我已保存", "Saved it")}
                  onClick={onDone}
                />
              </div>
            </VStack>
          </Card>
        ) : (
          <HStack justify="end">
            <Button
              variant="secondary"
              label={text("取消", "Cancel")}
              isDisabled={create.isPending}
              onClick={onClose}
            />
            <Button
              variant="primary"
              label={text("创建", "Create")}
              isDisabled={!ready}
              isLoading={create.isPending}
              onClick={() => {
                if (usingConfig) {
                  create.mutate({
                    __certdConfig: Number(configId),
                    certificate_id: certificate.id,
                    domain: domain.trim(),
                  });
                  return;
                }
                create.mutate({
                  certificate_id: certificate.id,
                  kind,
                  name: `${kind}-${Date.now()}`,
                  ...(kind === "push"
                    ? {
                        domains: allowDomains
                          .split(",")
                          .map((value) => value.trim())
                          .filter(Boolean),
                      }
                    : {
                        domain: domain.trim(),
                        base_url: baseUrl.trim(),
                        ...(kind === "certd"
                          ? {
                              key_id: keyId.trim(),
                              key_secret: keySecret,
                            }
                          : {}),
                      }),
                });
              }}
            />
          </HStack>
        )}
      </VStack>
    </EditorDialog>
  );
}

function ChannelRow({
  source,
  busy,
  onRun,
  onPromote,
  onDetach,
  onDelete,
}: {
  source: CertificateSource;
  busy: boolean;
  onRun: () => void;
  onPromote: () => void;
  onDetach: () => void;
  onDelete: () => void;
}) {
  const { text } = useI18n();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(source.name);
  const [domain, setDomain] = useState(source.domain);
  const [baseUrl, setBaseUrl] = useState(source.base_url);
  const [enabled, setEnabled] = useState(source.enabled);
  const [keyId, setKeyId] = useState("");
  const [keySecret, setKeySecret] = useState("");
  const credentialIncomplete =
    source.kind === "certd" &&
    !!keyId.trim() !== !!keySecret.trim();
  const save = useAction(
    () =>
      data(
        updateSource(source.id, {
          name: name.trim(),
          enabled,
          ...(source.kind === "push"
            ? {}
            : { domain: domain.trim(), base_url: baseUrl.trim() }),
          ...(source.kind === "certd" && keyId.trim() && keySecret
            ? { key_id: keyId.trim(), key_secret: keySecret }
            : {}),
        }),
      ),
    text("更新方式已保存", "Channel saved"),
    () => setEditing(false),
  );
  const kindLabel = {
    push: text("推送", "Push"),
    certd: text("Certd 拉取", "Certd pull"),
    url: text("URL 拉取", "URL pull"),
  }[source.kind];

  if (editing) {
    return (
      <Card elevation="none">
        <VStack gap={3}>
          <Text weight="semibold">
            {text("编辑", "Edit")} {kindLabel}
          </Text>
          <TextInput
            label={text("名称", "Name")}
            value={name}
            onChange={setName}
          />
          {source.kind !== "push" && (
            <Grid columns={2} gap={3}>
              <TextInput
                label={text("域名", "Domain")}
                value={domain}
                status={
                  !domain.trim()
                    ? {
                        type: "error",
                        message: text("请填写域名", "Domain is required"),
                      }
                    : undefined
                }
                onChange={setDomain}
              />
              <TextInput
                label={source.kind === "certd" ? "Certd 地址" : text("证书地址", "Certificate URL")}
                value={baseUrl}
                placeholder="https://certd.example.com"
                onChange={setBaseUrl}
              />
            </Grid>
          )}
          {source.kind === "certd" && (
            <Grid columns={2} gap={3}>
              <TextInput
                label="keyId"
                value={keyId}
                placeholder={text("留空保持不变", "Leave blank to keep")}
                onChange={setKeyId}
              />
              <TextInput
                label="keySecret"
                type="password"
                value={keySecret}
                placeholder={text("留空保持不变", "Leave blank to keep")}
                onChange={setKeySecret}
              />
            </Grid>
          )}
          {credentialIncomplete && (
            <Text color="primary">
              {text(
                "修改凭据时 keyId 与 keySecret 必须同时填写。",
                "Fill both keyId and keySecret when changing credentials.",
              )}
            </Text>
          )}
          <Switch
            label={text("启用自动更新", "Enable automatic updates")}
            value={enabled}
            onChange={setEnabled}
          />
          <HStack justify="end" gap={2}>
            <Button
              variant="secondary"
              size="sm"
              label={text("取消", "Cancel")}
              isDisabled={save.isPending}
              onClick={() => setEditing(false)}
            />
            <ActionButton
              variant="primary"
              size="sm"
              busy={save.isPending}
              disabled={
                !name.trim() ||
                credentialIncomplete ||
                (source.kind !== "push" && !domain.trim())
              }
              onClick={() => save.mutate()}
            >
              {text("保存", "Save")}
            </ActionButton>
          </HStack>
        </VStack>
      </Card>
    );
  }

  return (
    <Card elevation="none">
      <VStack gap={2}>
        <HStack justify="between" wrap="wrap" gap={2} align="start">
          <VStack gap={1}>
            <HStack gap={2} align="center" wrap="wrap">
              <Text weight="semibold">{kindLabel}</Text>
              {source.is_primary && (
                <Badge variant="success" label={text("优先", "Preferred")} />
              )}
              {source.last_status === "failed" && (
                <Badge
                  variant="error"
                  label={text("上次失败", "Last run failed")}
                />
              )}
            </HStack>
            <Text type="supporting">
              {source.domain || source.domains.join(", ")}
              {source.base_url && ` · ${source.base_url}`}
            </Text>
          </VStack>
          <HStack gap={2} wrap="wrap">
            <Button
              variant="secondary"
              size="sm"
              label={text("编辑", "Edit")}
              isDisabled={busy}
              onClick={() => {
                setName(source.name);
                setDomain(source.domain);
                setBaseUrl(source.base_url);
                setEnabled(source.enabled);
                setKeyId("");
                setKeySecret("");
                setEditing(true);
              }}
            />
            {source.kind !== "push" && (
              <Button
                variant="secondary"
                size="sm"
                label={text("立即拉取", "Fetch now")}
                isDisabled={busy}
                onClick={onRun}
              />
            )}
            {!source.is_primary && (
              <Button
                variant="secondary"
                size="sm"
                label={text("设为优先", "Make preferred")}
                isDisabled={busy}
                onClick={onPromote}
              />
            )}
            <Button
              variant="secondary"
              size="sm"
              label={text("解除关联", "Detach")}
              isDisabled={busy}
              onClick={onDetach}
            />
            <Button
              variant="destructive"
              size="sm"
              label={text("删除", "Delete")}
              isDisabled={busy}
              onClick={onDelete}
            />
          </HStack>
        </HStack>
        {source.last_error && (
          <Text type="supporting" color="primary">
            {source.last_error}
          </Text>
        )}
        {source.next_run_at && !source.last_error && (
          <Text type="supporting">
            {text("下次检查", "Next check")} {source.next_run_at.slice(0, 16)}
          </Text>
        )}
      </VStack>
    </Card>
  );
}
