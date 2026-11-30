import type { ReactNode } from "react";
import { useI18n } from "@/i18n";
import { extractApiError } from "@/api/errors";
import { AppIcon, type IconName } from "@/components/icon/AppIcon";
import { ActionButton } from "@/components/common/action-button";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState as AstryxEmptyState } from "@astryxdesign/core/EmptyState";
import { HStack } from "@astryxdesign/core/HStack";
import { Heading } from "@astryxdesign/core/Heading";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

export { ActionButton };

/** Shared page frame: capped content width, one heading band, then content. */
export function Page({
  title,
  description,
  actions,
  children,
  maxWidth = 1440,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  maxWidth?: number;
}) {
  return (
    <VStack
      gap={6}
      padding={6}
      className="mx-auto w-full min-w-0"
      style={{ maxWidth }}
    >
      <PageHeading title={title} description={description}>
        {actions}
      </PageHeading>
      {children}
    </VStack>
  );
}

export function PageHeading({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const trailing = actions ?? children;
  return (
    <HStack justify="between" align="start" gap={4} wrap="wrap">
      <VStack gap={1} className="min-w-0">
        <Heading level={1}>{title}</Heading>
        {description ? (
          <Text color="secondary" display="block">
            {description}
          </Text>
        ) : null}
      </VStack>
      {trailing ? (
        <HStack gap={2} wrap="wrap" align="center">
          {trailing}
        </HStack>
      ) : null}
    </HStack>
  );
}

export function ErrorState({
  error,
  retry,
}: {
  error: unknown;
  retry?: () => void;
}) {
  const { text, t } = useI18n();
  if (!error) return null;
  return (
    <Banner
      status="error"
      role="alert"
      title={text("无法加载数据", "Unable to load data")}
      description={extractApiError(error).message}
      endContent={
        retry ? (
          <Button
            label={t("common.refresh")}
            size="sm"
            variant="secondary"
            onClick={retry}
          />
        ) : undefined
      }
    />
  );
}

export function EmptyState({
  title,
  description,
  icon = "proxies",
  children,
}: {
  title?: string;
  description?: string;
  icon?: IconName;
  children?: ReactNode;
}) {
  const { text } = useI18n();
  return (
    <AstryxEmptyState
      icon={<AppIcon name={icon} size={28} />}
      title={title ?? text("暂无数据", "No data yet")}
      description={
        description ??
        text(
          "添加配置后，相关数据会显示在这里。",
          "Your data will appear here when it is available.",
        )
      }
      actions={children}
    />
  );
}

export function PageLoading() {
  return (
    <VStack gap={4} padding={6} aria-busy>
      <Skeleton width={240} height={32} />
      <HStack gap={4} wrap="wrap">
        {[1, 2, 3].map((index) => (
          <Skeleton key={index} width={240} height={96} />
        ))}
      </HStack>
      <Skeleton width="100%" height={320} />
    </VStack>
  );
}

export function Choice({
  label,
  value,
  options,
  onChange,
  className,
  disabled,
  width,
  placeholder,
  required,
  id: _id,
}: {
  label: string;
  value?: number | string | null;
  options: { label: string; value: string | number }[];
  onChange: (value: string) => void;
  className?: string;
  disabled?: boolean;
  width?: number | string;
  placeholder?: string;
  required?: boolean;
  /** Legacy prop: the Astryx field owns its own input id. */
  id?: string;
}) {
  return (
    <Selector
      label={label}
      isLabelHidden
      placeholder={placeholder ?? label}
      value={value == null ? "" : String(value)}
      options={options.map((option) => ({
        value: String(option.value),
        label: option.label,
      }))}
      onChange={(next) => {
        if (next != null) onChange(next);
      }}
      isDisabled={disabled}
      isRequired={required}
      width={width}
      containerClassName={className}
    />
  );
}

export function RuntimeBadge({
  running,
  children,
}: {
  running?: boolean;
  children?: ReactNode;
}) {
  const { text } = useI18n();
  const label = running ? text("运行中", "Running") : text("已停止", "Stopped");
  return (
    <HStack gap={1.5} align="center">
      <StatusDot
        variant={running ? "success" : "neutral"}
        label={label}
        isPulsing={running}
      />
      <Text type="supporting">{children ?? label}</Text>
    </HStack>
  );
}
