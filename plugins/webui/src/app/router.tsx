import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { LinkProvider } from "@astryxdesign/core/Link";
import { PageLoading } from "@/components/common/page";
import Shell from "./shell";
import { AppLink } from "./link";

const Overview = lazy(() => import("@/features/overview/page"));
const Resources = lazy(() => import("@/features/resources/page"));
const Bindings = lazy(() => import("@/features/bindings/page"));
const Certificates = lazy(() => import("@/features/certificates/page"));
const Downloads = lazy(() => import("@/features/downloads/page"));
const Logs = lazy(() => import("@/features/logs/page"));
const Settings = lazy(() => import("@/features/settings/page"));
const Login = lazy(() => import("@/features/auth/login"));

export default function Router() {
  return (
    <LinkProvider component={AppLink}>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path="login" element={<Login />} />
          <Route path="/" element={<Shell />}>
            <Route index element={<Overview />} />
            {(["profiles", "proxies", "visitors"] as const).map((kind) => (
              <Route
                key={kind}
                path={`${kind}/*`}
                element={<Resources key={kind} kind={kind} />}
              />
            ))}
            <Route path="bindings" element={<Bindings />} />
            <Route path="certificates" element={<Certificates />} />
            <Route path="downloads" element={<Downloads />} />
            <Route path="logs" element={<Logs />} />
            <Route path="status" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </LinkProvider>
  );
}
