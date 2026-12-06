export type Field = {
  key: string;
  label: string;
  kind?: "number" | "switch" | "password" | "select" | "list";
  required?: boolean;
  /** Required only while the condition holds (e.g. OIDC fields). */
  requiredWhen?: (form: Record<string, unknown>) => boolean;
  min?: number;
  max?: number;
  options?: string[];
  placeholder?: string;
  description?: string;
  when?: (form: Record<string, unknown>) => boolean;
};

export const profileFields: Field[] = [
  {
    key: "name",
    label: "Name",
    required: true,
    placeholder: "例如：上海节点",
    description: "仅用于本地面板识别，不会写入 frpc 配置。",
  },
  {
    key: "server_addr",
    label: "Server Address",
    required: true,
    placeholder: "frp.example.com",
    description: "FRPS 的 IP 地址或域名。",
  },
  {
    key: "server_port",
    label: "Server Port",
    kind: "number",
    required: true,
    min: 1,
    max: 65535,
    placeholder: "7000",
    description: "FRPS 的 bindPort。",
  },
  {
    key: "auth_method",
    label: "Auth Method",
    kind: "select",
    options: ["none", "token", "oidc"],
    required: true,
  },
  {
    key: "token",
    label: "Token",
    kind: "password",
    placeholder: "与 FRPS 的 auth.token 一致",
    when: (f) => f.auth_method === "token",
  },
  ...([
    ["oidc_client_id", "OIDC Client ID", true],
    ["oidc_client_secret", "OIDC Client Secret", true],
    ["oidc_token_endpoint_url", "OIDC Token Endpoint", true],
    ["oidc_audience", "OIDC Audience", false],
    ["oidc_scope", "OIDC Scope", false],
  ] as [string, string, boolean][]).map(([key, label, required]) => ({
    key: key as string,
    label: label as string,
    kind: key.endsWith("secret") ? ("password" as const) : undefined,
    placeholder: key === "oidc_token_endpoint_url" ? "https://id.example.com/token" : undefined,
    requiredWhen: required
      ? (f: Record<string, unknown>) => f.auth_method === "oidc"
      : undefined,
    when: (f: Record<string, unknown>) => f.auth_method === "oidc",
  })),
  {
    key: "transport_protocol",
    label: "Transport Protocol",
    kind: "select",
    options: ["tcp", "kcp", "websocket", "wss", "quic"],
    required: true,
    description: "需与 FRPS 的 transport.protocol 一致。",
  },
  {
    key: "heartbeat_interval",
    label: "Heartbeat Interval (s)",
    kind: "number",
    min: 1,
    required: true,
    placeholder: "30",
  },
  {
    key: "heartbeat_timeout",
    label: "Heartbeat Timeout (s)",
    kind: "number",
    min: 1,
    required: true,
    placeholder: "90",
    description: "必须不小于心跳间隔。",
  },
  {
    key: "dial_server_timeout",
    label: "Dial Server Timeout (s)",
    kind: "number",
    min: 1,
    placeholder: "10",
  },
  {
    key: "dial_server_keepalive",
    label: "Dial Keepalive (s)",
    kind: "number",
    min: 1,
  },
  {
    key: "connect_server_local_ip",
    label: "Connect From Local IP",
    placeholder: "留空表示由系统选择",
  },
  {
    key: "proxy_url",
    label: "Proxy URL",
    placeholder: "http://127.0.0.1:7890",
    description: "连接 FRPS 时使用的 HTTP / SOCKS5 代理。",
  },
  {
    key: "pool_count",
    label: "Connection Pool",
    kind: "number",
    min: 1,
    placeholder: "留空使用默认值",
  },
  {
    key: "tcp_mux",
    label: "TCP Multiplexing",
    kind: "switch",
    description: "开启后多个代理共享同一条连接。",
  },
  {
    key: "tcp_mux_keepalive_interval",
    label: "TCP Mux Keepalive (s)",
    kind: "number",
    min: 1,
    when: (f) => f.tcp_mux !== false,
  },
  {
    key: "quic_keepalive_period",
    label: "QUIC Keepalive Period (s)",
    kind: "number",
    min: 1,
    when: (f) => f.transport_protocol === "quic",
  },
  {
    key: "quic_max_idle_timeout",
    label: "QUIC Max Idle Timeout (s)",
    kind: "number",
    min: 1,
    when: (f) => f.transport_protocol === "quic",
  },
  {
    key: "quic_max_incoming_streams",
    label: "QUIC Max Incoming Streams",
    kind: "number",
    min: 1,
    when: (f) => f.transport_protocol === "quic",
  },
  { key: "tls_enable", label: "TLS Enable", kind: "switch" },
  ...([
    ["tls_cert_file", "TLS Certificate File"],
    ["tls_key_file", "TLS Key File"],
    ["tls_trusted_ca_file", "TLS Trusted CA File"],
  ] as [string, string][]).map(([key, label]) => ({
    key,
    label,
    placeholder:
      key === "tls_trusted_ca_file"
        ? "如需校验 FRPS 证书，填写 CA 路径"
        : undefined,
    when: (f: Record<string, unknown>) => !!f.tls_enable,
  })),
  {
    key: "tls_server_name",
    label: "TLS Server Name",
    when: (f) => !!f.tls_enable,
  },
  {
    key: "tls_disable_custom_first_byte",
    label: "Disable Custom TLS First Byte",
    kind: "switch",
    when: (f) => !!f.tls_enable,
  },
  {
    key: "user",
    label: "User Prefix",
    placeholder: "避免多客户端代理重名",
  },
  {
    key: "client_id",
    label: "Client ID",
    placeholder: "留空自动生成",
  },
  {
    key: "wire_protocol",
    label: "Wire Protocol",
    kind: "select",
    options: ["v1", "v2"],
  },
  { key: "login_fail_exit", label: "Exit On Login Failure", kind: "switch" },
  {
    key: "auth_additional_scopes",
    label: "Auth Additional Scopes",
    kind: "list",
    placeholder: "HeartBeats, NewWorkConns",
    description: "仅认证开启时生效，逗号分隔。",
    when: (f) => f.auth_method !== "none",
  },
  {
    key: "start",
    label: "Proxy Allowlist",
    kind: "list",
    placeholder: "留空表示启动全部代理",
    description: "启动时只加载这些代理名称，逗号分隔。",
  },
  { key: "dns_server", label: "DNS Server", placeholder: "8.8.8.8" },
  {
    key: "nat_hole_stun_server",
    label: "NAT Hole STUN Server",
    placeholder: "stun.example.com:3478",
  },
  {
    key: "virtual_net_address",
    label: "Virtual Net Address",
    placeholder: "需要开启 featureGates.VirtualNet",
  },
  {
    key: "udp_packet_size",
    label: "UDP Packet Size",
    kind: "number",
    min: 1,
    placeholder: "1500",
  },
  {
    key: "includes",
    label: "Include Directories",
    kind: "list",
    placeholder: "/etc/frp/conf.d",
  },
  { key: "store_path", label: "Store Path", placeholder: "动态配置持久化目录" },
  {
    key: "feature_gates",
    label: "Feature Gates (JSON)",
    placeholder: '{"VirtualNet": true}',
  },
  {
    key: "metadatas",
    label: "Metadatas (JSON)",
    placeholder: '{"env": "prod"}',
  },
  {
    key: "log_to",
    label: "Log Destination",
    placeholder: "console 或日志文件路径",
  },
  {
    key: "log_level",
    label: "Log Level",
    kind: "select",
    options: ["trace", "debug", "info", "warn", "error"],
  },
  { key: "log_max_days", label: "Log Max Days", kind: "number", min: 1 },
  {
    key: "oidc_additional_params",
    label: "OIDC Additional Params (JSON)",
    when: (f) => f.auth_method === "oidc",
  },
  {
    key: "oidc_trusted_ca_file",
    label: "OIDC Trusted CA File",
    when: (f) => f.auth_method === "oidc",
  },
  {
    key: "oidc_insecure_skip_verify",
    label: "OIDC Skip Certificate Verify",
    kind: "switch",
    when: (f) => f.auth_method === "oidc",
  },
  {
    key: "oidc_proxy_url",
    label: "OIDC Proxy URL",
    when: (f) => f.auth_method === "oidc",
  },
];

export const proxyFields: Field[] = [
  {
    key: "name",
    label: "Name",
    required: true,
    placeholder: "例如：内网 Web",
    description: "代理在 FRPS 上的唯一名称。",
  },
  {
    key: "proxy_type",
    label: "Type",
    kind: "select",
    options: ["tcp", "udp", "http", "https", "stcp", "xtcp", "tcpmux", "sudp"],
    required: true,
  },
  {
    key: "local_ip",
    label: "Local IP",
    required: true,
    placeholder: "127.0.0.1",
    description: "本地服务地址；使用 HTTPS 插件时也是插件回源地址。",
  },
  {
    key: "local_port",
    label: "Local Port",
    kind: "number",
    required: true,
    min: 1,
    max: 65535,
    placeholder: "8080",
  },
  {
    key: "remote_port",
    label: "Remote Port",
    kind: "number",
    min: 1,
    max: 65535,
    placeholder: "例如 6000",
    description: "仅 TCP / UDP 需要；留空由 FRPS 分配。",
    when: (f) => ["tcp", "udp"].includes(String(f.proxy_type)),
  },
  { key: "use_encryption", label: "Encryption", kind: "switch" },
  { key: "use_compression", label: "Compression", kind: "switch" },
  ...([
    ["custom_domains", "Custom Domains"],
    ["subdomain", "Subdomain"],
    ["locations", "Locations"],
    ["http_user", "HTTP User"],
    ["http_password", "HTTP Password"],
    ["host_header_rewrite", "Host Header Rewrite"],
    ["route_by_http_user", "Route by HTTP User"],
    ["request_headers", "Request Headers (JSON)"],
    ["response_headers", "Response Headers (JSON)"],
  ] as [string, string][]).map(([key, label]) => ({
    key,
    label,
    kind: ["custom_domains", "locations"].includes(key)
      ? ("list" as const)
      : key === "http_password"
        ? ("password" as const)
        : undefined,
    placeholder: ["request_headers", "response_headers"].includes(key)
      ? '[{"name": "X-Header", "value": "value"}]'
      : undefined,
    when: (f: Record<string, unknown>) =>
      key === "route_by_http_user"
        ? ["http", "tcpmux"].includes(String(f.proxy_type))
        : ["http", "https"].includes(String(f.proxy_type)),
  })),
  {
    key: "secret_key",
    label: "Secret Key",
    kind: "password",
    requiredWhen: (f) =>
      ["stcp", "xtcp", "sudp"].includes(String(f.proxy_type)),
    when: (f) => ["stcp", "xtcp", "sudp"].includes(String(f.proxy_type)),
    placeholder: "与访问端一致",
  },
  {
    key: "multiplexer",
    label: "Multiplexer",
    kind: "select",
    options: ["httpconnect"],
    requiredWhen: (f) => f.proxy_type === "tcpmux",
    when: (f) => f.proxy_type === "tcpmux",
  },
  { key: "bandwidth_limit", label: "Bandwidth Limit", placeholder: "1MB" },
  {
    key: "bandwidth_limit_mode",
    label: "Bandwidth Limit Mode",
    kind: "select",
    options: ["client", "server"],
    when: (f) => !!String(f.bandwidth_limit ?? "").trim(),
  },
  {
    key: "proxy_protocol_version",
    label: "Proxy Protocol Version",
    kind: "select",
    options: ["", "v1", "v2"],
    when: (f) => ["tcp", "udp"].includes(String(f.proxy_type)),
  },
  {
    key: "health_check_type",
    label: "Health Check Type",
    kind: "select",
    options: ["", "tcp", "http"],
  },
  {
    key: "health_check_interval_s",
    label: "Health Check Interval (s)",
    kind: "number",
    min: 1,
    when: (f) => !!String(f.health_check_type ?? "").trim(),
  },
  {
    key: "health_check_timeout_s",
    label: "Health Check Timeout (s)",
    kind: "number",
    min: 1,
    when: (f) => !!String(f.health_check_type ?? "").trim(),
  },
  {
    key: "health_check_max_failed",
    label: "Health Check Max Failed",
    kind: "number",
    min: 1,
    when: (f) => !!String(f.health_check_type ?? "").trim(),
  },
  {
    key: "health_check_path",
    label: "Health Check Path",
    placeholder: "/healthz",
    when: (f) => String(f.health_check_type ?? "") === "http",
  },
  {
    key: "allow_users",
    label: "Allow Users",
    kind: "list",
    when: (f) => ["stcp", "xtcp", "sudp"].includes(String(f.proxy_type)),
  },
  {
    key: "nat_traversal_disable_assisted_addrs",
    label: "XTCP Disable Assisted Addrs",
    kind: "switch",
    when: (f) => f.proxy_type === "xtcp",
  },
  { key: "annotations", label: "Annotations (JSON)" },
  { key: "metadatas", label: "Metadatas (JSON)" },
  { key: "plugin_config", label: "FRP Client Plugin (JSON)" },
];

export const visitorFields: Field[] = [
  {
    key: "name",
    label: "Name",
    required: true,
    placeholder: "例如：访问内网 Web",
  },
  {
    key: "visitor_type",
    label: "Type",
    kind: "select",
    options: ["stcp", "sudp", "xtcp"],
    required: true,
  },
  {
    key: "server_name",
    label: "Server Name",
    required: true,
    placeholder: "与代理端名称一致",
  },
  {
    key: "server_user",
    label: "Server User",
    placeholder: "代理端设置了 user 时填写",
  },
  { key: "bind_addr", label: "Bind Address", placeholder: "127.0.0.1" },
  {
    key: "bind_port",
    label: "Bind Port",
    kind: "number",
    min: -1,
    max: 65535,
    required: true,
    placeholder: "-1 表示随机端口",
  },
  {
    key: "secret_key",
    label: "Secret Key",
    kind: "password",
    required: true,
    placeholder: "与代理端一致",
  },
  {
    key: "profile_id",
    label: "Profile",
    kind: "select",
    required: true,
  },
  { key: "enabled", label: "Enabled", kind: "switch" },
  { key: "use_encryption", label: "Encryption", kind: "switch" },
  { key: "use_compression", label: "Compression", kind: "switch" },
  {
    key: "xtcp_protocol",
    label: "XTCP Protocol",
    kind: "select",
    options: ["", "quic", "kcp"],
    when: (f) => f.visitor_type === "xtcp",
  },
  {
    key: "keep_tunnel_open",
    label: "Keep Tunnel Open",
    kind: "switch",
    when: (f) => f.visitor_type === "xtcp",
  },
  {
    key: "max_retries_an_hour",
    label: "Max Retries / Hour",
    kind: "number",
    min: 1,
    when: (f) => f.visitor_type === "xtcp",
  },
  {
    key: "min_retry_interval",
    label: "Min Retry Interval (s)",
    kind: "number",
    min: 1,
    when: (f) => f.visitor_type === "xtcp",
  },
  {
    key: "fallback_to",
    label: "Fallback To",
    placeholder: "回退到另一个 visitor 名称",
    when: (f) => f.visitor_type === "xtcp",
  },
  {
    key: "fallback_timeout_ms",
    label: "Fallback Timeout (ms)",
    kind: "number",
    min: 1,
    when: (f) => f.visitor_type === "xtcp",
  },
  { key: "annotations", label: "Annotations (JSON)" },
  { key: "plugin_config", label: "FRP Visitor Plugin (JSON)" },
];
