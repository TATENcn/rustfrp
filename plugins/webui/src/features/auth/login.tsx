import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { getStatus } from "@/api/system";
import { data } from "@/hooks/api";
import { useI18n } from "@/i18n";
import { AppIcon } from "@/components/icon/AppIcon";
import { ActionButton, ErrorState } from "@/components/common/page";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";

export default function Login() {
  const { t, text } = useI18n(),
    navigate = useNavigate(),
    client = useQueryClient();
  const [token, setToken] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>();
  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <VStack gap={4} width={380} className="max-w-full">
        <HStack gap={2} align="center" justify="center">
          <span
            className="flex size-8 items-center justify-center rounded-lg"
            style={{
              backgroundColor: "var(--color-accent)",
              color: "var(--color-on-accent)",
            }}
          >
            <AppIcon name="proxies" size={18} />
          </span>
          <Text weight="semibold">RustFRP</Text>
        </HStack>
        <Card elevation="low">
          <VStack gap={4}>
            <VStack gap={1}>
              <Heading level={2}>{text("登录控制台", "Welcome back")}</Heading>
              <Text color="secondary">
                {text(
                  "使用 API Token 访问你的网络配置。",
                  "Enter your API token to manage your network.",
                )}
              </Text>
            </VStack>
            <ErrorState error={error} />
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy || !token.trim()) return;
                setBusy(true);
                setError(undefined);
                localStorage.setItem("api_token", token.trim());
                try {
                  await data(getStatus());
                  client.clear();
                  navigate("/", { replace: true });
                } catch (reason) {
                  localStorage.removeItem("api_token");
                  setError(reason);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <VStack gap={4}>
                <TextInput
                  label={t("auth.tokenLabel")}
                  type="password"
                  autoComplete="current-password"
                  value={token}
                  onChange={setToken}
                  isRequired
                  isDisabled={busy}
                  description={text(
                    "请输入服务端配置的访问令牌。",
                    "Use the access token configured on your server.",
                  )}
                />
                <ActionButton
                  className="w-full"
                  width="100%"
                  variant="primary"
                  type="submit"
                  busy={busy}
                >
                  {t("auth.login")}
                </ActionButton>
              </VStack>
            </form>
          </VStack>
        </Card>
        <Text type="supporting" justify="center">
          {text(
            "集中管理连接，让服务触手可及。",
            "Your connections, all in one place.",
          )}
        </Text>
      </VStack>
    </div>
  );
}
