import { Suspense, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AppShell } from "@astryxdesign/core/AppShell";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Popover } from "@astryxdesign/core/Popover";
import {
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
} from "@astryxdesign/core/SideNav";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { useI18n } from "@/i18n";
import { healthCheck } from "@/api/system";
import { getMetricsHistory } from "@/api/metrics";
import { data, useStatus } from "@/hooks/api";
import { usePreferences, type ThemeMode } from "@/hooks/preferences";
import { isDesktop } from "@/lib/desktop";
import { formatBytes, formatPercent } from "@/i18n/format";
import { AppIcon, type IconName } from "@/components/icon/AppIcon";
import { PageLoading } from "@/components/common/page";

type NavKey =
  | "dashboard"
  | "profiles"
  | "proxies"
  | "bindings"
  | "visitors"
  | "certificates"
  | "logs"
  | "downloads"
  | "status";

const sections: { key: string; items: [NavKey, string][] }[] = [
  { key: "overview", items: [["dashboard", "/"]] },
  {
    key: "configuration",
    items: [
      ["profiles", "/profiles"],
      ["proxies", "/proxies"],
      ["bindings", "/bindings"],
      ["visitors", "/visitors"],
      ["certificates", "/certificates"],
    ],
  },
  {
    key: "management",
    items: [
      ["logs", "/logs"],
      ["downloads", "/downloads"],
      ["status", "/status"],
    ],
  },
];

const THEME_MODES: { value: ThemeMode; zh: string; en: string }[] = [
  { value: "light", zh: "浅色", en: "Light" },
  { value: "dark", zh: "深色", en: "Dark" },
  { value: "system", zh: "跟随系统", en: "System" },
];

function Navigation() {
  const { t, text, locale, setLocale } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const prefs = usePreferences();
  const status = useStatus();
  const [collapsed, setCollapsed] = useState(false);
  // Read the running daemon's version rather than hardcoding it: the build in
  // the window is whatever that daemon serves, so a literal here drifts on every
  // release.
  const version = useQuery({
    queryKey: ["health"],
    queryFn: () => data(healthCheck()).then((health) => health.version),
    staleTime: Infinity,
  }).data;
  const metrics = useQuery({
    queryKey: ["metrics"],
    queryFn: () => data(getMetricsHistory()),
    refetchInterval: 5000,
  });
  const latest = metrics.data?.resources.at(-1);
  const memoryPercent =
    latest && latest.system_memory_total_bytes
      ? (latest.system_memory_used_bytes / latest.system_memory_total_bytes) *
        100
      : null;

  return (
    <SideNav
      header={<SideNavHeading heading="RustFRP" headingHref="/" />}
      footer={
        // The icon rail cannot hold text; meters would wrap outside the rail.
        collapsed ? undefined : (
          <VStack gap={2} className="w-full">
            <Meter
              label="CPU"
              value={
                latest ? formatPercent(latest.system_cpu_percent, locale) : "—"
              }
              percent={latest?.system_cpu_percent ?? 0}
              color="var(--color-accent-muted)"
            />
            <Meter
              label={text("内存", "Memory")}
              value={`${
                latest
                  ? formatBytes(latest.system_memory_used_bytes, locale)
                  : "—"
              }${
                memoryPercent != null
                  ? ` · ${formatPercent(memoryPercent, locale)}`
                  : ""
              }`}
              percent={memoryPercent ?? 0}
              color="var(--color-info-muted)"
            />
            <Text type="supporting">RustFRP v{version ?? "—"}</Text>
          </VStack>
        )
      }
      footerIcons={
        <HStack gap={1} align="center">
          <Popover
            label={t("app.appearance")}
            placement="above"
            padding={2}
            content={
              <VStack gap={1}>
                {THEME_MODES.map((mode) => (
                  <Button
                    key={mode.value}
                    label={text(mode.zh, mode.en)}
                    size="sm"
                    variant={prefs.mode === mode.value ? "secondary" : "ghost"}
                    onClick={() => prefs.setMode(mode.value)}
                  />
                ))}
              </VStack>
            }
          >
            <IconButton
              label={t("app.appearance")}
              icon={<AppIcon name="palette" />}
              variant="ghost"
              size="sm"
            />
          </Popover>
          <IconButton
            label={t("app.language")}
            icon={<AppIcon name="language" />}
            variant="ghost"
            size="sm"
            onClick={() => setLocale(locale === "zh" ? "en" : "zh")}
          />
          {!isDesktop() && (
            <IconButton
              label={t("auth.logout")}
              icon={<AppIcon name="logout" />}
              variant="ghost"
              size="sm"
              onClick={() => {
                localStorage.removeItem("api_token");
                client.clear();
                navigate("/login", { replace: true });
              }}
            />
          )}
        </HStack>
      }
      collapsible={{ onCollapsedChange: setCollapsed }}
    >
      {sections.map((section) => (
        <SideNavSection
          key={section.key}
          title={
            section.key === "overview"
              ? text("工作空间", "Workspace")
              : section.key === "configuration"
                ? text("配置管理", "Configuration")
                : text("运维管理", "Management")
          }
        >
          {section.items.map(([key, path]) => (
            <SideNavItem
              key={key}
              label={t(`nav.${key}`)}
              icon={<AppIcon name={key as IconName} />}
              href={path}
              isSelected={
                path === "/"
                  ? location.pathname === "/"
                  : location.pathname.startsWith(path)
              }
              endContent={
                key === "status" && status.error ? (
                  <span
                    className="size-1.5 rounded-full"
                    style={{ backgroundColor: "var(--color-error)" }}
                  />
                ) : undefined
              }
            />
          ))}
        </SideNavSection>
      ))}
    </SideNav>
  );
}

export default function Shell() {
  return (
    <AppShell variant="elevated" contentPadding={0} sideNav={<Navigation />}>
      <Suspense fallback={<PageLoading />}>
        <Outlet />
      </Suspense>
    </AppShell>
  );
}

/**
 * Tiny meter for the sidebar footer. The label stays on the left; the bar
 * itself is slim (6px) while its numeric value is centered over it in 10px
 * text, so the number overhangs the track and reads on top of the soft fill.
 */
function Meter({
  label,
  value,
  percent,
  color,
}: {
  label: string;
  value: string;
  percent: number;
  color: string;
}) {
  const width = Math.max(0, Math.min(100, percent));
  return (
    <div className="flex w-full items-center gap-2">
      <span
        className="w-8 shrink-0 text-[11px] font-medium"
        style={{ color: "var(--color-text-secondary)" }}
      >
        {label}
      </span>
      <div className="relative h-3.5 min-w-0 flex-1">
        <div
          className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full"
          style={{ backgroundColor: "var(--color-background-muted)" }}
        >
          <div
            className="h-full rounded-full transition-[width] duration-500"
            style={{ width: `${width}%`, backgroundColor: color }}
          />
        </div>
        <span
          className="absolute inset-0 flex items-center justify-center text-[10px] leading-none font-medium"
          style={{ color: "var(--color-text-primary)" }}
        >
          {value}
        </span>
      </div>
    </div>
  );
}
