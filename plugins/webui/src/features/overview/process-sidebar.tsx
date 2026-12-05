import type { ProcessInfo } from "@/api/types";
import { useI18n } from "@/i18n";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { RuntimeBadge } from "@/components/common/page";
import { AppIcon } from "@/components/icon/AppIcon";

export function ProcessSidebar({ processes }: { processes: ProcessInfo[] }) {
  const { text } = useI18n();
  return (
    <Card>
      <VStack gap={3}>
        <div className="flex items-start justify-between gap-2">
          <VStack gap={1}>
            <Heading level={3}>{text("实例状态", "Instance status")}</Heading>
            <Text type="supporting">
              {text("实例状态与最近异常。", "Instance health and recent failures.")}
            </Text>
          </VStack>
          <Button
            variant="ghost"
            size="sm"
            label={text("管理", "Manage")}
            endContent={<AppIcon name="right" />}
            href="/bindings"
          />
        </div>
        <Divider />
        {processes.length ? (
          <div className="max-h-[min(560px,65dvh)] overflow-y-auto overscroll-contain">
            <List hasDividers density="compact">
              {processes.map((process) => (
                <ListItem
                  key={process.profile_id}
                  label={process.profile_name}
                  description={
                    <VStack gap={1}>
                      <Text type="supporting">
                        PID {process.pid ?? "—"} ·{" "}
                        {text(
                          `${process.restart_count} 次重启`,
                          `${process.restart_count} restarts`,
                        )}
                      </Text>
                      <Text
                        type="supporting"
                        color={process.last_failure ? "primary" : "secondary"}
                      >
                        {process.last_failure?.summary ??
                          text("暂无异常", "No recent failures")}
                      </Text>
                    </VStack>
                  }
                  endContent={<RuntimeBadge running={process.running} />}
                />
              ))}
            </List>
          </div>
        ) : (
          <Text color="secondary">
            {text("暂无实例", "No instances yet")}
          </Text>
        )}
        <Text type="supporting">
          {text(
            `共 ${processes.length} 个实例`,
            `${processes.length} instances`,
          )}
        </Text>
      </VStack>
    </Card>
  );
}
