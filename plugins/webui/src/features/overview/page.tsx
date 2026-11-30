import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getMetricsHistory } from "@/api/metrics";
import { data, useStatus } from "@/hooks/api";
import { useI18n } from "@/i18n";
import { formatBytes, formatDuration, formatPercent } from "@/i18n/format";
import { extrapolateUptime } from "@/stores/uptime";
import { AppIcon, type IconName } from "@/components/icon/AppIcon";
import {
  Choice,
  Page,
  PageLoading,
  ErrorState,
} from "@/components/common/page";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { ProcessSidebar } from "./process-sidebar";
import { MetricsChart, type ChartPoint } from "./metrics-chart";
import { TrafficPanel } from "./traffic-panel";

export default function Overview() {
  const { t, text, locale } = useI18n(),
    status = useStatus();
  const [period, setPeriod] = useState("60"),
    [metric, setMetric] = useState("cpu"),
    [now, setNow] = useState(Date.now());
  const metrics = useQuery({
    queryKey: ["metrics"],
    queryFn: () => data(getMetricsHistory()),
    refetchInterval: (query) =>
      query.state.fetchFailureCount ? 30000 : 5000,
  });
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  const samples = metrics.data?.resources ?? [];
  const latest = samples.at(-1);
  const cutoff =
    (latest ? Date.parse(latest.timestamp) : now) - Number(period) * 60000;
  const resourcePoints: ChartPoint[] = samples
    .filter((sample) => Date.parse(sample.timestamp) >= cutoff)
    .map((sample) => ({
      timestamp: Date.parse(sample.timestamp),
      host:
        metric === "cpu"
          ? sample.system_cpu_percent
          : sample.system_memory_used_bytes,
      daemon:
        metric === "cpu" ? sample.daemon_cpu_percent : sample.daemon_memory_bytes,
    }));
  const refresh = () => {
    void status.refetch();
    void metrics.refetch();
  };
  const tiles: {
    label: string;
    value: string;
    hint: string;
    icon: IconName;
  }[] = [
    {
      label: text("运行中的实例", "Active instances"),
      value: String(status.data?.active_frpc_instances ?? "—"),
      hint: text(
        `共 ${status.data?.total_profiles ?? 0} 个服务器配置`,
        `Across ${status.data?.total_profiles ?? 0} profiles`,
      ),
      icon: "activity",
    },
    {
      label: text("代理规则", "Proxy rules"),
      value: String(status.data?.total_proxies ?? "—"),
      hint: text(
        `${status.data?.total_bindings ?? 0} 条分配关系`,
        `${status.data?.total_bindings ?? 0} assignments configured`,
      ),
      icon: "proxies",
    },
    {
      label: text("系统 CPU", "System CPU"),
      value: latest ? formatPercent(latest.system_cpu_percent, locale) : "—",
      hint: latest
        ? text(
            `内存 ${formatBytes(latest.system_memory_used_bytes, locale)}`,
            `${formatBytes(latest.system_memory_used_bytes, locale)} memory in use`,
          )
        : text("等待采样", "Waiting for samples"),
      icon: "cpu",
    },
    {
      label: text("运行时间", "Uptime"),
      value: status.data
        ? formatDuration(
            extrapolateUptime(
              status.data.uptime_secs,
              status.dataUpdatedAt,
              now,
            ),
            locale,
            { style: "narrow" },
          )
        : "—",
      hint: text("自服务启动以来", "Since the service started"),
      icon: "clock",
    },
  ];
  return (
    <Page
      title={t("nav.dashboard")}
      description={text(
        "查看连接、资源占用和网络流量。",
        "Monitor your connections, resources, and network traffic.",
      )}
      actions={
        <>
          <Button
            variant="secondary"
            label={t("common.refresh")}
            icon={<AppIcon name="refresh" />}
            isDisabled={status.isFetching || metrics.isFetching}
            onClick={refresh}
          />
          <Button
            variant="primary"
            label={t("profile.create")}
            icon={<AppIcon name="plus" />}
            href="/profiles/new"
          />
        </>
      }
    >
      <ErrorState error={status.error || metrics.error} retry={refresh} />
      {status.isPending ? (
        <PageLoading />
      ) : (
        <>
          <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
            <aside
              aria-label={text("运行进程", "Processes")}
              className="min-w-0 xl:order-last xl:sticky xl:top-6"
            >
              <ProcessSidebar processes={status.data?.processes ?? []} />
            </aside>
            <VStack gap={6} className="min-w-0">
              <Grid columns={{ minWidth: 220 }} gap={3}>
                {tiles.map((tile) => (
                  <Card key={tile.label}>
                    <VStack gap={2}>
                      <HStack justify="between" align="center" gap={2}>
                        <Text type="supporting">{tile.label}</Text>
                        <AppIcon
                          name={tile.icon}
                          className="text-secondary"
                        />
                      </HStack>
                      <Text
                        size="2xl"
                        weight="semibold"
                        hasTabularNumbers
                        display="block"
                      >
                        {tile.value}
                      </Text>
                      <Text type="supporting">{tile.hint}</Text>
                    </VStack>
                  </Card>
                ))}
              </Grid>
              <Card>
                <VStack gap={4}>
                  <HStack
                    justify="between"
                    align="start"
                    wrap="wrap"
                    gap={3}
                  >
                    <VStack gap={1}>
                      <Heading level={2}>
                        {text("资源趋势", "Resource activity")}
                      </Heading>
                      <Text type="supporting">
                        {text(
                          "对比主机与 RustFRP 服务的资源使用情况。",
                          "Host and RustFRP resource usage over time.",
                        )}
                      </Text>
                    </VStack>
                    <HStack gap={3} wrap="wrap" align="center">
                      <SegmentedControl
                        label={text("指标", "Metric")}
                        value={metric}
                        onChange={setMetric}
                      >
                        <SegmentedControlItem value="cpu" label="CPU" />
                        <SegmentedControlItem
                          value="memory"
                          label={text("内存", "Memory")}
                        />
                      </SegmentedControl>
                      <Choice
                        label={text("时间范围", "Time range")}
                        value={period}
                        options={[
                          {
                            value: "15",
                            label: text("最近 15 分钟", "Last 15 minutes"),
                          },
                          {
                            value: "60",
                            label: text("最近 1 小时", "Last hour"),
                          },
                          {
                            value: "5",
                            label: text("最近 5 分钟", "Last 5 minutes"),
                          },
                        ]}
                        onChange={setPeriod}
                        width={160}
                      />
                    </HStack>
                  </HStack>
                  <MetricsChart
                    points={resourcePoints}
                    config={{
                      host: {
                        label: text("主机", "Host"),
                        color: "var(--color-accent)",
                      },
                      daemon: {
                        label: "RustFRP",
                        color: "var(--color-info)",
                      },
                    }}
                    format={(value) =>
                      metric === "cpu"
                        ? formatPercent(value, locale)
                        : formatBytes(value, locale)
                    }
                    domain={metric === "cpu" ? [0, 100] : undefined}
                    label={text("资源使用趋势", "Resource usage chart")}
                  />
                </VStack>
              </Card>
              <TrafficPanel
                history={metrics.data}
                cutoff={cutoff}
                period={period}
                onPeriodChange={setPeriod}
                processes={status.data?.processes ?? []}
              />
            </VStack>
          </div>
          <Text type="supporting">
            {text("每 5 秒更新指标", "Metrics update every 5 seconds")} ·{" "}
            {status.dataUpdatedAt
              ? new Date(status.dataUpdatedAt).toLocaleTimeString(locale)
              : "—"}
          </Text>
        </>
      )}
    </Page>
  );
}
