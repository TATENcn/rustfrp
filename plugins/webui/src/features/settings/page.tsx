import { useSearchParams } from "react-router-dom";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { data, useAction, useStatus } from "@/hooks/api";
import { getReloadStatus, triggerReload } from "@/api/system";
import { useI18n } from "@/i18n";
import { formatDuration } from "@/i18n/format";
import { AppIcon } from "@/components/icon/AppIcon";
import { ActionButton } from "@/components/common/action-button";
import { ErrorState, Page } from "@/components/common/page";
import { ProcessTable } from "@/components/common/process-table";
import { Transfer } from "./transfer";
import { IngestSettingsCard } from "@/features/certificates/ingest-settings";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const { t, text, locale } = useI18n(),
    status = useStatus();
  const [task, setTask] = useState<string | null>(null);
  const reload = useAction(async () => {
    const result = await data(triggerReload());
    setTask(result.task_id);
  });
  const progress = useQuery({
    queryKey: ["reload", task],
    queryFn: () => data(getReloadStatus(task!)),
    enabled: !!task,
    refetchInterval: (query) =>
      query.state.data?.status === "completed" ||
      query.state.data?.status === "failed"
        ? false
        : 2000,
  });
  const pending =
    reload.isPending ||
    (!!task &&
      (!progress.data || progress.data.status === "running") &&
      !progress.error);
  const tab = params.get("tab") ?? "runtime";
  return (
    <Page
      title={t("nav.status")}
      description={text(
        "管理服务运行状态与配置导入导出。FRP 版本下载已移至「版本下载」。",
        "Manage the running service and configuration import/export. FRP downloads moved to “FRP downloads”.",
      )}
      actions={
        <Button
          variant="secondary"
          label={t("common.refresh")}
          icon={<AppIcon name="refresh" />}
          isDisabled={status.isFetching}
          onClick={() => void status.refetch()}
        />
      }
    >
      <TabList
        role="tablist"
        value={tab}
        onChange={(value) => setParams({ tab: value })}
        hasDivider
      >
        <Tab
          value="runtime"
          label={text("运行状态", "Runtime")}
          panelId="settings-runtime"
        />
        <Tab
          value="transfer"
          label={text("导入导出", "Import & export")}
          panelId="settings-transfer"
        />
        <Tab
          value="certificates"
          label={text("证书通道", "Certificate channels")}
          panelId="settings-certificates"
        />
      </TabList>
      {tab === "runtime" && (
        <VStack gap={6} id="settings-runtime" role="tabpanel">
          <ErrorState error={status.error} retry={() => void status.refetch()} />
          <Card>
            <VStack gap={4}>
              <HStack justify="between" align="start" wrap="wrap" gap={4}>
                <VStack gap={1}>
                  <Heading level={2}>
                    {text("服务概览", "Service overview")}
                  </Heading>
                  <Text type="supporting">
                    {text(
                      "查看当前配置规模及服务运行时间。",
                      "Configuration totals and current service uptime.",
                    )}
                  </Text>
                </VStack>
                <ActionButton
                  variant="secondary"
                  busy={pending}
                  icon={<AppIcon name="refresh" />}
                  onClick={() => reload.mutate()}
                >
                  {t("app.reload")}
                </ActionButton>
              </HStack>
              <MetadataList columns={4} label={{ position: "top" }}>
                <MetadataListItem label={text("运行时间", "Uptime")}>
                  {status.data
                    ? formatDuration(status.data.uptime_secs, locale)
                    : "—"}
                </MetadataListItem>
                <MetadataListItem label={text("服务器", "Profiles")}>
                  {status.data?.total_profiles ?? "—"}
                </MetadataListItem>
                <MetadataListItem label={text("代理规则", "Proxies")}>
                  {status.data?.total_proxies ?? "—"}
                </MetadataListItem>
                <MetadataListItem label={text("访问者", "Visitors")}>
                  {status.data?.total_visitors ?? "—"}
                </MetadataListItem>
              </MetadataList>
            </VStack>
          </Card>
          {task && (
            <Banner
              status={
                progress.data?.status === "failed"
                  ? "error"
                  : progress.data?.status === "completed"
                    ? "success"
                    : "info"
              }
              title={
                progress.data?.status === "completed"
                  ? text("配置已重新加载", "Configuration reloaded")
                  : progress.data?.status === "failed"
                    ? text("重载失败", "Reload failed")
                    : text("正在重新加载配置", "Reloading configuration")
              }
              description={`${text("影响的服务器数量：", "Profiles affected: ")}${
                progress.data?.profiles_affected ?? "—"
              }`}
            />
          )}
          <ErrorState
            error={
              progress.error ||
              (progress.data?.errors.length
                ? new Error(progress.data.errors.join(", "))
                : null)
            }
          />
          <VStack gap={4}>
            <VStack gap={1}>
              <Heading level={2}>{text("FRP 进程", "FRP processes")}</Heading>
              <Text type="supporting">
                {text(
                  "查看每个服务器的进程与连接状态。",
                  "Process and connection health for each server.",
                )}
              </Text>
            </VStack>
            <ProcessTable processes={status.data?.processes ?? []} />
          </VStack>
        </VStack>
      )}
      {tab === "transfer" && (
        <div id="settings-transfer" role="tabpanel">
          <Transfer />
        </div>
      )}
      {tab === "certificates" && (
        <VStack gap={6} id="settings-certificates" role="tabpanel">
          <VStack gap={1}>
            <Heading level={2}>
              {text("证书接收端点", "Certificate ingest endpoint")}
            </Heading>
            <Text type="supporting">
              {text(
                "Certd 推送证书的目标地址。这是平台级设置：端口与推送地址在这里统一配置，单个证书用哪个通道在「证书」页决定。",
                "Where Certd pushes certificates. This is a platform-wide setting: the port and push URL are configured here, while each certificate chooses its channel on the Certificates page.",
              )}
            </Text>
          </VStack>
          <IngestSettingsCard />
        </VStack>
      )}
    </Page>
  );
}
