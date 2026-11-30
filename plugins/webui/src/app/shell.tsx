import { Suspense } from "react";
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
  // Read the running daemon's version rather than hardcoding it: the build in
  // the window is whatever that daemon serves, so a literal here drifts on every
  // release (v0.5.0 shipped a sidebar still claiming v0.4.0).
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

  return (
    <SideNav
      header={
        <SideNavHeading
          heading="RustFRP"
          subheading={text("网络控制台", "Network console")}
          headingHref="/"
          icon={
            <span
              className="flex size-8 items-center justify-center rounded-lg"
              style={{
                backgroundColor: "var(--color-accent)",
                color: "var(--color-on-accent)",
              }}
            >
              <AppIcon name="proxies" size={18} />
            </span>
          }
        />
      }
      footer={
        <VStack gap={2} className="w-full">
          <VStack gap={1}>
            <HStack justify="between" gap={2}>
              <Text type="supporting">CPU</Text>
              <Text type="supporting">
                {latest ? formatPercent(latest.system_cpu_percent, locale) : "—"}
              </Text>
            </HStack>
            <HStack justify="between" gap={2}>
              <Text type="supporting">{text("内存", "Memory")}</Text>
              <Text type="supporting">
                {latest
                  ? formatBytes(latest.system_memory_used_bytes, locale)
                  : "—"}
              </Text>
            </HStack>
          </VStack>
          <Text type="supporting">RustFRP v{version ?? "—"}</Text>
        </VStack>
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
      collapsible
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
