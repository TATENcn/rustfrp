import type { EntityKind } from "./entities";

export type ValidationErrors = Record<string, string>;

type Translate = (zh: string, en: string) => string;

const IPV4 =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const DOMAIN =
  /^(?=.{1,253}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;

function blank(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function validHost(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const host = value.trim();
  if (!host) return false;
  if (host.includes(":")) {
    // IPv6 or host:port in a field that expects a bare host.
    return /^[0-9a-fA-F:]+$/.test(host);
  }
  return IPV4.test(host) || DOMAIN.test(host);
}

function portError(value: unknown, label: string, translate: Translate): string | undefined {
  if (value === null || value === undefined || value === "")
    return translate(`请填写${label}（1–65535）`, `${label} is required (1–65535)`);
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    return translate(`${label}必须是 1–65535 之间的整数`, `${label} must be an integer from 1 to 65535`);
  return undefined;
}

function optionalPortError(value: unknown, label: string, translate: Translate): string | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  return portError(value, label, translate);
}

function pluginType(form: Record<string, unknown>): string {
  const value = form.plugin_config;
  if (typeof value !== "object" || value === null) return "";
  return String((value as Record<string, unknown>).type ?? "");
}

/** Client-side mirror of the daemon's validation rules, with field-level keys. */
export function validateEntity(
  kind: EntityKind,
  form: Record<string, unknown>,
  translate: Translate,
): ValidationErrors {
  const errors: ValidationErrors = {};
  if (blank(form.name))
    errors.name = translate("请填写名称", "Name is required");
  if (
    kind !== "profiles" &&
    typeof form.plugin_config === "object" &&
    form.plugin_config !== null &&
    blank(pluginType(form))
  )
    errors.plugin_config = translate(
      "插件配置缺少 type 字段",
      "The plugin configuration is missing its type field",
    );

  if (kind === "profiles") {
    if (blank(form.server_addr))
      errors.server_addr = translate("请填写服务器地址", "Server address is required");
    else if (!validHost(form.server_addr))
      errors.server_addr = translate(
        "请输入有效的 IP 地址或域名，例如 frp.example.com",
        "Enter a valid IP address or domain, e.g. frp.example.com",
      );
    const serverPort = portError(
      form.server_port,
      translate("服务器端口", "Server port"),
      translate,
    );
    if (serverPort) errors.server_port = serverPort;
    if (blank(form.transport_protocol))
      errors.transport_protocol = translate("请选择传输协议", "Choose a transport protocol");

    const interval = Number(form.heartbeat_interval);
    const timeout = Number(form.heartbeat_timeout);
    if (!Number.isFinite(interval) || interval < 1)
      errors.heartbeat_interval = translate(
        "心跳间隔必须大于 0",
        "Heartbeat interval must be greater than 0",
      );
    if (!Number.isFinite(timeout) || timeout < 1)
      errors.heartbeat_timeout = translate(
        "心跳超时必须大于 0",
        "Heartbeat timeout must be greater than 0",
      );
    else if (Number.isFinite(interval) && timeout < interval)
      errors.heartbeat_timeout = translate(
        "心跳超时不能小于心跳间隔",
        "Heartbeat timeout cannot be shorter than the interval",
      );

    if (form.auth_method === "oidc") {
      for (const [key, label] of [
        ["oidc_client_id", translate("OIDC 客户端 ID", "OIDC client ID")],
        ["oidc_client_secret", translate("OIDC 客户端密钥", "OIDC client secret")],
        ["oidc_token_endpoint_url", translate("OIDC Token 端点", "OIDC token endpoint")],
      ] as const)
        if (blank(form[key]))
          errors[key] = translate(`请填写${label}`, `${label} is required`);
    }
    if (form.tcp_mux !== false) {
      const keepalive = Number(form.tcp_mux_keepalive_interval);
      if (
        form.tcp_mux_keepalive_interval !== null &&
        form.tcp_mux_keepalive_interval !== "" &&
        (!Number.isFinite(keepalive) || keepalive < 1)
      )
        errors.tcp_mux_keepalive_interval = translate(
          "必须是大于 0 的秒数",
          "Must be a positive number of seconds",
        );
    }
    return errors;
  }

  if (kind === "proxies") {
    const type = String(form.proxy_type ?? "");
    if (blank(form.local_ip))
      errors.local_ip = translate("请填写本地 IP", "Local IP is required");
    else if (!validHost(form.local_ip))
      errors.local_ip = translate(
        "请输入有效的 IP 地址或域名",
        "Enter a valid IP address or domain",
      );
    const localPort = portError(form.local_port, translate("本地端口", "Local port"), translate);
    if (localPort) errors.local_port = localPort;
    const remotePort = optionalPortError(
      form.remote_port,
      translate("远程端口", "Remote port"),
      translate,
    );
    if (remotePort && ["tcp", "udp"].includes(type))
      errors.remote_port = remotePort;

    if (["http", "https", "tcpmux"].includes(type)) {
      const hasDomain =
        !blank(form.custom_domains) || !blank(form.subdomain);
      if (!hasDomain)
        errors.custom_domains = translate(
          "HTTP/HTTPS/TCPMUX 代理至少需要自定义域名或子域名",
          "HTTP/HTTPS/TCPMUX proxies need custom domains or a subdomain",
        );
    }
    if (["stcp", "xtcp", "sudp"].includes(type) && blank(form.secret_key))
      errors.secret_key = translate("该代理类型必须填写密钥", "This proxy type requires a secret key");
    if (type === "tcpmux" && blank(form.multiplexer))
      errors.multiplexer = translate("TCPMUX 需要选择复用器", "TCPMUX requires a multiplexer");

    const plugin = pluginType(form);
    if (["https2http", "https2https", "tls2raw"].includes(plugin)) {
      const config = form.plugin_config as Record<string, unknown>;
      if (blank(config.crtPath) || blank(config.keyPath))
        errors.plugin_config = translate(
          "请选择证书，或填写证书与私钥路径",
          "Select a certificate, or provide the certificate and key paths",
        );
      else if (
        blank(config.localAddr) &&
        (blank(form.local_ip) || blank(form.local_port))
      )
        errors.plugin_config = translate(
          "插件回源地址不能为空；请填写上方本地 IP / 端口",
          "The plugin backend address is required; fill in the local IP and port above",
        );
    }
    return errors;
  }

  if (blank(form.server_name))
    errors.server_name = translate("请填写服务名称", "Server name is required");
  if (blank(form.secret_key))
    errors.secret_key = translate("Visitor 必须填写密钥", "Visitor requires a secret key");
  if (form.profile_id === null || form.profile_id === undefined || form.profile_id === 0)
    errors.profile_id = translate("请选择所属 FRPS 配置", "Choose the FRPS profile");
  const bindPort = form.bind_port;
  if (bindPort === null || bindPort === undefined || bindPort === "")
    errors.bind_port = translate("请填写绑定端口", "Bind port is required");
  else if (form.visitor_type === "sudp" && Number(bindPort) < 0)
    errors.bind_port = translate(
      "SUDP Visitor 不能使用随机端口",
      "SUDP visitors cannot use a random port",
    );
  if (form.visitor_type === "xtcp") {
    const retries = Number(form.max_retries_an_hour);
    if (
      form.max_retries_an_hour !== null &&
      form.max_retries_an_hour !== "" &&
      (!Number.isFinite(retries) || retries < 1)
    )
      errors.max_retries_an_hour = translate("必须是大于 0 的整数", "Must be a positive integer");
    const interval = Number(form.min_retry_interval);
    if (
      form.min_retry_interval !== null &&
      form.min_retry_interval !== "" &&
      (!Number.isFinite(interval) || interval < 1)
    )
      errors.min_retry_interval = translate("必须是大于 0 的秒数", "Must be a positive number of seconds");
  }
  return errors;
}
