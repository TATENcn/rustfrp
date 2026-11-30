import { useState } from "react";
import { useToast } from "@astryxdesign/core/Toast";
import { Card } from "@astryxdesign/core/Card";
import { FileInput } from "@astryxdesign/core/FileInput";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";
import { downloadBackup, importFrpcToml } from "@/api/config";
import { data, useAction } from "@/hooks/api";
import { useI18n } from "@/i18n";
import { AppIcon } from "@/components/icon/AppIcon";
import { ActionButton } from "@/components/common/action-button";

export function Transfer() {
  const { t, text } = useI18n();
  const showToast = useToast();
  const [name, setName] = useState("imported"),
    [file, setFile] = useState<File | null>(null);
  const importing = useAction(async () => {
    if (!file || !name.trim()) throw new Error(t("configTransfer.selectFile"));
    const result = await data(importFrpcToml(name.trim(), await file.text()));
    showToast({
      body: t("configTransfer.importSuccess", {
        profile: result.profile_name,
        proxies: result.proxies_imported,
        visitors: result.visitors_imported,
      }),
    });
    setFile(null);
  });
  const exporting = useAction(
    () => downloadBackup(),
    t("configTransfer.exportSuccess"),
  );
  return (
    <Grid columns={{ minWidth: 360 }} gap={4}>
      <Card>
        <VStack gap={4}>
          <VStack gap={1}>
            <AppIcon
              name="upload"
              className="text-secondary"
              size={22}
            />
            <Heading level={2}>{t("configTransfer.importTitle")}</Heading>
            <Text type="supporting">{t("configTransfer.importHint")}</Text>
          </VStack>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              importing.mutate();
            }}
          >
            <VStack gap={4}>
              <TextInput
                label={t("configTransfer.profileName")}
                value={name}
                isRequired
                isDisabled={importing.isPending}
                onChange={setName}
              />
              <FileInput
                label={t("configTransfer.chooseFile")}
                accept=".toml,text/plain"
                value={file}
                isRequired
                isDisabled={importing.isPending}
                description={text(
                  "导入为新的服务器配置及关联代理。",
                  "Creates a server profile and its associated proxies.",
                )}
                onChange={(next) =>
                  setFile(Array.isArray(next) ? (next[0] ?? null) : next)
                }
              />
              <div>
                <ActionButton
                  type="submit"
                  variant="primary"
                  busy={importing.isPending}
                  disabled={!file || !name.trim()}
                  icon={<AppIcon name="upload" />}
                >
                  {t("configTransfer.import")}
                </ActionButton>
              </div>
            </VStack>
          </form>
        </VStack>
      </Card>
      <Card>
        <VStack gap={4}>
          <VStack gap={1}>
            <AppIcon
              name="download"
              className="text-secondary"
              size={22}
            />
            <Heading level={2}>{t("configTransfer.exportTitle")}</Heading>
            <Text type="supporting">{t("configTransfer.exportHint")}</Text>
          </VStack>
          <div>
            <ActionButton
              variant="secondary"
              busy={exporting.isPending}
              icon={<AppIcon name="download" />}
              onClick={() => exporting.mutate()}
            >
              {t("configTransfer.export")}
            </ActionButton>
          </div>
        </VStack>
      </Card>
    </Grid>
  );
}
