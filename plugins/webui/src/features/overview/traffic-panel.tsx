import { useState } from "react";
import { useProfiles } from "@/hooks/api";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { MetricsHistory, ProcessInfo } from "@/api/types";
import { useI18n } from "@/i18n";
import { formatBytes } from "@/i18n/format";
import { Choice, EmptyState } from "@/components/common/page";
import { MetricsChart } from "./metrics-chart";
import { trafficAnalysis } from "./traffic-data";

export function TrafficPanel({
  history,
  cutoff,
  processes,
  period,
  onPeriodChange,
}: {
  history?: MetricsHistory;
  cutoff: number;
  period: string;
  onPeriodChange: (value: string) => void;
  processes: ProcessInfo[];
}) {
  const { text, locale } = useI18n();
  const [scope, setScope] = useState("server");
  const [server, setServer] = useState("all");
  const [detail, setDetail] = useState("all");
  const configurations = useProfiles();
  const collection = history?.traffic_collection;
  const profiles =
    (scope === "proxy" ? collection?.proxies : collection?.profiles)?.filter(
      (profile) => server === "all" || String(profile.profile_id) === server,
    ) ?? [];
  const collecting = profiles.filter((profile) => profile.state === "collecting");
  const issues = profiles.filter(
    (profile) =>
      !["stopped", "collecting"].includes(profile.state) &&
      (detail === "all" ||
        !("proxy_id" in profile) ||
        String(profile.proxy_id) === detail),
  );
  const raw =
    scope === "host"
      ? (history?.host_traffic ?? [])
      : scope === "proxy"
        ? (history?.proxy_traffic ?? [])
        : (history?.traffic ?? []);
  const scoped = raw.filter(
    (sample) =>
      scope === "host" || server === "all" || String(sample.profile_id) === server,
  );
  const detailKey = (sample: (typeof raw)[number]) =>
    scope === "host"
      ? (sample.interface ?? "")
      : scope === "proxy"
        ? String(sample.proxy_id)
        : String(sample.profile_id);
  const selected = scoped.filter(
    (sample) => detail === "all" || detailKey(sample) === detail,
  );
  const { points, receivedTotal, sentTotal } = trafficAnalysis(
    selected,
    cutoff,
  );
  const serverName = (id: number) =>
    configurations.data?.find((profile) => profile.id === id)?.name ??
    processes.find((process) => process.profile_id === id)?.profile_name ??
    `#${id}`;
  const nameFor = (key: string) =>
    scope === "host"
      ? key
      : scope === "proxy"
        ? (collection?.proxies?.find((proxy) => String(proxy.proxy_id) === key)
            ?.name ?? `#${key}`)
        : serverName(Number(key));
  const keys = [
    ...new Set([
      ...scoped.map(detailKey),
      ...(scope === "proxy"
        ? profiles
            .filter((profile) => "proxy_id" in profile)
            .map((profile) =>
              String("proxy_id" in profile ? profile.proxy_id : ""),
            )
        : []),
    ]),
  ];
  const rows = keys
    .filter((key) => detail === "all" || key === detail)
    .map((key) => ({
      key,
      name: nameFor(key),
      ...trafficAnalysis(
        scoped.filter((sample) => detailKey(sample) === key),
        cutoff,
      ),
    }));
  const first = selected
    .filter((sample) => Date.parse(sample.timestamp) >= cutoff)
    .at(0);
  const serverIds = [
    ...new Set([
      ...(collection?.profiles ?? []).map((profile) => profile.profile_id),
      ...(history?.traffic ?? []).map((sample) => sample.profile_id),
    ]),
  ];
  const labels: Record<string, string> = {
    ambiguous_endpoint: text(
      "多个配置共用目标地址，无法准确归属",
      "Shared endpoint: attribution is ambiguous",
    ),
    unsupported_proxy: text(
      "UDP 或插件代理暂不支持本地统计",
      "UDP and plugin proxies are not supported",
    ),
    unsupported_transport: text(
      "该传输协议或上游代理暂不支持本地采集",
      "Transport or upstream proxy is not supported",
    ),
    collector_unavailable: text(
      "系统不允许读取 TCP 计数",
      "TCP counters are unavailable on this system",
    ),
    process_unavailable: text(
      "暂时无法读取进程连接",
      "Process connections are temporarily unavailable",
    ),
    resolve_failed: text(
      "无法解析服务器地址",
      "Server address could not be resolved",
    ),
    no_connection: text(
      "未检测到连接服务器的 TCP 会话",
      "No TCP connection to the server detected",
    ),
  };
  const unavailable =
    collection && !["ready", "initializing"].includes(collection.state);
  const stale =
    collection?.updated_at &&
    Date.now() - Date.parse(collection.updated_at) > 15000;
  const title = unavailable
    ? text("流量采集不可用", "Traffic collection unavailable")
    : stale
      ? text("流量采集已暂停", "Traffic collection paused")
      : collecting.length
        ? text("正在采集流量", "Collecting traffic")
        : issues.length
          ? text("尚未采集到流量", "No traffic samples available")
          : profiles.length
            ? text("启动连接后采集流量", "Start a connection to collect traffic")
            : text("暂无可监控的连接", "No connections to monitor");
  return (
    <Card>
      <VStack gap={4}>
        <HStack justify="between" wrap="wrap" gap={2} align="start">
          <VStack gap={1}>
            <HStack gap={2} align="center">
              <Heading level={2}>{text("网络流量", "Network traffic")}</Heading>
              <Badge
                variant="neutral"
                label={
                  scope === "host"
                    ? text(
                        "整机 / 当前网络命名空间",
                        "Host / current network namespace",
                      )
                    : collecting.length
                      ? text(
                          `${collecting.length} 个实例采集中`,
                          `${collecting.length} collecting`,
                        )
                      : text("未采集", "Not collecting")
                }
              />
            </HStack>
            <Text type="supporting">
              {scope === "host"
                ? text(
                    "网卡收发包含此主机所有应用，不受工作环境筛选限制。",
                    "Interface traffic includes all applications, independent of the selected environment.",
                  )
                : scope === "proxy"
                  ? text(
                      "入站为送达本地服务的数据，出站为本地服务返回的数据。",
                      "Inbound is delivered to the local service; outbound is returned by it.",
                    )
                  : text(
                      "到 FRP 服务器的 TCP 收发速率（含心跳与加密开销）。",
                      "TCP transfer rate to FRP servers, including heartbeats and encryption overhead.",
                    )}
            </Text>
          </VStack>
        </HStack>
        <Grid columns={{ minWidth: 190 }} gap={2}>
          <Choice
            label={text("流量时间范围", "Traffic time range")}
            value={period}
            onChange={onPeriodChange}
            options={[
              { value: "5", label: text("最近 5 分钟", "Last 5 minutes") },
              { value: "15", label: text("最近 15 分钟", "Last 15 minutes") },
              { value: "60", label: text("最近 1 小时", "Last hour") },
            ]}
          />
          <Choice
            label={text("统计范围", "Traffic scope")}
            value={scope}
            options={[
              {
                value: "server",
                label: text("上游服务器", "Upstream servers"),
              },
              { value: "proxy", label: text("本地代理", "Local proxies") },
              { value: "host", label: text("系统网卡", "Host interfaces") },
            ]}
            onChange={(value) => {
              setScope(value);
              setDetail("all");
            }}
          />
          {scope !== "host" && (
            <Choice
              label={text("服务器筛选", "Traffic server")}
              value={server}
              onChange={(value) => {
                setServer(value);
                setDetail("all");
              }}
              options={[
                { value: "all", label: text("全部服务器", "All servers") },
                ...serverIds.map((id) => ({
                  value: String(id),
                  label: serverName(id),
                })),
              ]}
            />
          )}
          {scope !== "server" && (
            <Choice
              label={text("明细筛选", "Traffic detail")}
              value={detail}
              onChange={setDetail}
              options={[
                { value: "all", label: text("全部", "All") },
                ...keys.map((key) => ({ value: key, label: nameFor(key) })),
              ]}
            />
          )}
        </Grid>
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-border p-3">
          <div>
            <Text type="supporting">
              {text("区间入站", "Window inbound")}
            </Text>
            <Text display="block" size="lg" weight="semibold" hasTabularNumbers>
              {points.length ? formatBytes(receivedTotal, locale) : "—"}
            </Text>
          </div>
          <div>
            <Text type="supporting">
              {text("区间出站", "Window outbound")}
            </Text>
            <Text display="block" size="lg" weight="semibold" hasTabularNumbers>
              {points.length ? formatBytes(sentTotal, locale) : "—"}
            </Text>
          </div>
        </div>
        {first && (
          <Text type="supporting">
            {text("当前缓存起点：", "Available samples from: ")}
            {new Date(first.timestamp).toLocaleString(locale)}
          </Text>
        )}
        {scope === "host" && collection?.host_state !== "collecting" && (
          <Text color="secondary">
            {text(
              "网卡采集不可用或正在初始化",
              "Interface collection unavailable or initializing",
            )}
          </Text>
        )}
        {points.length ? (
          <MetricsChart
            points={points}
            config={{
              received: {
                label: text("接收", "Received"),
                color: "var(--color-info)",
              },
              sent: {
                label: text("发送", "Sent"),
                color: "var(--color-success)",
              },
            }}
            format={(value) => formatBytes(value, locale) + "/s"}
            label={text("网络流量趋势", "Network traffic chart")}
          />
        ) : (
          <EmptyState
            icon="activity"
            title={
              scope === "host"
                ? text("暂无网卡采样", "No interface samples")
                : title
            }
            description={
              collecting.length
                ? text(
                    "首个采样作为基线，下一次采样后显示速率；也可扩大时间范围。",
                    "The first sample establishes a baseline. Rates appear with the next sample; you can also widen the time range.",
                  )
                : unavailable
                  ? text(
                      "自动采集需要 Linux TCP 诊断接口；不支持的平台不会显示虚假的零流量。",
                      "Automatic collection requires Linux TCP diagnostics. Unsupported systems do not report false zero traffic.",
                    )
                  : text(
                      "请检查代理分配页的连接状态。",
                      "Check connection status on the assignments page.",
                    )
            }
          >
            {!collecting.length && (
              <Button
                variant="secondary"
                label={text("查看连接", "View connections")}
                href="/bindings"
              />
            )}
          </EmptyState>
        )}
        {(unavailable || stale) && points.length > 0 && (
          <Text color="secondary">{title}</Text>
        )}
        {!!rows.length && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHeaderCell>{text("统计对象", "Source")}</TableHeaderCell>
                <TableHeaderCell className="text-right">
                  {text("区间入站", "Inbound")}
                </TableHeaderCell>
                <TableHeaderCell className="text-right">
                  {text("区间出站", "Outbound")}
                </TableHeaderCell>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.key}>
                  <TableCell>{row.name}</TableCell>
                  <TableCell className="text-right">
                    {row.points.length
                      ? formatBytes(row.receivedTotal, locale)
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {row.points.length
                      ? formatBytes(row.sentTotal, locale)
                      : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {scope !== "host" && !!issues.length && (
          <VStack as="ul" gap={1}>
            {issues.map((profile) => (
              <Text
                as="span"
                key={`${profile.profile_id}-${"proxy_id" in profile ? profile.proxy_id : "server"}`}
                type="supporting"
                display="block"
              >
                {processes.find(
                  (process) => process.profile_id === profile.profile_id,
                )?.profile_name ?? `#${profile.profile_id}`}
                {"name" in profile ? ` / ${profile.name}` : ""}：
                {labels[profile.state] ?? profile.state}
              </Text>
            ))}
          </VStack>
        )}
        <Text type="supporting" display="block">
          {text(
            "每秒采样，5 秒刷新；汇总仅覆盖有效缓存区间，重启清空。三种统计口径不可相加。",
            "Sampled every second; refreshed every 5 seconds. Totals cover valid cached intervals and reset on restart. Do not add scopes together.",
          )}{" "}
          {scope === "host"
            ? text(
                "排除 lo；虚拟网卡可能重复计数，建议选择出口网卡。",
                "Excludes lo; virtual interfaces may double-count. Select your egress interface.",
              )
            : text(
                "TCP 短连接可能漏采，不用于精确计费。",
                "Short TCP connections may be missed; not for billing.",
              )}
        </Text>
      </VStack>
    </Card>
  );
}
