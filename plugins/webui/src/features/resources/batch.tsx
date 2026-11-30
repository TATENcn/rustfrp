import { useState } from "react";
import { useToast } from "@astryxdesign/core/Toast";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { TextInput } from "@astryxdesign/core/TextInput";
import { apiPost } from "@/api/client";
import type { LocalProxy } from "@/api/types";
import { data, useAction } from "@/hooks/api";
import { useI18n } from "@/i18n";
import { defaultProxy, parsePortSpec } from "@/lib/entities";
import { EditorDialog } from "@/components/common/dialogs";
import { ActionButton, Choice } from "@/components/common/page";
import { AppIcon } from "@/components/icon/AppIcon";

export function BatchDialog({
  existing,
  onClose,
}: {
  existing: LocalProxy[];
  onClose: () => void;
}) {
  const { t, text } = useI18n();
  const showToast = useToast();
  const [spec, setSpec] = useState(""),
    [type, setType] = useState("tcp"),
    [ip, setIp] = useState("127.0.0.1");
  const create = useAction(
    async () => {
      let ports: number[];
      try {
        ports = parsePortSpec(spec);
      } catch (error) {
        throw new Error(
          t(
            error instanceof Error && error.message === "too_many"
              ? "proxy.batchTooMany"
              : "proxy.batchInvalid",
          ),
        );
      }
      if (!ports.length || !ip.trim()) throw new Error(t("proxy.batchInvalid"));
      const conflicts = ports.filter((port) =>
        existing.some((proxy) => proxy.name === `${type}-${port}`),
      );
      if (conflicts.length)
        throw new Error(
          t("proxy.batchConflict", { ports: conflicts.join(", ") }),
        );
      let created = 0;
      try {
        for (const port of ports) {
          await data(
            apiPost("/proxies", {
              ...defaultProxy(),
              name: `${type}-${port}`,
              proxy_type: type,
              local_ip: ip.trim(),
              local_port: port,
              remote_port: port,
            }),
          );
          created++;
        }
      } catch {
        throw new Error(t("proxy.batchPartial", { created }));
      }
      showToast({ body: t("proxy.batchSuccess", { count: created }) });
    },
    undefined,
    onClose,
  );
  return (
    <EditorDialog
      open
      title={t("proxy.batchCreate")}
      description={text(
        "一次添加多个 TCP 或 UDP 端口映射。",
        "Create multiple TCP or UDP port mappings at once.",
      )}
      busy={create.isPending}
      onClose={onClose}
      width={560}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          create.mutate();
        }}
      >
        <fieldset disabled={create.isPending}>
          <div className="space-y-5">
            <TextInput
              label={t("proxy.batchPorts")}
              value={spec}
              isRequired
              placeholder="8080, 9000-9005"
              description={text(
                "支持单个端口、逗号列表或连续范围，最多 100 个。",
                "Single ports, comma-separated lists, or ranges. Up to 100 ports.",
              )}
              onChange={setSpec}
            />
            <Grid columns={2} gap={4}>
              <Choice
                label={t("proxy.type")}
                value={type}
                onChange={setType}
                options={["tcp", "udp"].map((value) => ({
                  value,
                  label: value.toUpperCase(),
                }))}
              />
              <TextInput
                label={t("proxy.localIp")}
                value={ip}
                isRequired
                onChange={setIp}
              />
            </Grid>
          </div>
        </fieldset>
        <HStack
          justify="end"
          gap={2}
          className="mt-6 border-t border-border pt-4"
        >
          <Button
            type="button"
            variant="secondary"
            label={t("common.cancel")}
            isDisabled={create.isPending}
            onClick={onClose}
          />
          <ActionButton
            type="submit"
            variant="primary"
            busy={create.isPending}
            icon={<AppIcon name="plus" />}
          >
            {t("common.save")}
          </ActionButton>
        </HStack>
      </form>
    </EditorDialog>
  );
}
