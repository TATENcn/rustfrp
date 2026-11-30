import type { ProcessInfo } from "@/api/types";
import { useI18n } from "@/i18n";
import { Badge } from "@astryxdesign/core/Badge";
import { DataTable } from "./data-table";
import { RuntimeBadge } from "./page";

export function ProcessTable({ processes }: { processes: ProcessInfo[] }) {
  const { text } = useI18n();
  return (
    <DataTable
      rows={processes}
      rowKey={(process) => process.profile_id}
      columns={[
        {
          key: "name",
          title: text("服务器", "Profile"),
          sort: (process) => process.profile_name,
          cell: (process) => process.profile_name,
        },
        {
          key: "status",
          title: text("状态", "Status"),
          cell: (process) => <RuntimeBadge running={process.running} />,
        },
        {
          key: "pid",
          title: "PID",
          cell: (process) => (
            <span className="font-mono text-xs">{process.pid ?? "—"}</span>
          ),
        },
        {
          key: "restarts",
          title: text("重启次数", "Restarts"),
          sort: (process) => process.restart_count,
          align: "end",
          cell: (process) => process.restart_count,
        },
        {
          key: "detail",
          title: text("最近异常", "Last failure"),
          cell: (process) =>
            process.last_failure ? (
              <Badge variant="error" label={process.last_failure.summary} />
            ) : (
              <span className="text-xs text-secondary">—</span>
            ),
        },
      ]}
    />
  );
}
