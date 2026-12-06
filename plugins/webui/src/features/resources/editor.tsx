import { useRef, useState } from "react";
import { useI18n } from "@/i18n";
import { useProfiles } from "@/hooks/api";
import {
  profileFields,
  proxyFields,
  visitorFields,
  type Field as FieldSchema,
} from "@/lib/fields";
import { validateEntity } from "@/lib/validate";
import type { Entity, EntityKind } from "@/lib/entities";
import { ActionButton } from "@/components/common/action-button";
import { ErrorState } from "@/components/common/page";
import { AppIcon } from "@/components/icon/AppIcon";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Tab, TabList } from "@astryxdesign/core/TabList";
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
  locations: "URL 路径",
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
  log_to: "日志输出位置",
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
  dial_server_timeout: "拨号超时（秒）",
  dial_server_keepalive: "拨号 Keepalive（秒）",
  connect_server_local_ip: "连接源地址",
  proxy_url: "连接代理",
  pool_count: "连接池大小",
  tcp_mux: "TCP 多路复用",
  tcp_mux_keepalive_interval: "TCP 复用 Keepalive（秒）",
  quic_keepalive_period: "QUIC Keepalive（秒）",
  quic_max_idle_timeout: "QUIC 最大空闲时间（秒）",
  quic_max_incoming_streams: "QUIC 最大入站流",
  udp_packet_size: "UDP 包大小",
  includes: "包含目录",
  store_path: "动态配置存储路径",
  feature_gates: "功能开关（JSON）",
  oidc_additional_endpoint_params: "OIDC 附加端点参数（旧字段）",
};

const placeholderEn: Record<string, string> = {
  "profiles:name": "e.g. Shanghai node",
  "proxies:name": "e.g. internal web",
  "visitors:name": "e.g. home web",
  server_addr: "frp.example.com",
  token: "Must match auth.token on FRPS",
  connect_server_local_ip: "Leave blank to let the system choose",
  pool_count: "Leave blank for the default",
  tls_trusted_ca_file: "CA path when the FRPS certificate needs verification",
  user: "Avoids proxy name collisions between clients",
  client_id: "Generated automatically when blank",
  auth_additional_scopes: "HeartBeats, NewWorkConns",
  start: "Blank starts every proxy",
  nat_hole_stun_server: "stun.example.com:3478",
  virtual_net_address: "Requires featureGates.VirtualNet",
  includes: "/etc/frp/conf.d",
  store_path: "Directory for runtime dynamic configuration",
  log_to: "console or a log file path",
  fallback_to: "Name of another visitor to fall back to",
  server_user: "Fill when the proxy uses a user prefix",
  bind_port: "-1 picks a random local port",
  secret_key: "Must match the other side",
  server_name: "Must match the proxy name",
  remote_port: "e.g. 6000",
};

type GroupDef = {
  fields: string[];
  titleZh?: string;
  titleEn?: string;
  descriptionZh?: string;
  descriptionEn?: string;
  card?: boolean;
  when?: (form: Record<string, unknown>) => boolean;
  custom?: "plugin";
};

type TabDef = {
  value: string;
  labelZh: string;
  labelEn: string;
  descriptionZh: string;
  descriptionEn: string;
  groups: GroupDef[];
};

const PROFILE_TABS: TabDef[] = [
  {
    value: "server",
    labelZh: "服务器",
    labelEn: "Server",
    descriptionZh: "FRPS 地址与认证方式。",
    descriptionEn: "FRPS endpoint and authentication.",
    groups: [
      { fields: ["name", "server_addr", "server_port"] },
      { fields: ["auth_method"] },
      {
        fields: ["token"],
        titleZh: "Token 认证",
        titleEn: "Token authentication",
        descriptionZh: "与 FRPS 的 auth.token 保持一致。",
        descriptionEn: "Must match auth.token on FRPS.",
        card: true,
        when: (f) => f.auth_method === "token",
      },
      {
        fields: [
          "oidc_client_id",
          "oidc_client_secret",
          "oidc_token_endpoint_url",
          "oidc_audience",
          "oidc_scope",
        ],
        titleZh: "OIDC 认证",
        titleEn: "OIDC authentication",
        card: true,
        when: (f) => f.auth_method === "oidc",
      },
      {
        fields: [
          "oidc_additional_params",
          "oidc_trusted_ca_file",
          "oidc_insecure_skip_verify",
          "oidc_proxy_url",
        ],
        titleZh: "OIDC 高级",
        titleEn: "OIDC advanced",
        card: true,
        when: (f) => f.auth_method === "oidc",
      },
    ],
  },
  {
    value: "transport",
    labelZh: "传输",
    labelEn: "Transport",
    descriptionZh: "连接协议、心跳、连接池与 TLS。",
    descriptionEn: "Protocol, heartbeats, pooling, and TLS.",
    groups: [
      {
        fields: [
          "transport_protocol",
          "pool_count",
          "heartbeat_interval",
          "heartbeat_timeout",
          "tcp_mux",
          "tcp_mux_keepalive_interval",
          "dial_server_timeout",
          "dial_server_keepalive",
          "connect_server_local_ip",
          "proxy_url",
        ],
      },
      {
        fields: [
          "quic_keepalive_period",
          "quic_max_idle_timeout",
          "quic_max_incoming_streams",
        ],
        titleZh: "QUIC 参数",
        titleEn: "QUIC options",
        descriptionZh: "仅在传输协议为 QUIC 时生效。",
        descriptionEn: "Only used when the transport protocol is QUIC.",
        card: true,
        when: (f) => f.transport_protocol === "quic",
      },
      { fields: ["tls_enable"] },
      {
        fields: [
          "tls_cert_file",
          "tls_key_file",
          "tls_trusted_ca_file",
          "tls_server_name",
          "tls_disable_custom_first_byte",
        ],
        titleZh: "TLS 证书",
        titleEn: "TLS certificate",
        descriptionZh: "填写 frpc 读取的证书文件；通常只需要可信 CA 或客户端证书。",
        descriptionEn: "Files frpc reads. Usually only a trusted CA or client certificate is needed.",
        card: true,
        when: (f) => !!f.tls_enable,
      },
    ],
  },
  {
    value: "log",
    labelZh: "日志",
    labelEn: "Log",
    descriptionZh: "frpc 自身的日志输出。",
    descriptionEn: "frpc's own log output.",
    groups: [{ fields: ["log_to", "log_level", "log_max_days"] }],
  },
  {
    value: "advanced",
    labelZh: "高级",
    labelEn: "Advanced",
    descriptionZh: "不常用但完整保留的 FRP 选项。",
    descriptionEn: "Less common FRP options, kept complete.",
    groups: [
      {
        fields: [
          "user",
          "client_id",
          "wire_protocol",
          "login_fail_exit",
          "auth_additional_scopes",
          "start",
          "dns_server",
          "nat_hole_stun_server",
          "virtual_net_address",
          "udp_packet_size",
          "includes",
          "store_path",
          "feature_gates",
          "metadatas",
        ],
      },
    ],
  },
];

const PROXY_TABS: TabDef[] = [
  {
    value: "basic",
    labelZh: "基本",
    labelEn: "Basics",
    descriptionZh: "名称、类型与本地服务地址。",
    descriptionEn: "Name, type, and local service.",
    groups: [
      {
        fields: [
          "name",
          "proxy_type",
          "local_ip",
          "local_port",
          "remote_port",
          "use_encryption",
          "use_compression",
        ],
      },
    ],
  },
  {
    value: "protocol",
    labelZh: "协议选项",
    labelEn: "Protocol",
    descriptionZh: "只显示当前代理类型会用到的参数。",
    descriptionEn: "Only the options your proxy type uses.",
    groups: [
      {
        fields: [
          "custom_domains",
          "subdomain",
          "locations",
          "http_user",
          "http_password",
          "host_header_rewrite",
          "route_by_http_user",
          "request_headers",
          "response_headers",
        ],
        titleZh: "域名与 HTTP 路由",
        titleEn: "Domains and HTTP routing",
        descriptionZh: "HTTP / HTTPS 代理至少需要自定义域名或子域名。",
        descriptionEn: "HTTP and HTTPS proxies need custom domains or a subdomain.",
        card: true,
        when: (f) => ["http", "https"].includes(String(f.proxy_type)),
      },
      {
        fields: ["secret_key", "allow_users", "nat_traversal_disable_assisted_addrs"],
        titleZh: "访问控制",
        titleEn: "Access control",
        card: true,
        when: (f) => ["stcp", "xtcp", "sudp"].includes(String(f.proxy_type)),
      },
      {
        fields: ["multiplexer"],
        titleZh: "TCPMUX",
        titleEn: "TCPMUX",
        card: true,
        when: (f) => f.proxy_type === "tcpmux",
      },
      {
        fields: ["proxy_protocol_version"],
        titleZh: "TCP / UDP",
        titleEn: "TCP / UDP",
        card: true,
        when: (f) => ["tcp", "udp"].includes(String(f.proxy_type)),
      },
      {
        fields: ["bandwidth_limit", "bandwidth_limit_mode"],
        titleZh: "带宽限制",
        titleEn: "Bandwidth limit",
        descriptionZh: "填写带宽限制后才会出现限速位置。",
        descriptionEn: "The limit location appears once a bandwidth limit is set.",
        card: true,
      },
      {
        fields: [
          "health_check_type",
          "health_check_interval_s",
          "health_check_timeout_s",
          "health_check_max_failed",
          "health_check_path",
        ],
        titleZh: "健康检查",
        titleEn: "Health check",
        descriptionZh: "选择检查类型后展开对应参数。",
        descriptionEn: "Choose a check type to reveal its options.",
        card: true,
      },
    ],
  },
  {
    value: "plugin",
    labelZh: "插件",
    labelEn: "Plugin",
    descriptionZh: "HTTPS 终止、协议转换等 FRP 原生插件。",
    descriptionEn: "FRP-native plugins such as HTTPS termination and protocol conversion.",
    groups: [{ fields: [], custom: "plugin" }],
  },
  {
    value: "advanced",
    labelZh: "高级",
    labelEn: "Advanced",
    descriptionZh: "额外的 JSON 配置，留空即可。",
    descriptionEn: "Extra JSON configuration; leave empty unless needed.",
    groups: [{ fields: ["annotations", "metadatas"] }],
  },
];

const VISITOR_TABS: TabDef[] = [
  {
    value: "basic",
    labelZh: "基本",
    labelEn: "Basics",
    descriptionZh: "接入哪个服务，以及本地监听在哪里。",
    descriptionEn: "Which service to reach and where to listen locally.",
    groups: [
      {
        fields: [
          "name",
          "visitor_type",
          "server_name",
          "server_user",
          "bind_addr",
          "bind_port",
          "secret_key",
          "profile_id",
          "enabled",
          "use_encryption",
          "use_compression",
        ],
      },
    ],
  },
  {
    value: "xtcp",
    labelZh: "XTCP",
    labelEn: "XTCP",
    descriptionZh: "仅在访问类型为 XTCP 时使用。",
    descriptionEn: "Only used by XTCP visitors.",
    groups: [
      {
        fields: [
          "xtcp_protocol",
          "keep_tunnel_open",
          "max_retries_an_hour",
          "min_retry_interval",
          "fallback_to",
          "fallback_timeout_ms",
        ],
        when: (f) => f.visitor_type === "xtcp",
      },
    ],
  },
  {
    value: "advanced",
    labelZh: "高级",
    labelEn: "Advanced",
    descriptionZh: "注解与原生插件 JSON。",
    descriptionEn: "Annotations and native plugin JSON.",
    groups: [{ fields: ["annotations", "plugin_config"] }],
  },
];

function tabsFor(kind: EntityKind): TabDef[] {
  return kind === "profiles"
    ? PROFILE_TABS
    : kind === "proxies"
      ? PROXY_TABS
      : VISITOR_TABS;
}

function fieldsFor(kind: EntityKind): FieldSchema[] {
  return kind === "profiles"
    ? profileFields
    : kind === "proxies"
      ? proxyFields
      : visitorFields;
}

/** Add any schema field not placed on a tab to the last tab. */
function completeTabs(
  tabs: TabDef[],
  fields: FieldSchema[],
  skip: string[] = [],
): TabDef[] {
  const assigned = new Set(
    tabs.flatMap((tab) => tab.groups.flatMap((group) => group.fields)),
  );
  const remaining = fields
    .map((field) => field.key)
    .filter((key) => !assigned.has(key) && !skip.includes(key));
  if (!remaining.length) return tabs;
  return tabs.map((tab, index) =>
    index === tabs.length - 1
      ? {
          ...tab,
          groups: [...tab.groups, { fields: remaining }],
        }
      : tab,
  );
}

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
      "includes",
    ])
      if (Array.isArray(value[key]))
        value[key] = (value[key] as string[]).join(", ");
    return value;
  });
  const tabs = completeTabs(
    tabsFor(kind),
    fieldsFor(kind),
    kind === "proxies" ? ["plugin_config"] : [],
  );
  const fields = fieldsFor(kind);
  const fieldByKey = new Map(fields.map((field) => [field.key, field]));
  const [tab, setTab] = useState(tabs[0]!.value);
  const [attempted, setAttempted] = useState(false);
  const [touched, setTouched] = useState<Record<string, true>>({});
  const [focused, setFocused] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);
  const update = (key: string, value: unknown) =>
    setForm((old) => ({ ...old, [key]: value }));
  const allErrors = validateEntity(kind, form, text);
  // Never flag a field while the user is still typing in it. The error appears
  // after the first blur (or after a submit attempt) and disappears again while
  // the field is focused for correction.
  const errors: typeof allErrors = {};
  for (const [key, message] of Object.entries(allErrors)) {
    if (focused === key) continue;
    if (attempted || touched[key]) errors[key] = message;
  }
  const errorKeys = Object.keys(errors);
  const errorCount = (definition: TabDef) =>
    definition.groups
      .flatMap((group) => group.fields)
      .filter((key) => errors[key]).length;

  function control(field: FieldSchema) {
    const value = form[field.key];
    const label = text(chinese[field.key] ?? field.label, field.label);
    const setValue = (next: unknown) => update(field.key, next);
    const visible = !field.when || field.when(form);
    if (!visible) return null;
    const required =
      field.required || !!field.requiredWhen?.(form);
    const fieldLabel = required ? `${label} *` : label;
    const error = errors[field.key];
    const status = error ? { type: "error" as const, message: error } : undefined;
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
          label={fieldLabel}
          required={required}
          disabled={busy}
          status={status}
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
                  label:
                    option === ""
                      ? text("未设置", "Not set")
                      : option.toUpperCase(),
                }))
          }
          onChange={(next) =>
            setValue(field.key === "profile_id" ? Number(next) : next)
          }
        />
      );
    if (field.key === "plugin_config")
      return (
        <JsonTextArea
          key={field.key}
          value={value}
          busy={busy}
          onChange={(next) => update(field.key, next)}
        />
      );
    if (field.kind === "number")
      return (
        <NumberInput
          key={field.key}
          label={fieldLabel}
          value={value == null || value === "" ? null : Number(value)}
          min={field.min ?? null}
          max={field.max ?? null}
          placeholder={
            field.placeholder
              ? text(
                  field.placeholder,
                  placeholderEn[`${kind}:${field.key}`] ??
                    placeholderEn[field.key] ??
                    field.placeholder,
                )
              : undefined
          }
          aria-required={required || undefined}
          status={status}
          isDisabled={busy}
          hasClear
          onChange={(next) => setValue(next)}
        />
      );
    return (
      <TextInput
        key={field.key}
        label={fieldLabel}
        type={field.kind === "password" ? "password" : "text"}
        value={String(value ?? "")}
        aria-required={required || undefined}
        status={status}
        isDisabled={busy}
        autoComplete={field.kind === "password" ? "new-password" : "off"}
        placeholder={
          field.placeholder
            ? text(
                field.placeholder,
                placeholderEn[`${kind}:${field.key}`] ??
                  placeholderEn[field.key] ??
                  field.placeholder,
              )
            : field.kind === "list"
              ? text("使用逗号分隔", "Comma-separated")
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

  function renderGroup(group: GroupDef, index: number) {
    if (group.when && !group.when(form)) return null;
    if (group.custom === "plugin") {
      const plugin =
        typeof form.plugin_config === "object" && form.plugin_config !== null
          ? (form.plugin_config as Record<string, unknown>)
          : null;
      return (
        <VStack gap={4} key="plugin">
          {errors.plugin_config && (
            <Banner status="error" title={errors.plugin_config} />
          )}
          <PluginTypeControl
            value={form.plugin_config}
            localAddr={
              String(form.local_ip ?? "").trim() &&
              Number(form.local_port) > 0
                ? `${String(form.local_ip)}:${String(form.local_port)}`
                : ""
            }
            busy={busy}
            onChange={(next) => update("plugin_config", next)}
          />
          <CertificatePluginEditor
            value={form.plugin_config}
            localIp={String(form.local_ip ?? "")}
            localPort={Number(form.local_port) || 0}
            busy={busy}
            onChange={(next) => update("plugin_config", next)}
          />
          <details className="rounded-lg border border-border p-3">
            <summary className="cursor-pointer text-sm font-medium">
              {text("高级 JSON", "Advanced JSON")}
            </summary>
            <VStack gap={2} className="pt-3">
              <JsonTextArea
                value={form.plugin_config}
                busy={busy}
                onChange={(next) => update("plugin_config", next)}
              />
            </VStack>
          </details>
          {!!plugin?.type && (
            <Text type="supporting">
              {text("当前插件：", "Current plugin: ")}
              {String(plugin.type)}
            </Text>
          )}
        </VStack>
      );
    }

    const groupFields = group.fields
      .map((key) => fieldByKey.get(key))
      .filter((field): field is FieldSchema => !!field);
    if (!groupFields.length) return null;
    const visibleFields = groupFields.filter(
      (field) => !field.when || field.when(form),
    );
    if (!visibleFields.length) return null;
    const inputs = visibleFields.filter((field) => field.kind !== "switch");
    const switches = visibleFields.filter((field) => field.kind === "switch");
    const controls = (
      <VStack gap={4}>
        {inputs.length > 0 && (
          <Grid columns={{ minWidth: 260 }} gap={4}>
            {inputs.map((field) => (
              <div
                key={field.key}
                data-field-key={field.key}
                className="min-w-0"
                onFocus={() => setFocused(field.key)}
                onBlur={(event) => {
                  if (
                    event.currentTarget.contains(
                      event.relatedTarget as Node | null,
                    )
                  )
                    return;
                  setTouched((old) =>
                    old[field.key] ? old : { ...old, [field.key]: true },
                  );
                  setFocused(null);
                }}
              >
                {control(field)}
              </div>
            ))}
          </Grid>
        )}
        {switches.length > 0 && (
          <Grid columns={{ minWidth: 220 }} gap={4}>
            {switches.map((field) => (
              <div key={field.key} data-field-key={field.key} className="min-w-0">
                {control(field)}
              </div>
            ))}
          </Grid>
        )}
      </VStack>
    );
    if (!group.titleZh)
      return <div key={index}>{controls}</div>;
    const title = text(group.titleZh, group.titleEn ?? group.titleZh);
    return (
      <div key={index}>
        {group.card ? (
          <Card elevation="none">
            <VStack gap={4}>
              <Heading level={3}>{title}</Heading>
              {controls}
            </VStack>
          </Card>
        ) : (
          <VStack gap={3}>
            <Heading level={3}>{title}</Heading>
            {controls}
          </VStack>
        )}
      </div>
    );
  }

  const activeTab =
    tabs.find((definition) => definition.value === tab) ?? tabs[0]!;

  return (
    <form
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        if (busy) return;
        const found = validateEntity(kind, form, text);
        const keys = Object.keys(found);
        if (keys.length) {
          setAttempted(true);
          const target = tabs.find((definition) =>
            definition.groups.some((group) =>
              group.fields.some((key) => found[key]),
            ),
          );
          if (target) setTab(target.value);
          requestAnimationFrame(() => {
            const field = formRef.current?.querySelector(
              `[data-field-key="${keys[0]}"]`,
            );
            field?.scrollIntoView({ block: "center", behavior: "smooth" });
          });
          return;
        }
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
          "includes",
        ])
          if (typeof payload[key] === "string")
            payload[key] = (payload[key] as string)
              .split(",")
              .map((value) => value.trim())
              .filter(Boolean);
        onSave(payload as unknown as Entity);
      }}
    >
      <VStack gap={5}>
        {kind === "visitors" && (
          <ErrorState
            error={profiles.error}
            retry={() => void profiles.refetch()}
          />
        )}
        {errorKeys.length > 0 && (
          <Banner
            status="error"
            role="alert"
            title={text(
              `请修正 ${errorKeys.length} 项配置`,
              `Fix ${errorKeys.length} field${errorKeys.length > 1 ? "s" : ""}`,
            )}
            description={text(
              "带星号的项目为必填；错误字段已在对应页面标红。",
              "Fields marked with an asterisk are required. Errors are highlighted on their tab.",
            )}
          />
        )}
        <div>
          <TabList
            value={tab}
            onChange={setTab}
            hasDivider
            role="tablist"
            aria-label={text("配置分类", "Configuration sections")}
          >
            {tabs.map((definition) => {
              const count = errorCount(definition);
              return (
                <Tab
                  key={definition.value}
                  id={`${kind}-tab-${definition.value}`}
                  value={definition.value}
                  label={text(definition.labelZh, definition.labelEn)}
                  panelId={`${kind}-panel-${definition.value}`}
                  endContent={
                    count ? (
                      <Badge variant="error" label={String(count)} />
                    ) : undefined
                  }
                />
              );
            })}
          </TabList>
        </div>
        <div
          key={activeTab.value}
          id={`${kind}-panel-${activeTab.value}`}
          role="tabpanel"
          aria-labelledby={`${kind}-tab-${activeTab.value}`}
        >
          <VStack gap={5}>{activeTab.groups.map(renderGroup)}</VStack>
        </div>
        <HStack
          justify="between"
          align="center"
          gap={2}
          wrap="wrap"
          className="sticky bottom-0 z-10 border-t border-border pt-4 pb-1"
          style={{ backgroundColor: "var(--color-background-surface)" }}
        >
          <HStack gap={2}>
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
  status,
}: {
  label: string;
  value: string | number;
  options: { value: string | number; label: string }[];
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  status?: { type: "error"; message: string };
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
      aria-required={required || undefined}
      status={status}
      isDisabled={disabled}
    />
  );
}
