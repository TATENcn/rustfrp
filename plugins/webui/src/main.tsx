import { StrictMode, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Theme } from "@astryxdesign/core/theme";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import zhCN from "@astryxdesign/core/locales/zh-CN.generated.js";
import { LayerProvider } from "@astryxdesign/core/Layer";
import { I18nProvider, useI18n } from "@/i18n";
import { PreferencesProvider, usePreferences } from "@/hooks/preferences";
import Router from "@/app/router";
import { rustfrpTheme } from "@/styles/rustfrp";
import "@/styles/layers.css";
import "@/styles/app.css";

const client = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 1500, refetchIntervalInBackground: false },
    mutations: { retry: false },
  },
});

function ThemedApp({ children }: { children: ReactNode }) {
  const { mode } = usePreferences();
  const { locale } = useI18n();
  return (
    <Theme theme={rustfrpTheme} mode={mode}>
      <InternationalizationProvider
        locale={locale === "zh" ? "zh-CN" : "en"}
        messages={locale === "zh" ? { "zh-CN": zhCN } : undefined}
      >
        <LayerProvider>{children}</LayerProvider>
      </InternationalizationProvider>
    </Theme>
  );
}

createRoot(document.getElementById("app")!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <PreferencesProvider>
        <I18nProvider>
          <ThemedApp>
            <HashRouter>
              <Router />
            </HashRouter>
          </ThemedApp>
        </I18nProvider>
      </PreferencesProvider>
    </QueryClientProvider>
  </StrictMode>,
);
