import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getProfileRuntime,
  getProxyStatus,
  replaceProfileProxies,
  startProfile,
  stopProfile,
} from "@/api/profiles";
import type { FrpsProfile, LocalProxy } from "@/api/types";
import {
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
  RuntimeBadge,
} from "@/components/common/page";
import { EditorDialog } from "@/components/common/dialogs";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";

export default function Bindings() {
  const { t, text } = useI18n(),
    profiles = useProfiles(),
    proxies = useProxies(),
    bindings = useBindings();
  const [active, setActive] = useState<FrpsProfile | null>(null),
    [selected, setSelected] = useState<number[]>([]),
    [search, setSearch] = useState("");
  const save = useAction(
    () => data(replaceProfileProxies(active!.id!, selected)),
    t("binding.assignmentSaved"),
    () => setActive(null),
  );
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
      description={text(
        "将代理分配到服务器，并管理每个连接的运行状态。",
        "Assign proxies to servers and control each connection.",
      )}
      actions={
        <Button
          variant="secondary"
          label={t("nav.proxies")}
          icon={<AppIcon name="proxies" />}
          href="/proxies"
        />
      }
    >
      <ErrorState
        error={profiles.error || proxies.error || bindings.error}
        retry={() => {
          void profiles.refetch();
          void proxies.refetch();
          void bindings.refetch();
        }}
      />
      {profiles.isPending || proxies.isPending || bindings.isPending ? (
        <PageLoading />
      ) : !visible.length ? (
        <Card>
          <EmptyState
            icon="profiles"
            title={t("binding.noProfiles")}
            description={text(
              "先添加一个服务器，再将本地代理分配给它。",
              "Add a server, then assign your local proxies to it.",
            )}
          >
            <Button
              variant="primary"
              label={t("profile.create")}
              icon={<AppIcon name="plus" />}
              href="/profiles/new"
            />
          </EmptyState>
        </Card>
      ) : (
        <Grid columns={{ minWidth: 380 }} gap={4}>
          {visible.map((profile) => (
            <Assignment
              key={profile.id}
              profile={profile}
              proxies={(proxies.data ?? []).filter((proxy) =>
                assigned(profile.id!).includes(proxy.id!),
              )}
              onConfigure={() => {
                setActive(profile);
                setSelected(assigned(profile.id!));
                setSearch("");
              }}
            />
          ))}
        </Grid>
      )}
      <EditorDialog
        open={!!active}
        title={t("binding.configureTitle", { name: active?.name ?? "" })}
        description={text(
          "勾选需要在该服务器发布的代理。",
          "Choose the proxies to publish through this server.",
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
    </Page>
  );
}

function Assignment({
  profile,
  proxies,
  onConfigure,
}: {
  profile: FrpsProfile;
  proxies: LocalProxy[];
  onConfigure: () => void;
}) {
  const { t, text } = useI18n();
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
  const statusFor = (name: string) =>
    statuses.data?.available
      ? statuses.data.proxies.find((proxy) => proxy.name === name)
      : undefined;
  const action = useAction((kind: "start" | "stop") =>
    data(
      kind === "start" ? startProfile(profile.id!) : stopProfile(profile.id!),
    ),
  );
  const state = runtime.data;
  const label = runtime.isPending
    ? text("正在连接", "Connecting")
    : runtime.error
      ? text("状态未知", "Unknown")
      : state?.running
        ? t("binding.profileRunning")
        : state?.desired_running
          ? t("binding.profileOffline")
          : !proxies.length
            ? t("binding.profileUnconfigured")
            : t("binding.profileStoppedState");
  return (
    <Card>
      <VStack gap={4}>
        <HStack justify="between" align="start" gap={3} wrap="wrap">
          <VStack gap={1}>
            <Heading level={3}>{profile.name}</Heading>
            <Text type="supporting">
              {profile.server_addr}:{profile.server_port}
            </Text>
          </VStack>
          <RuntimeBadge running={state?.running}>{label}</RuntimeBadge>
        </HStack>
        <ErrorState
          error={runtime.error}
          retry={() => void runtime.refetch()}
        />
        {state?.config_pending && (
          <Banner
            status="info"
            title={t("binding.updateRequired")}
            description={t("binding.updateRequiredDescription")}
          />
        )}
        <Divider />
        <HStack justify="between" align="center">
          <Text type="supporting">{t("binding.assignedProxies")}</Text>
          <Badge variant="neutral" label={String(proxies.length)} />
        </HStack>
        {proxies.length ? (
          <List density="compact" hasDividers>
            {proxies.map((proxy) => {
              const live = statusFor(proxy.name);
              return (
                <ListItem
                  key={proxy.id}
                  label={proxy.name}
                  startContent={<AppIcon name="proxies" />}
                  description={
                    <Text type="supporting">
                      {proxy.proxy_type.toUpperCase()} :{proxy.local_port}
                    </Text>
                  }
                  endContent={
                    live ? (
                      <HStack gap={2} align="center">
                        <Text type="supporting">
                          {live.remote_addr || `:${proxy.local_port}`}
                        </Text>
                        <Badge
                          variant={live.status === "running" ? "success" : "error"}
                          label={
                            live.status === "running"
                              ? text("运行中", "Running")
                              : live.status || text("异常", "Error")
                          }
                        />
                      </HStack>
                    ) : undefined
                  }
                />
              );
            })}
          </List>
        ) : (
          <Text color="secondary">{t("binding.noAssignedProxies")}</Text>
        )}
        <Divider />
        <HStack justify="between" wrap="wrap" gap={2}>
          <Button
            variant="secondary"
            size="sm"
            label={t("binding.configure")}
            icon={<AppIcon name="status" />}
            aria-label={`${t("binding.configure")} ${profile.name}`}
            onClick={onConfigure}
          />
          <HStack gap={2}>
            {(state?.running || state?.desired_running) && (
              <ActionButton
                variant="secondary"
                size="sm"
                busy={action.isPending}
                icon={<AppIcon name="stop" />}
                onClick={() => action.mutate("stop")}
              >
                {t("binding.stopProfile")}
              </ActionButton>
            )}
            <ActionButton
              variant="primary"
              size="sm"
              busy={action.isPending}
              disabled={
                runtime.isPending || !!runtime.error || !proxies.length
              }
              icon={<AppIcon name={state?.running ? "refresh" : "play"} />}
              onClick={() => action.mutate("start")}
            >
              {state?.running
                ? state.config_pending
                  ? t("binding.applyUpdate")
                  : t("app.reload")
                : t("binding.startProfile")}
            </ActionButton>
          </HStack>
        </HStack>
      </VStack>
    </Card>
  );
}
