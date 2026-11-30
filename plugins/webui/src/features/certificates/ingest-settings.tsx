/**
 * Certificate ingest endpoint settings.
 *
 * The endpoint ships enabled on loopback: it only accepts a token, returns no
 * certificate material, and can only write a certificate for domains that token
 * was issued for. So the default that "just works" for a local Certd is on, and
 * the switch that widens it beyond this machine is explicit.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@astryxdesign/core/Toast";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { apiGet, apiPut } from "@/api/client";
import type { ApiEnvelope } from "@/api/types";
import { extractApiError } from "@/api/errors";
import { data } from "@/hooks/api";
import { useI18n } from "@/i18n";

export interface IngestSettings {
  enabled: boolean;
  expose: boolean;
  port: number;
  listen: string;
  /** Address actually bound right now, or null when not listening. */
  address: string | null;
  /** Last bind failure, e.g. the port is taken. */
  error: string | null;
  /**
   * Ready-to-copy endpoint. The daemon derives it from the address this browser
   * used, so it never shows loopback to someone on another host.
   */
  url: string | null;
  /** Where `url` came from: `public_url`, `request`, `bind` or `none`. */
  url_source: "public_url" | "request" | "bind" | "none";
  /** The push route on the control API, reachable wherever the UI is. */
  api_path: string;
  /** Set when the environment pins the public URL. */
  public_url: string | null;
}

export function getIngestSettings(): Promise<ApiEnvelope<IngestSettings>> {
  return apiGet<IngestSettings>("/cert-ingest");
}

export function updateIngestSettings(body: {
  enabled?: boolean;
  expose?: boolean;
  port?: number;
}): Promise<ApiEnvelope<IngestSettings>> {
  return apiPut<IngestSettings>("/cert-ingest", body);
}

export function IngestSettingsCard() {
  const { text } = useI18n();
  const showToast = useToast();
  const client = useQueryClient();

  const settings = useQuery({
    queryKey: ["cert-ingest"],
    queryFn: () => data(getIngestSettings()),
  });

  // Applies immediately: the daemon rebinds the listener in place, so there is
  // no "restart the daemon to apply" step to get wrong.
  const update = useMutation({
    mutationFn: (body: { enabled?: boolean; expose?: boolean; port?: number }) =>
      data(updateIngestSettings(body)),
    onSuccess: (result) => {
      if (result.error)
        showToast({ body: result.error, type: "error" });
      else
        showToast({
          body: text("接收端点已更新", "Ingest endpoint updated"),
        });
      void client.invalidateQueries({ queryKey: ["cert-ingest"] });
    },
    onError: (error) =>
      showToast({ body: extractApiError(error).message, type: "error" }),
  });

  const current = settings.data;
  if (!current) return null;

  const bound = current.address;
  // The daemon already resolved this against the request origin, so the UI must
  // not second-guess it with `window.location`: doing so produced a loopback URL
  // for an operator who was not on the host.
  const url = current.url;

  return (
    <Card>
      <VStack gap={4}>
        <VStack gap={1}>
          <HStack gap={2} align="center">
            <Heading level={3}>
              {text("接收端点（推送）", "Ingest endpoint (push)")}
            </Heading>
            <Badge
              variant={bound ? "success" : "neutral"}
              label={bound ? text("监听中", "Listening") : text("已停止", "Stopped")}
            />
          </HStack>
          <Text type="supporting">
            {text(
              "只有两条路由：推送证书与健康检查。没有 token 一律拒绝，且证书只能覆盖该令牌允许的域名。",
              "Two routes only: push a certificate and a health check. Every request needs a token, and a certificate may only cover the domains that token allows.",
            )}
          </Text>
        </VStack>

        {current.error && (
          <Text color="primary" type="supporting">
            {current.error}
          </Text>
        )}

        <Grid columns={{ minWidth: 300 }} gap={3}>
          <Card elevation="none">
            <Switch
              label={text("启用", "Enabled")}
              description={text(
                "默认开启，仅本机可访问。",
                "On by default; loopback only.",
              )}
              value={current.enabled}
              isDisabled={update.isPending}
              onChange={(enabled) => update.mutate({ enabled })}
            />
          </Card>
          <Card elevation="none">
            <Switch
              label={text("允许其它主机访问", "Reachable from other hosts")}
              description={text(
                "把 7901 监听放到 0.0.0.0；经控制 API 推送不需要这个开关。",
                "Binds 7901 on 0.0.0.0; pushing through the control API does not need it.",
              )}
              value={current.expose}
              isDisabled={update.isPending}
              onChange={(expose) => update.mutate({ expose })}
            />
          </Card>
        </Grid>

        <HStack gap={3} wrap="wrap" align="end">
          <NumberInput
            label={text("端口", "Port")}
            value={current.port}
            min={1}
            max={65535}
            width={140}
            isIntegerOnly
            isDisabled={update.isPending}
            onChange={(port) => {
              if (port && port !== current.port) update.mutate({ port });
            }}
          />
          {!current.expose && (
            <Text type="supporting">
              {text(
                "7901 端口只在本机监听；推送地址走的是控制 API，无需打开上面的开关。只有需要直接连 7901（Docker 内 Certd、独立端口映射）时才打开。",
                "Port 7901 is loopback only; the push URL above goes through the control API, so the switch is not needed. Enable it only to reach 7901 directly (a Certd inside Docker, a published port).",
              )}
            </Text>
          )}
        </HStack>

        {url && (
          <VStack gap={1}>
            <Text type="supporting">{text("推送地址", "Push URL")}</Text>
            <code
              className="block break-all rounded-md p-2 font-mono text-xs"
              style={{ backgroundColor: "var(--color-background-muted)" }}
            >
              {url}
            </code>
            <Text type="supporting">
              {current.url_source === "public_url"
                ? text(
                    "来自环境变量 RUSTFRP_CERT_INGEST_PUBLIC_URL",
                    "From the RUSTFRP_CERT_INGEST_PUBLIC_URL environment variable",
                  )
                : current.url_source === "request"
                  ? text(
                      "按当前浏览器访问的地址推导；换一个地址打开本页会显示对应的地址。",
                      "Derived from the address this browser used; open the page from another host and it shows that host's address.",
                    )
                  : text(
                      "按监听地址推导，未使用浏览器地址。",
                      "Derived from the bind address, not from the browser.",
                    )}
            </Text>
          </VStack>
        )}

        <div>
          <Button
            variant="secondary"
            size="sm"
            label={text("刷新状态", "Refresh")}
            isLoading={settings.isFetching}
            onClick={() => void settings.refetch()}
          />
        </div>
      </VStack>
    </Card>
  );
}
