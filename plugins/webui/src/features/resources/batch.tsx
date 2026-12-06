import { useMemo, useState } from "react";
import { useToast } from "@astryxdesign/core/Toast";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Grid } from "@astryxdesign/core/Grid";
import { Text } from "@astryxdesign/core/Text";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { apiPost } from "@/api/client";
import type { LocalProxy } from "@/api/types";
import { data, useAction } from "@/hooks/api";
import { useI18n } from "@/i18n";
import { defaultProxy, parsePortSpec } from "@/lib/entities";
import { EditorDialog } from "@/components/common/dialogs";
import { ActionButton } from "@/components/common/page";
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
    [prefix, setPrefix] = useState("tcp"),
    [ip, setIp] = useState("127.0.0.1"),
    [submitted, setSubmitted] = useState(false),
    [specTouched, setSpecTouched] = useState(false),
    [specFocused, setSpecFocused] = useState(false);

  const parsed = useMemo(() => {
    if (!spec.trim()) return { ports: [] as number[], error: null };
    try {
      return { ports: parsePortSpec(spec), error: null };
    } catch (error) {
      return {
        ports: [] as number[],
        error:
          error instanceof Error && error.message === "too_many"
            ? t("proxy.batchTooMany")
            : t("proxy.batchInvalid"),
      };
    }
  }, [spec, t]);

  const names = parsed.ports.map((port) => `${prefix.trim()}-${port}`);
  const conflicts = names.filter((name) =>
    existing.some((proxy) => proxy.name === name),
  );
  const summary =
    names.length === 1
      ? names[0]
      : names.length > 1
        ? `${names[0]} … ${names[names.length - 1]}`
        : "";
  const invalid =
    !prefix.trim() || !ip.trim() || !parsed.ports.length || !!parsed.error;
  const showSpecError =
    !!parsed.error && !specFocused && (submitted || specTouched);
  const showPrefixConflict = conflicts.length > 0;

  const create = useAction(
    async () => {
      if (invalid || conflicts.length)
        throw new Error(
          conflicts.length
            ? t("proxy.batchConflict", { ports: conflicts.join(", ") })
            : t("proxy.batchInvalid"),
        );
      let created = 0;
      try {
        for (const port of parsed.ports) {
          await data(
            apiPost("/proxies", {
              ...defaultProxy(),
              name: `${prefix.trim()}-${port}`,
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
      return created;
    },
    undefined,
    () => {
      showToast({
        body: t("proxy.batchSuccess", { count: parsed.ports.length }),
      });
      onClose();
    },
  );

  return (
    <EditorDialog
      open
      title={text("批量创建端口代理", "Batch create port proxies")}
      description=""
      busy={create.isPending}
      onClose={onClose}
      width={620}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
          if (invalid || conflicts.length) return;
          create.mutate();
        }}
      >
        <fieldset disabled={create.isPending}>
          <div className="space-y-5">
            <Grid columns={2} gap={4}>
              <Selector
                label={t("proxy.type")}
                value={type}
                onChange={(next) => {
                  if (!next) return;
                  setType(next);
                  if (prefix === "tcp" || prefix === "udp") setPrefix(next);
                }}
                options={["tcp", "udp"].map((value) => ({
                  value,
                  label: value.toUpperCase(),
                }))}
              />
              <TextInput
                label={text("名称前缀 *", "Name prefix *")}
                value={prefix}
                aria-required
                status={
                  submitted && !prefix.trim()
                    ? {
                        type: "error",
                        message: text("请填写代理名称前缀", "A name prefix is required"),
                      }
                    : undefined
                }
                onChange={setPrefix}
              />
            </Grid>
            <TextInput
              label={text("端口列表或区间 *", "Ports or ranges *")}
              value={spec}
              aria-required
              placeholder="8080, 9000-9005"
              status={
                showSpecError
                  ? { type: "error", message: parsed.error ?? "" }
                  : undefined
              }
              onFocus={() => setSpecFocused(true)}
              onBlur={() => {
                setSpecFocused(false);
                setSpecTouched(true);
              }}
              onChange={setSpec}
            />
            <TextInput
              label={`${t("proxy.localIp")} *`}
              value={ip}
              aria-required
              status={
                submitted && !ip.trim()
                  ? {
                      type: "error",
                      message: text("请填写本地 IP", "Local IP is required"),
                    }
                  : undefined
              }
              onChange={setIp}
            />
            {(!!parsed.ports.length || showPrefixConflict) && (
            <Card elevation="none" variant="muted">
              <VStack gap={2}>
                <Text weight="semibold">
                  {text("将要创建", "What will be created")}
                </Text>
                {parsed.error ? (
                  <Text type="supporting">{text("端口格式有误", "Ports are invalid")}</Text>
                ) : !parsed.ports.length ? null : (
                  <>
                    <Text>
                      {text(
                        `${names.length} 个 ${type.toUpperCase()} 代理：`,
                        `${names.length} ${type.toUpperCase()} proxies: `,
                      )}
                      <Text weight="medium" className="font-mono">
                        {summary}
                      </Text>
                    </Text>
                    <Text type="supporting">
                      {text(
                        `本地 ${ip.trim()}:端口 → FRPS 远程端口（相同端口）`,
                        `Local ${ip.trim()}:port → FRPS remote port (same port)`,
                      )}
                    </Text>
                    {showPrefixConflict && (
                      <Text color="primary" role="alert">
                        {t("proxy.batchConflict", { ports: conflicts.join(", ") })}
                      </Text>
                    )}
                  </>
                )}
              </VStack>
            </Card>
            )}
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
            disabled={invalid || conflicts.length > 0}
            icon={<AppIcon name="plus" />}
          >
            {text(
              names.length ? `创建 ${names.length} 个代理` : "创建",
              names.length ? `Create ${names.length} proxies` : "Create",
            )}
          </ActionButton>
        </HStack>
      </form>
    </EditorDialog>
  );
}
