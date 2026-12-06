import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  deleteProfile,
  getProfileRuntime,
  getProxyStatus,
  replaceProfileProxies,
  startProfile,
  stopProfile,
} from "@/api/profiles";
import { getMetricsHistory } from "@/api/metrics";
import type { FrpsProfile, LocalProxy } from "@/api/types";
import {
  command,
  data,
  useAction,
  useBindings,
  useProfiles,
  useProxies,
} from "@/hooks/api";
import { useI18n } from "@/i18n";
import { AppIcon } from "@/components/icon/AppIcon";
import { ActionButton } from "@/components/common/action-button";
import {
  EmptyState,
  ErrorState,
  Page,
  PageLoading,
} from "@/components/common/page";
import { DeleteDialog, EditorDialog } from "@/components/common/dialogs";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { formatBytes } from "@/i18n/format";
import { trafficAnalysis } from "@/features/overview/traffic-data";

export default function Bindings() {
  const { t, text } = useI18n(),
    profiles = useProfiles(),
    proxies = useProxies(),
    bindings = useBindings();
  const metrics = useQuery({
    queryKey: ["metrics"],
    queryFn: () => data(getMetricsHistory()),
    refetchInterval: (query) =>
      query.state.fetchFailureCount ? 30000 : 5000,
  });
  const [active, setActive] = useState<FrpsProfile | null>(null),
    [selected, setSelected] = useState<number[]>([]),
    [search, setSearch] = useState(""),
    [deleting, setDeleting] = useState<FrpsProfile | null>(null);
  const save = useAction(
    () => data(replaceProfileProxies(active!.id!, selected)),
    t("binding.assignmentSaved"),
    () => setActive(null),
  );
  const remove = useAction(
    (id: number) => command(deleteProfile(id)),
    t("profile.deleteSuccess"),
    () => setDeleting(null),
  );
  const latestSample = metrics.data?.resources.at(-1);
  const trafficCutoff =
    (latestSample ? Date.parse(latestSample.timestamp) : Date.now()) -
    60 * 60_000;
  const collectionState = (profileId: number) =>
    metrics.data?.traffic_collection?.profiles.find(
      (profile) => profile.profile_id === profileId,
    )?.state;
  const assigned = (id: number) =>
    (bindings.data ?? [])
      .filter((binding) => binding.profile_id === id && binding.enabled)
      .map((binding) => binding.proxy_id);
  const visible = profiles.data ?? [];
  const filtered = (proxies.data ?? []).filter((proxy) =>
    `${proxy.name} ${proxy.proxy_type} ${proxy.local_ip} ${proxy.local_port}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <Page
      title={t("binding.assignments")}
      actions={
        <Button
          variant="primary"
          label={text("新建实例", "New instance")}
          icon={<AppIcon name="plus" />}
          href="/profiles/new"
        />
      }
    >
      <ErrorState
        error={profiles.error || proxies.error || bindings.error || metrics.error}
        retry={() => {
          void profiles.refetch();
          void proxies.refetch();
          void bindings.refetch();
          void metrics.refetch();
        }}
      />
      {profiles.isPending || proxies.isPending || bindings.isPending ? (
        <PageLoading />
      ) : !visible.length ? (
        <EmptyState title={t("binding.noProfiles")}>
          <Button
            variant="primary"
            label={t("profile.create")}
            icon={<AppIcon name="plus" />}
            href="/profiles/new"
          />
        </EmptyState>
      ) : (
        <VStack gap={4}>
          <VStack gap={3}>
            {visible.map((profile) => (
              <InstanceCard
                key={profile.id}
                profile={profile}
                proxies={(proxies.data ?? []).filter((proxy) =>
                  assigned(profile.id!).includes(proxy.id!),
                )}
                traffic={(metrics.data?.traffic ?? []).filter(
                  (sample) => sample.profile_id === profile.id,
                )}
                trafficCutoff={trafficCutoff}
                collectionState={collectionState(profile.id!)}
                onConfigure={() => {
                  setActive(profile);
                  setSelected(assigned(profile.id!));
                  setSearch("");
                }}
                onDelete={() => setDeleting(profile)}
              />
            ))}
          </VStack>
        </VStack>
      )}
      <EditorDialog
        open={!!active}
        title={t("binding.configureTitle", { name: active?.name ?? "" })}
        description={text(
          "勾选需要在该实例发布的代理。",
          "Choose the proxies to publish through this instance.",
        )}
        busy={save.isPending}
        onClose={() => setActive(null)}
        width={640}
      >
        <VStack gap={4}>
          <TextInput
            label={t("binding.searchProxies")}
            isLabelHidden
            type="search"
            startIcon={<AppIcon name="search" />}
            placeholder={t("binding.searchProxies")}
            value={search}
            onChange={setSearch}
          />
          <div className="max-h-80 overflow-auto rounded-lg border border-border">
            {filtered.length ? (
              <List density="compact">
                {filtered.map((proxy) => (
                  <ListItem
                    key={proxy.id}
                    label={proxy.name}
                    description={
                      <Text type="supporting">
                        {proxy.local_ip}:{proxy.local_port}
                      </Text>
                    }
                    endContent={
                      <HStack gap={3} align="center">
                        <Badge
                          variant="neutral"
                          label={proxy.proxy_type.toUpperCase()}
                        />
                        <CheckboxInput
                          label={proxy.name}
                          isLabelHidden
                          value={selected.includes(proxy.id!)}
                          isDisabled={save.isPending}
                          onChange={(checked) =>
                            setSelected((old) =>
                              checked
                                ? [...old, proxy.id!]
                                : old.filter((id) => id !== proxy.id),
                            )
                          }
                        />
                      </HStack>
                    }
                  />
                ))}
              </List>
            ) : (
              <EmptyState title={t("binding.noMatchingProxies")} />
            )}
          </div>
          <HStack
            justify="between"
            align="center"
            wrap="wrap"
            gap={3}
            className="border-t border-border pt-4"
          >
            <Text color="secondary">
              {t("binding.selectedCount", { count: selected.length })}
            </Text>
            <HStack gap={2}>
              <Button
                variant="secondary"
                label={t("common.cancel")}
                isDisabled={save.isPending}
                onClick={() => setActive(null)}
              />
              <ActionButton
                variant="primary"
                busy={save.isPending}
                icon={<AppIcon name="check" />}
                onClick={() => save.mutate()}
              >
                {t("common.save")}
              </ActionButton>
            </HStack>
          </HStack>
        </VStack>
      </EditorDialog>
      <DeleteDialog
        open={!!deleting}
        title={t("profile.delete")}
        description={t("profile.deleteConfirm", {
          name: deleting?.name ?? "",
        })}
        busy={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting?.id && remove.mutate(deleting.id)}
      />
    </Page>
  );
}

function InstanceCard({
  profile,
  proxies,
  traffic,
  trafficCutoff,
  collectionState,
  onConfigure,
  onDelete,
}: {
  profile: FrpsProfile;
  proxies: LocalProxy[];
  traffic: import("@/api/types").TrafficSample[];
  trafficCutoff: number;
  collectionState?: string;
  onConfigure: () => void;
  onDelete: () => void;
}) {
  const { t, text, locale } = useI18n();
  const runtime = useQuery({
    queryKey: ["runtime", profile.id],
    queryFn: () => data(getProfileRuntime(profile.id!)),
    refetchInterval: 5000,
  });
  // Per-proxy truth comes from frpc: a proxy can be rejected by frps while the
  // process itself is healthy. Only ask while the instance is running.
  const statuses = useQuery({
    queryKey: ["proxy-status", profile.id],
    queryFn: () => data(getProxyStatus(profile.id!)),
    refetchInterval: 5000,
    enabled: !!runtime.data?.running,
  });
  const action = useAction((kind: "start" | "stop") =>
    data(
      kind === "start" ? startProfile(profile.id!) : stopProfile(profile.id!),
    ),
  );
  const state = runtime.data;
  const running = !!state?.running;
  const live = statuses.data?.available
    ? statuses.data.proxies.filter((proxy) => proxy.status === "running").length
    : undefined;
  const enabled = state?.enabled_proxy_count ?? proxies.length;
  const trafficSummary = trafficAnalysis(traffic, trafficCutoff);
  const trafficLabel =
    collectionState === "collecting"
      ? text("采集中", "Collecting")
      : collectionState
        ? text("采集不可用", "Unavailable")
        : text("未采集", "Not collecting");
  const label = runtime.isPending
    ? text("正在连接", "Connecting")
    : runtime.error
      ? text("状态未知", "Unknown")
      : running
        ? t("binding.profileRunning")
        : state?.desired_running
          ? t("binding.profileOffline")
          : !proxies.length
            ? t("binding.profileUnconfigured")
            : t("binding.profileStoppedState");
  return (
    <Card padding={0}>
      <div className="flex items-start gap-4 p-5">
        <span
          className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full"
          style={{
            backgroundColor: running
              ? "var(--color-success-muted)"
              : "var(--color-background-muted)",
            color: running
              ? "var(--color-text-success)"
              : "var(--color-text-secondary)",
          }}
        >
          <AppIcon name={running ? "check" : "stop"} size={20} />
        </span>
        <VStack gap={2} className="min-w-0 flex-1">
          <HStack justify="between" align="start" gap={3} wrap="wrap">
            <HStack gap={2} align="center" wrap="wrap">
              <Heading level={3}>{profile.name}</Heading>
              <Badge variant="neutral" label="frpc" />
              {state?.config_pending && (
                <Badge variant="warning" label={t("binding.updateRequired")} />
              )}
            </HStack>
            <ActionButton
              variant={running ? "destructive" : "primary"}
              size="sm"
              busy={action.isPending}
              disabled={
                runtime.isPending ||
                !!runtime.error ||
                (!running && !proxies.length)
              }
              icon={<AppIcon name={running ? "stop" : "play"} />}
              onClick={() => action.mutate(running ? "stop" : "start")}
            >
              {running ? t("binding.stopProfile") : t("binding.startProfile")}
            </ActionButton>
          </HStack>
          <Text color={running ? "accent" : "secondary"}>
            {label}
            {running && state?.config_pending
              ? ` · ${t("binding.updateRequired")}`
              : ""}
          </Text>
          <HStack gap={6} wrap="wrap">
            <HStack gap={2} align="center">
              <Text type="supporting">{t("binding.server")}</Text>
              <Text className="font-mono">
                {profile.server_addr}:{profile.server_port}
              </Text>
            </HStack>
            <HStack gap={2} align="center">
              <Text type="supporting">{text("代理", "Proxies")}</Text>
              <Text hasTabularNumbers>
                {enabled}/{proxies.length}{" "}
                {text("已启用", "enabled")}
                {live !== undefined
                  ? ` · ${live} ${text("在线", "live")}`
                  : ""}
              </Text>
            </HStack>
            <HStack gap={2} align="center">
              <Text type="supporting">{text("流量", "Traffic")}</Text>
              <Text hasTabularNumbers>
                ↓ {formatBytes(trafficSummary.receivedTotal, locale)} · ↑{" "}
                {formatBytes(trafficSummary.sentTotal, locale)}
              </Text>
              <Badge
                variant={
                  collectionState === "collecting" ? "success" : "neutral"
                }
                label={trafficLabel}
              />
            </HStack>
          </HStack>
          <ErrorState
            error={runtime.error}
            retry={() => void runtime.refetch()}
          />
        </VStack>
      </div>
      <div className="border-t border-border px-3 py-1.5">
        <HStack gap={1} wrap="wrap">
          <Button
            variant="ghost"
            size="sm"
            label={t("binding.configure")}
            icon={<AppIcon name="status" />}
            onClick={onConfigure}
          />
          <Button
            variant="ghost"
            size="sm"
            label={t("common.edit")}
            icon={<AppIcon name="edit" />}
            href={`/profiles/${profile.id}`}
          />
          <Button
            variant="ghost"
            size="sm"
            label={t("nav.logs")}
            icon={<AppIcon name="logs" />}
            href={`/logs?profile=${profile.id}`}
          />
          <Button
            variant="ghost"
            size="sm"
            label={t("common.delete")}
            icon={<AppIcon name="trash" />}
            onClick={onDelete}
          />
        </HStack>
      </div>
    </Card>
  );
}
