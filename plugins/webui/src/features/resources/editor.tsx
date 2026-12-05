import { useState } from "react";
import { useI18n } from "@/i18n";
import { useProfiles } from "@/hooks/api";
import {
  profileFields,
  proxyFields,
  visitorFields,
  type Field as FieldSchema,
} from "@/lib/fields";
import type { Entity, EntityKind } from "@/lib/entities";
import { ActionButton } from "@/components/common/action-button";
import { ErrorState } from "@/components/common/page";
import { AppIcon } from "@/components/icon/AppIcon";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import {
  CertificatePluginEditor,
  JsonTextArea,
  PluginTypeControl,
} from "./certificate-plugin";

const chinese: Record<string, string> = {
  name: "名称",
  server_addr: "服务器地址",
  server_port: "服务器端口",
  transport_protocol: "传输协议",
  auth_method: "认证方式",
  token: "Token",
  tls_enable: "启用 TLS",
  tls_cert_file: "TLS 证书路径",
  tls_key_file: "TLS 私钥路径",
  tls_trusted_ca_file: "可信 CA 路径",
  heartbeat_interval: "心跳间隔（秒）",
  heartbeat_timeout: "心跳超时（秒）",
  user: "用户前缀",
  login_fail_exit: "登录失败后退出",
  proxy_type: "协议类型",
  local_ip: "本地 IP",
  local_port: "本地端口",
  remote_port: "远程端口",
  use_encryption: "加密",
  use_compression: "压缩",
  custom_domains: "自定义域名",
  subdomain: "子域名",
  locations: "路径",
  http_user: "HTTP 用户名",
  http_password: "HTTP 密码",
  host_header_rewrite: "重写 Host 请求头",
  secret_key: "访问密钥",
  multiplexer: "复用器",
  visitor_type: "访问类型",
  server_name: "服务名称",
  server_user: "服务用户",
  bind_addr: "绑定地址",
  bind_port: "绑定端口",
  profile_id: "FRPS 配置",
  enabled: "启用",
  oidc_client_id: "OIDC 客户端 ID",
  oidc_client_secret: "OIDC 客户端密钥",
  oidc_token_endpoint_url: "OIDC Token 端点",
  oidc_audience: "OIDC Audience",
  oidc_scope: "OIDC Scope",
  client_id: "客户端标识",
  wire_protocol: "线协议版本",
  auth_additional_scopes: "额外认证范围",
  oidc_additional_params: "OIDC 附加端点参数",
  oidc_trusted_ca_file: "OIDC 可信 CA",
  oidc_insecure_skip_verify: "OIDC 跳过证书校验",
  oidc_proxy_url: "OIDC 代理地址",
  tls_server_name: "TLS 服务器名",
  tls_disable_custom_first_byte: "禁用自定义 TLS 首字节",
  start: "启动代理白名单",
  dns_server: "DNS 服务器",
  nat_hole_stun_server: "NAT 探测 STUN 服务器",
  virtual_net_address: "虚拟网络地址",
  log_level: "日志级别",
  log_max_days: "日志保留天数",
  xtcp_protocol: "XTCP 协议",
  keep_tunnel_open: "保持隧道常开",
  max_retries_an_hour: "每小时最大重试",
  min_retry_interval: "最小重试间隔（秒）",
  fallback_to: "回退 Visitor",
  fallback_timeout_ms: "回退超时（毫秒）",
  bandwidth_limit: "带宽限制",
  bandwidth_limit_mode: "限速位置",
  proxy_protocol_version: "Proxy Protocol 版本",
  health_check_type: "健康检查类型",
  health_check_interval_s: "健康检查间隔（秒）",
  health_check_timeout_s: "健康检查超时（秒）",
  health_check_max_failed: "健康检查失败上限",
  health_check_path: "健康检查路径",
  allow_users: "允许的用户",
  nat_traversal_disable_assisted_addrs: "禁用辅助地址（XTCP）",
  route_by_http_user: "按 HTTP 用户路由",
  request_headers: "请求头（JSON）",
  response_headers: "响应头（JSON）",
  annotations: "注解（JSON）",
  metadatas: "元数据（JSON）",
  plugin_config: "FRP 原生插件（JSON）",
};

export function ResourceEditor({
  kind,
  initial,
  busy,
  onSave,
  onCancel,
}: {
  kind: EntityKind;
  initial: Entity;
  busy?: boolean;
  onSave: (entity: Entity) => void;
  onCancel: () => void;
}) {
  const { t, text } = useI18n(),
    profiles = useProfiles();
  const [form, setForm] = useState<Record<string, unknown>>(() => {
    const value = { ...initial } as unknown as Record<string, unknown>;
    if (kind === "profiles" && initial.id) value.auth_method ??= "token";
    for (const key of [
      "custom_domains",
      "locations",
      "allow_users",
      "start",
      "auth_additional_scopes",
    ])
      if (Array.isArray(value[key]))
        value[key] = (value[key] as string[]).join(", ");
    return value;
  });
  const fields =
    kind === "profiles"
      ? profileFields
      : kind === "proxies"
        ? proxyFields
        : visitorFields;
  const connectionKeys: Record<string, true> = {
    name: true,
    server_addr: true,
    server_port: true,
    transport_protocol: true,
    proxy_type: true,
    local_ip: true,
    local_port: true,
    remote_port: true,
    visitor_type: true,
    server_name: true,
    server_user: true,
    bind_addr: true,
    bind_port: true,
    profile_id: true,
  };
  const sections = [
    {
      title: text("基本信息", "Connection"),
      description: text(
        "设置名称、连接地址与协议。",
        "Name, endpoint, and protocol for this connection.",
      ),
      fields: fields.filter((field) => field.key in connectionKeys),
    },
    {
      title: text("安全与选项", "Security & options"),
      description: text(
        "配置认证、加密和运行参数。",
        "Authentication, encryption, and runtime options.",
      ),
      fields: fields.filter((field) => !(field.key in connectionKeys)),
    },
  ];
  const update = (key: string, value: unknown) =>
    setForm((old) => ({ ...old, [key]: value }));

  function control(field: FieldSchema) {
    const value = form[field.key];
    const label = text(chinese[field.key] ?? field.label, field.label);
    const setValue = (next: unknown) => update(field.key, next);
    const visible = !field.when || field.when(form);
    if (!visible) return null;
    if (field.kind === "switch")
      return (
        <Switch
          key={field.key}
          label={label}
          value={!!value}
          isDisabled={busy}
          onChange={setValue}
        />
      );
    if (field.kind === "select")
      return (
        <SelectorField
          key={field.key}
          label={label}
          required={field.required}
          disabled={busy}
          value={
            field.key === "profile_id"
              ? Number(value) || ""
              : String(value ?? "")
          }
          options={
            field.key === "profile_id"
              ? (profiles.data ?? []).map((profile) => ({
                  value: profile.id!,
                  label: profile.name,
                }))
              : (field.options ?? []).map((option) => ({
                  value: option,
                  label: option.toUpperCase(),
                }))
          }
          onChange={(next) =>
            setValue(field.key === "profile_id" ? Number(next) : next)
          }
        />
      );
    if (field.kind === "number")
      return (
        <NumberInput
          key={field.key}
          label={label}
          value={value == null || value === "" ? null : Number(value)}
          min={field.min ?? null}
          max={field.max ?? null}
          isRequired={field.required}
          isDisabled={busy}
          hasClear
          onChange={(next) => setValue(next)}
        />
      );
    return (
      <TextInput
        key={field.key}
        label={label}
        type={field.kind === "password" ? "password" : "text"}
        value={String(value ?? "")}
        isRequired={field.required}
        isDisabled={busy}
        autoComplete={field.kind === "password" ? "new-password" : "off"}
        placeholder={
          field.kind === "list"
            ? text("使用逗号分隔", "Comma-separated")
            : field.key === "token" && initial.id
              ? t("profile.tokenKeep")
              : undefined
        }
        description={
          field.key === "token" && initial.id
            ? t("profile.tokenKeep")
            : undefined
        }
        onChange={setValue}
      />
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const payload = { ...form };
        // Optional select fields emit "" for "not set"; the API models absence
        // as null, and "" would be treated as a configured value downstream.
        for (const key of [
          "health_check_type",
          "proxy_protocol_version",
          "bandwidth_limit_mode",
          "wire_protocol",
          "log_level",
          "xtcp_protocol",
        ])
          if (typeof payload[key] === "string" && !payload[key]!.trim())
            payload[key] = null;
        for (const key of [
          "custom_domains",
          "locations",
          "allow_users",
          "start",
          "auth_additional_scopes",
        ])
          if (typeof payload[key] === "string")
            payload[key] = (payload[key] as string)
              .split(",")
              .map((value) => value.trim())
              .filter(Boolean);
        onSave(payload as unknown as Entity);
      }}
    >
      <VStack gap={6}>
        {kind === "visitors" && (
          <ErrorState
            error={profiles.error}
            retry={() => void profiles.refetch()}
          />
        )}
        {sections.map((section) => (
          <div key={section.title} className="border-t border-border pt-5">
            <VStack gap={4}>
              <VStack gap={1}>
                <Heading level={3}>{section.title}</Heading>
                <Text type="supporting">{section.description}</Text>
              </VStack>
              <Grid columns={{ minWidth: 260 }} gap={4}>
                {section.fields
                  .filter(
                    (field) =>
                      field.kind !== "switch" &&
                      field.key !== "plugin_config" &&
                      !field.key.startsWith("tls_"),
                  )
                  .map(control)}
              </Grid>
              {section.fields.some(
                (field) =>
                  field.kind === "switch" &&
                  field.key !== "tls_enable",
              ) && (
                <Grid columns={{ minWidth: 220 }} gap={4}>
                  {section.fields
                    .filter(
                      (field) =>
                        field.kind === "switch" && field.key !== "tls_enable",
                    )
                    .map(control)}
                </Grid>
              )}
              {section.fields.some((field) => field.key === "tls_enable") && (
                <Card elevation="none">
                  <VStack gap={4}>
                    {control(
                      section.fields.find(
                        (field) => field.key === "tls_enable",
                      )!,
                    )}
                    {!!form.tls_enable && (
                      <Grid columns={{ minWidth: 260 }} gap={4}>
                        {section.fields
                          .filter(
                            (field) =>
                              field.key.startsWith("tls_") &&
                              field.key !== "tls_enable",
                          )
                          .map(control)}
                      </Grid>
                    )}
                  </VStack>
                </Card>
              )}
            </VStack>
          </div>
        ))}
        {kind === "proxies" && (
          <div className="border-t border-border pt-5">
            <VStack gap={4}>
              <VStack gap={1}>
                <Heading level={3}>
                  {text("FRP 原生插件", "FRP client plugin")}
                </Heading>
                <Text type="supporting">
                  {text(
                    "https 代理需要在插件里指定证书路径；其它插件的完整参数仍在下方 JSON 中编辑。",
                    "An https proxy names its certificate files in the plugin. Other plugin fields stay editable as JSON below.",
                  )}
                </Text>
              </VStack>
              <CertificatePluginEditor
                value={form.plugin_config}
                busy={busy}
                onChange={(next) => update("plugin_config", next)}
              />
              <PluginTypeControl
                value={form.plugin_config}
                busy={busy}
                onChange={(next) => update("plugin_config", next)}
              />
              <JsonTextArea
                value={form.plugin_config}
                busy={busy}
                onChange={(next) => update("plugin_config", next)}
              />
            </VStack>
          </div>
        )}
        <HStack
          justify="end"
          gap={2}
          className="sticky bottom-0 z-10 border-t border-border pt-4 pb-1"
          style={{ backgroundColor: "var(--color-background-surface)" }}
        >
          <Button
            type="button"
            variant="secondary"
            label={t("common.cancel")}
            isDisabled={busy}
            onClick={onCancel}
          />
          <ActionButton
            type="submit"
            variant="primary"
            busy={busy}
            disabled={kind === "visitors" && !form.profile_id}
            icon={<AppIcon name="check" />}
          >
            {t("common.save")}
          </ActionButton>
        </HStack>
      </VStack>
    </form>
  );
}

function SelectorField({
  label,
  value,
  options,
  onChange,
  required,
  disabled,
}: {
  label: string;
  value: string | number;
  options: { value: string | number; label: string }[];
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
}) {
  return (
    <Selector
      label={label}
      value={String(value)}
      options={options.map((option) => ({
        value: String(option.value),
        label: option.label,
      }))}
      onChange={onChange}
      isRequired={required}
      isDisabled={disabled}
    />
  );
}
