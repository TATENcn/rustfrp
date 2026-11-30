import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@astryxdesign/core/Toast";
import {
  applyCertificate,
  attachSource,
  bindCertificate,
  createSource,
  deleteCertificate,
  deleteSource,
  importFromPath,
  importPem,
  listCertificates,
  listSources,
  promoteSource,
  runSource,
  unbindCertificate,
  type Certificate,
  type CertificateSource,
  type CreatedSource,
  type SourceKind,
} from "@/api/certificates";
import { command, data, useAction, useProxies } from "@/hooks/api";
import { useI18n } from "@/i18n";
import { extractApiError } from "@/api/errors";
import { AppIcon } from "@/components/icon/AppIcon";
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
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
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
  );
  const apply = useAction(
    (id: number) => data(applyCertificate(id)),
    text("证书已写入配置文件", "Certificate written to the configured files"),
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
  // Unattached channels (an older shape, or one whose certificate was deleted)
  // are surfaced in the empty state instead of being silently invisible.
  const orphans = (sources.data ?? []).filter(
    (source) => source.certificate_id === null,
  );

  const columns: Column<Certificate>[] = [
    {
      key: "domain",
      title: text("域名", "Domain"),
      sort: (row) => row.primary_domain,
      cell: (row) => (
        <VStack gap={1}>
          <Text weight="medium" maxLines={1}>
            {row.primary_domain}
          </Text>
          {row.sans.length > 1 && (
            <Text type="supporting" maxLines={1}>
              {row.sans.filter((san) => san !== row.primary_domain).join(", ")}
            </Text>
          )}
        </VStack>
      ),
    },
    {
      key: "status",
      title: text("状态", "Status"),
      sort: (row) => STATUS_ORDER[row.status],
      cell: (row) => (
        <VStack gap={1}>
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
          {row.status === "pending" ? (
            /* A pending certificate is not broken, it is waiting — and the
               reason it is still waiting is a channel failure, so show that. */
            <Text
              type="supporting"
              color="primary"
              maxLines={2}
              hasTruncateTooltip
            >
              {row.channel_error ??
                text(
                  "等待首次推送或拉取",
                  "Waiting for the first push or fetch",
                )}
            </Text>
          ) : (
            <Text type="supporting">
              {row.status_reason ?? row.not_after.slice(0, 10)}
            </Text>
          )}
        </VStack>
      ),
    },
    {
      key: "source",
      title: text("来源", "Source"),
      sort: (row) => row.source,
      cell: (row) =>
        row.material_id === null ? (
          <Text type="supporting">{text("尚未导入", "No material yet")}</Text>
        ) : (
          <VStack gap={1}>
            <Text>
              {{
                manual: text("手动粘贴", "Pasted"),
                upload: text("上传文件", "Uploaded"),
                local_path: text("本机路径", "Local path"),
                webhook: text("推送", "Push"),
                certd_pull: text("Certd 拉取", "Certd pull"),
                url_pull: text("URL 拉取", "URL pull"),
              }[row.source] ?? row.source}
            </Text>
            {row.source_detail && (
              <Text type="supporting" maxLines={1}>
                {row.source_detail}
              </Text>
            )}
          </VStack>
        ),
    },
    {
      key: "key",
      title: text("密钥", "Key"),
      sort: (row) => row.key_algo,
      cell: (row) =>
        row.material_id === null ? (
          <Text type="supporting">—</Text>
        ) : (
          <VStack gap={1}>
            <Text>{row.key_algo}</Text>
            <Text type="supporting" className="font-mono">
              {row.fingerprint_sha256.slice(0, 16)}
            </Text>
          </VStack>
        ),
    },
    {
      key: "channels",
      title: text("更新方式", "Updates"),
      cell: (row) => {
        const mine = (sources.data ?? []).filter(
          (source) => source.certificate_id === row.id,
        );
        if (mine.length === 0)
          return <Text type="supporting">{text("仅手动", "Manual only")}</Text>;
        return (
          <VStack gap={1}>
            {mine.map((source) => (
              <HStack key={source.id} gap={2} align="center">
                <Text type="supporting">
                  {{
                    push: text("推送", "Push"),
                    certd: text("Certd 拉取", "Certd pull"),
                    url: text("URL 拉取", "URL pull"),
                  }[source.kind]}
                </Text>
                {source.is_primary && (
                  <Badge variant="neutral" label={text("优先", "Preferred")} />
                )}
                {source.last_status === "failed" ? (
                  <Badge variant="error" label={text("失败", "Failed")} />
                ) : source.enabled === false ? (
                  <Badge variant="neutral" label={text("已停用", "Disabled")} />
                ) : null}
              </HStack>
            ))}
            {mine.some((source) => source.next_run_at) && (
              <Text type="supporting">
                {text("下次检查", "Next check")}{" "}
                {mine
                  .map((source) => source.next_run_at)
                  .filter(Boolean)
                  .sort()[0]
                  ?.slice(0, 16)}
              </Text>
            )}
          </VStack>
        );
      },
    },
    {
      key: "bindings",
      title: text("绑定代理", "Bound proxies"),
      cell: (row) =>
        row.bindings.length === 0 ? (
          <Text type="supporting">{text("未绑定", "Not bound")}</Text>
        ) : (
          <VStack gap={1}>
            {row.bindings.map((binding) => (
              <HStack key={binding.id} gap={2} align="center">
                <Text type="supporting">
                  {binding.proxy_name || `#${binding.proxy_id}`}
                </Text>
                {binding.last_error ? (
                  <Badge variant="error" label={text("失败", "Failed")} />
                ) : row.fingerprint_sha256 &&
                  binding.applied_fingerprint === row.fingerprint_sha256 ? (
                  <Badge variant="success" label={text("已生效", "Applied")} />
                ) : (
                  <Badge variant="warning" label={text("待应用", "Pending")} />
                )}
              </HStack>
            ))}
          </VStack>
        ),
    },
    {
      key: "actions",
      title: "",
      // One button keeps the table from scrolling horizontally; the four
      // actions do not fit as a row at this width.
      cell: (row) => (
        <MoreMenu
          label={t("common.actions")}
          items={[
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
      description={text(
        "为 https 代理提供域名证书。导入后可选推送或自动拉取来更新它。",
        "Domain certificates for https proxies. Choose push or automatic pull to keep one updated.",
      )}
      actions={
        <Button
          variant="primary"
          label={text("导入证书", "Import")}
          icon={<AppIcon name="plus" />}
          onClick={() => setImporting(true)}
        />
      }
    >
      {rows.length === 0 ? (
        <VStack gap={4}>
          <EmptyState
            title={text("还没有证书", "No certificates yet")}
            description={text(
              "粘贴 PEM、引用本机路径，或直接配置推送 / 自动拉取。",
              "Paste PEM, reference a local path, or configure push / automatic pull.",
            )}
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
        <DataTable rows={rows} columns={columns} rowKey={(row) => row.id} />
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
    </Page>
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
              "没有可用的代理。请先在代理规则中添加 https2http / https2https / tls2raw 插件与证书路径。",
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

  return (
    <EditorDialog
      open
      title={text("更新方式", "Channels")}
      description={text(
        "这个证书的更新渠道。推送由证书管理器发起；自动拉取由本服务每天检查一次。",
        "How this certificate gets updated. Push is driven by the certificate manager; pull is checked once a day.",
      )}
      onClose={onClose}
    >
      <VStack gap={3}>
        {sources.isLoading && <Text type="supporting">…</Text>}
        {(sources.data ?? []).length === 0 && (
          <Text color="secondary">
            {text(
              "还没有更新方式。用「导入证书 → 推送 / 自动拉取」新建一个。",
              "No channel yet. Create one from Import → Push / pull.",
            )}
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
  const kindLabel = {
    push: text("推送", "Push"),
    certd: text("Certd 拉取", "Certd pull"),
    url: text("URL 拉取", "URL pull"),
  }[source.kind];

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
