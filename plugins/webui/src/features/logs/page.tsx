import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useToast } from "@astryxdesign/core/Toast";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { HStack } from "@astryxdesign/core/HStack";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { getLogs } from "@/api/logs";
import { data, useProfiles } from "@/hooks/api";
import { useI18n } from "@/i18n";
import { formatLogLines } from "@/components/logs/format";
import { AppIcon } from "@/components/icon/AppIcon";
import { Choice, ErrorState, Page } from "@/components/common/page";

export default function Logs() {
  const { t, text, locale } = useI18n(),
    profiles = useProfiles();
  const [params] = useSearchParams();
  const showToast = useToast();
  const [profile, setProfile] = useState(params.get("profile") ?? ""),
    [stream, setStream] = useState("combined"),
    [lines, setLines] = useState("200"),
    [search, setSearch] = useState(""),
    [cleared, setCleared] = useState(0);
  const scoped = profiles.data ?? [];
  const selected = Number(profile) || scoped[0]?.id || null;
  const query = useQuery({
    queryKey: ["logs", selected, stream, lines],
    queryFn: () =>
      data(
        getLogs(selected!, {
          lines: Number(lines),
          log_type: stream as "combined" | "stdout" | "stderr",
        }),
      ),
    enabled: !!selected,
    refetchOnWindowFocus: false,
  });
  const content =
    query.dataUpdatedAt > cleared ? (query.data?.content ?? "") : "";
  const items = useMemo(
    () =>
      formatLogLines(content).filter((row) =>
        row.text.toLowerCase().includes(search.toLowerCase()),
      ),
    [content, search],
  );
  const parent = useRef<HTMLDivElement>(null);
  const virtual = useVirtualizer({
    count: items.length,
    getScrollElement: () => parent.current,
    estimateSize: () => 28,
    overscan: 12,
  });
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${query.data?.profile_name ?? "frpc"}-${stream}.log`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Page
      title={t("nav.logs")}
      description={text(
        "筛选运行日志，定位连接与配置问题。",
        "Inspect runtime output and troubleshoot connections.",
      )}
      actions={
        <>
          <Button
            variant="secondary"
            label={text("下载", "Download")}
            icon={<AppIcon name="download" />}
            isDisabled={!content}
            onClick={download}
          />
          <Button
            variant="primary"
            label={t("common.refresh")}
            icon={<AppIcon name="refresh" />}
            isDisabled={!selected}
            isLoading={query.isFetching}
            onClick={() => {
              setCleared(0);
              void query.refetch();
            }}
          />
        </>
      }
    >
      <ErrorState
        error={query.error || profiles.error}
        retry={() => {
          void profiles.refetch();
          void query.refetch();
        }}
      />
      <HStack gap={3} wrap="wrap" align="end">
        <Choice
          label={t("logs.selectProfile")}
          value={selected ?? ""}
          options={scoped.map((item) => ({
            label: item.name,
            value: item.id!,
          }))}
          width={224}
          onChange={(value) => {
            setProfile(value);
            setCleared(0);
          }}
        />
        <Choice
          label={text("日志行数", "Lines")}
          value={lines}
          options={["100", "200", "500", "1000"].map((value) => ({
            value,
            label: text(`最近 ${value} 行`, `Last ${value} lines`),
          }))}
          onChange={setLines}
          width={144}
        />
        <TextInput
          label={t("common.search")}
          isLabelHidden
          type="search"
          startIcon={<AppIcon name="search" />}
          placeholder={text("搜索日志…", "Search logs…")}
          value={search}
          onChange={setSearch}
          width={320}
        />
      </HStack>
      <Card padding={0}>
        <HStack
          justify="between"
          wrap="wrap"
          gap={2}
          className="border-b border-border px-3 py-2"
        >
          <TabList
            role="tablist"
            value={stream}
            onChange={(value) => {
              setStream(value);
              setCleared(0);
            }}
          >
            {["combined", "stdout", "stderr"].map((value) => (
              <Tab
                key={value}
                value={value}
                label={t(`logs.${value}` as "logs.combined")}
                panelId="log-output"
              />
            ))}
          </TabList>
          <HStack gap={1}>
            <Button
              variant="ghost"
              size="sm"
              label={text("复制", "Copy")}
              icon={<AppIcon name="copy" />}
              isDisabled={!content}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(content);
                  showToast({ body: text("日志已复制", "Logs copied") });
                } catch {
                  showToast({
                    body: text("复制失败", "Copy failed"),
                    type: "error",
                  });
                }
              }}
            />
            <Button
              variant="ghost"
              size="sm"
              label={text("清空", "Clear")}
              isDisabled={!content}
              onClick={() => setCleared(Date.now())}
            />
          </HStack>
        </HStack>
        <div
          ref={parent}
          id="log-output"
          tabIndex={0}
          role="tabpanel"
          aria-label={text("日志输出", "Log output")}
          className="log-console h-[58vh] min-h-80 overflow-auto py-3"
          style={{ backgroundColor: "#09090b", color: "#e4e4e7" }}
        >
          {!items.length ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-sm">
              <AppIcon name="logs" size={24} />
              <Text type="supporting">
                {query.isFetching
                  ? text("正在读取日志…", "Loading logs…")
                  : !selected
                    ? text(
                        "选择一个服务器以查看日志",
                        "Select a server to view logs",
                      )
                    : text("没有匹配的日志", "No matching log entries")}
              </Text>
            </div>
          ) : (
            <div
              style={{
                height: virtual.getTotalSize(),
                position: "relative",
                width: "100%",
              }}
            >
              {virtual.getVirtualItems().map((virtualRow) => {
                const row = items[virtualRow.index]!;
                return (
                  <div
                    key={row.id}
                    data-index={virtualRow.index}
                    ref={virtual.measureElement}
                    className="absolute left-0 top-0 flex w-full items-start font-mono text-xs leading-7 hover:bg-white/5"
                    style={{ transform: `translateY(${virtualRow.start}px)` }}
                  >
                    <span className="w-12 shrink-0 select-none pr-3 text-right opacity-50">
                      {row.number}
                    </span>
                    <span
                      className="min-w-0 flex-1 whitespace-pre-wrap break-all border-l px-4"
                      style={{ borderColor: "#27272a" }}
                      dangerouslySetInnerHTML={{ __html: row.html }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <HStack
          justify="between"
          gap={3}
          className="border-t border-border px-4 py-2.5"
        >
          <Text type="supporting">
            {text(`${items.length} 行`, `${items.length} entries`)}
          </Text>
          <Text type="supporting">
            {query.dataUpdatedAt
              ? new Date(query.dataUpdatedAt).toLocaleTimeString(locale)
              : "—"}
          </Text>
        </HStack>
      </Card>
    </Page>
  );
}
