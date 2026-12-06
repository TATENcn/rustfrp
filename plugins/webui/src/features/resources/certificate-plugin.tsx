import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listCertificates, type Certificate } from "@/api/certificates";
import { getStatus } from "@/api/system";
import { data } from "@/hooks/api";
import { useI18n } from "@/i18n";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { Heading } from "@astryxdesign/core/Heading";

/**
 * Structured editor for an https proxy's `plugin_config`.
 *
 * A `https2http` / `https2https` plugin only needs three values, but the raw
 * JSON box made operators hand-write `crtPath` / `keyPath` and remember that the
 * certificate must already exist on disk. This picks a managed certificate and
 * derives both paths from the directory the daemon can actually write to.
 *
 * The raw JSON stays available: the plugin may carry `requestHeaders` or
 * `enableHTTP2`, which this form does not model.
 */
export function CertificatePluginEditor({
  value,
  localIp,
  localPort,
  busy,
  onChange,
}: {
  value: unknown;
  /** The proxy's local service; the plugin backend defaults to this address. */
  localIp?: string;
  localPort?: number;
  busy?: boolean;
  onChange: (next: unknown) => void;
}) {
  const { text } = useI18n();

  const certificates = useQuery({
    queryKey: ["certificates"],
    queryFn: () => data(listCertificates()),
  });
  const status = useQuery({
    queryKey: ["status", null],
    queryFn: () => data(getStatus()),
    staleTime: 60_000,
  });

  const configDir = status.data?.config_dir ?? "~/.rustfrp/runtime";

  // Anything that is not a certificate plugin is left exactly as it is: this
  // editor must not overwrite a `http2https` or `socks5` plugin it does not model.
  const object = (typeof value === "object" && value !== null
    ? value
    : {}) as Record<string, unknown>;
  const type = String(object.type ?? "");
  // `tls2raw` terminates TLS in frpc and forwards raw bytes to a plain TCP
  // backend, so it holds the same `crtPath` / `keyPath` pair as the HTTPS pair.
  const isCertificatePlugin =
    type === "https2http" || type === "https2https" || type === "tls2raw";
  const crtPath = String(object.crtPath ?? "");
  const keyPath = String(object.keyPath ?? "");
  const localAddr = String(object.localAddr ?? "");
  const derivedAddr =
    localIp && localPort && localPort > 0 ? `${localIp}:${localPort}` : "";
  // A plugin created before this editor existed, or one whose backend was
  // customised, keeps its own address. A blank or matching value follows the
  // proxy's local IP and port, so the fields at the top of the form stay real.
  const [linked, setLinked] = useState(
    () => !localAddr || (!!derivedAddr && localAddr === derivedAddr),
  );
  useEffect(() => {
    if (
      !isCertificatePlugin ||
      !linked ||
      !derivedAddr ||
      localAddr === derivedAddr
    )
      return;
    onChange({ ...object, localAddr: derivedAddr });
  }, [derivedAddr, isCertificatePlugin, linked, localAddr, object, onChange]);

  if (!isCertificatePlugin) return null;

  /** Default directory this editor assigns to one certificate's material. */
  const directoryFor = (domain: string) =>
    `${configDir.replace(/\/+$/, "")}/certs/${domain}`;

  // The selection is derived from the paths rather than stored: the plugin
  // object is FRP-native and has no room for a RustFRP-only id.
  const selected = (certificates.data ?? []).find(
    (certificate) =>
      crtPath === `${directoryFor(certificate.primary_domain)}/fullchain.pem`,
  );

  const patch = (next: Record<string, unknown>) =>
    onChange({ ...object, ...next });

  const selectCertificate = (certificate: Certificate) => {
    const base = directoryFor(certificate.primary_domain);
    patch({
      crtPath: `${base}/fullchain.pem`,
      keyPath: `${base}/privkey.pem`,
    });
  };

  return (
    <Card elevation="none">
      <VStack gap={4}>
        <Heading level={4}>
          {type === "tls2raw"
            ? text("证书（tls2raw）", "Certificate (tls2raw)")
            : text("证书（https2http）", "Certificate (https2http)")}
        </Heading>

        <Selector
          label={text("已导入的证书", "Imported certificate")}
          placeholder={text("选择证书", "Pick a certificate")}
          isDisabled={busy}
          value={selected ? String(selected.id) : ""}
          options={(certificates.data ?? []).map((certificate) => ({
            value: String(certificate.id),
            label: `${certificate.primary_domain} · ${certificate.days_remaining}d`,
          }))}
          onChange={(id) => {
            const certificate = (certificates.data ?? []).find(
              (candidate) => String(candidate.id) === id,
            );
            if (certificate) selectCertificate(certificate);
          }}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput
            label="crtPath"
            isDisabled={busy}
            value={crtPath}
            placeholder={`${configDir}/certs/example.com/fullchain.pem`}
            onChange={(next) => patch({ crtPath: next })}
          />
          <TextInput
            label="keyPath"
            isDisabled={busy}
            value={keyPath}
            placeholder={`${configDir}/certs/example.com/privkey.pem`}
            onChange={(next) => patch({ keyPath: next })}
          />
        </div>

        <VStack gap={2}>
          <Switch
            label={text(
              "使用上方填写的本地 IP 和端口",
              "Use the local IP and port above",
            )}
            value={linked}
            isDisabled={busy}
            onChange={(next) => {
              setLinked(next);
              if (next && derivedAddr)
                patch({ localAddr: derivedAddr });
            }}
          />
          <TextInput
            label={text("回源地址（localAddr）", "Backend address (localAddr)")}
            isDisabled={busy}
            isReadOnly={linked}
            value={linked ? derivedAddr : localAddr}
            placeholder="127.0.0.1:8080"
            status={
              !linked && !localAddr.trim()
                ? {
                    type: "error",
                    message: text(
                      "插件必须指定回源地址",
                      "The plugin needs a backend address",
                    ),
                  }
                : undefined
            }
            onChange={(next) => patch({ localAddr: next })}
          />
          {!linked && derivedAddr && (
            <div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                label={text("改回使用上方本地地址", "Use the local address above")}
                isDisabled={busy}
                onClick={() => {
                  setLinked(true);
                  patch({ localAddr: derivedAddr });
                }}
              />
            </div>
          )}
        </VStack>
      </VStack>
    </Card>
  );
}

/** Plugin type selector. Only the shapes RustFRP can act on are offered as
 * first-class rows; anything else is still reachable through the JSON box. */
export function PluginTypeControl({
  value,
  localAddr,
  busy,
  onChange,
}: {
  value: unknown;
  /** Backend address proposed when a certificate plugin is selected. */
  localAddr?: string;
  busy?: boolean;
  onChange: (next: unknown) => void;
}) {
  const { text } = useI18n();
  const id = useId();
  const object = (typeof value === "object" && value !== null
    ? value
    : {}) as Record<string, unknown>;
  const type = String(object.type ?? "");

  return (
    <Selector
      label={text("插件类型", "Plugin type")}
      isDisabled={busy}
      value={type}
      options={[
        { label: text("无插件", "No plugin"), value: "" },
        { label: "https2http", value: "https2http" },
        { label: "https2https", value: "https2https" },
        { label: "tls2raw", value: "tls2raw" },
        { label: "http2https", value: "http2https" },
        { label: "http2http", value: "http2http" },
        { label: "socks5", value: "socks5" },
        { label: "static_file", value: "static_file" },
      ]}
      onChange={(next) => {
        if (next === null || next === "") {
          onChange(null);
          return;
        }
        const certificatePlugin = ["https2http", "https2https", "tls2raw"].includes(next);
        onChange({
          ...object,
          type: next,
          ...(certificatePlugin
            ? { localAddr: object.localAddr || localAddr || "" }
            : {}),
        });
      }}
      htmlName={`${id}-plugin-type`}
    />
  );
}

/**
 * Raw JSON editor for the plugin block.
 *
 * Kept because the structured form covers certificate paths only: header
 * rewrites, `enableHTTP2`, and plugin-specific fields still need free editing.
 * Invalid JSON is reported inline and never replaces the stored value.
 */
export function JsonTextArea({
  value,
  busy,
  onChange,
}: {
  value: unknown;
  busy?: boolean;
  onChange: (next: unknown) => void;
}) {
  const { text } = useI18n();
  const serialized =
    value === null || value === undefined ? "" : JSON.stringify(value, null, 2);
  const [draft, setDraft] = useState(serialized);
  const [error, setError] = useState<string | null>(null);
  // Edits from the structured controls arrive as a new `value`. Adopt them,
  // but not the value this box itself just emitted, or typing would be reverted
  // on every keystroke.
  const emitted = useRef(serialized);
  useEffect(() => {
    if (serialized !== emitted.current) {
      emitted.current = serialized;
      setDraft(serialized);
      setError(null);
    }
  }, [serialized]);

  return (
    <TextArea
      label={text("插件 JSON（高级）", "Plugin JSON (advanced)")}
      isDisabled={busy}
      rows={8}
      value={draft}
      status={error ? { type: "error", message: error } : undefined}
      onChange={(next) => {
        setDraft(next);
        if (!next.trim()) {
          setError(null);
          emitted.current = "";
          onChange(null);
          return;
        }
        try {
          const parsed = JSON.parse(next);
          emitted.current = JSON.stringify(parsed, null, 2);
          onChange(parsed);
          setError(null);
        } catch (parseError) {
          setError(
            parseError instanceof Error
              ? parseError.message
              : String(parseError),
          );
        }
      }}
    />
  );
}
