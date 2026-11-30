---
doc_id: 04-DEPENDENCIES
version: 1.0.0
last_modified: 2026-06-23
modification_policy: reference
summary: 完整第三方依赖清单、选型理由、版本锁定策略、API 版本演进
---

# 依赖清单与技术选型

## 一、Workspace 级依赖

所有 workspace member 共享的版本声明，定义在根 `Cargo.toml` 的 `[workspace.dependencies]` 中。

```toml
[workspace.dependencies]
# === 异步运行时 ===
tokio = { version = "1", features = ["full"] }

# === 序列化 ===
serde = { version = "1", features = ["derive"] }
serde_json = "1"
toml = "0.8"

# === 数据库 ===
rusqlite = { version = "0.31", features = ["bundled", "vtab"] }

# === 错误处理 ===
thiserror = "1"
anyhow = "1"                # 仅应用层（monitor、gui），核心层禁止使用

# === 日志 ===
tracing = "0.1"
tracing-subscriber = { version = "0.3", features = ["env-filter", "json"] }

# === 校验（手写，不引入 validator/garde） ===
# MVP 阶段校验规则仅 3 项（IP/端口/Token），手写即可
# 未来若规则膨胀，评估引入 garde（零依赖 derive 宏）

# === 跨平台 ===
cfg-if = "1"

# === ID 生成 ===
uuid = { version = "1", features = ["v4"] }

# === 时间 ===
chrono = { version = "0.4", features = ["serde"] }

# === 内存分配 ===
# 编译时可选，通过 feature flag 切换
mimalloc = { version = "0.1", optional = true }
tikv-jemallocator = { version = "0.5", optional = true }

# === CLI（监控服务器与 daemon 模式使用） ===
clap = { version = "4", features = ["derive"] }

# === HTTP 客户端（仅 monitor 和 frp 管理 crate 使用） ===
reqwest = { version = "0.12", features = ["rustls-tls"], default-features = false }
```

### 内存分配器可配置

```
# 默认：ARM 设备（路由器）用 mimalloc，x86_64 用 jemalloc
[features]
default = []
jemalloc = ["tikv-jemallocator"]
mimalloc-dep = ["mimalloc"]

# 用户编译时选择：
# cargo build --features jemalloc    → x86_64 服务器
# cargo build --features mimalloc-dep → ARM 嵌入式
# cargo build                         → 系统默认分配器
```

---

## 二、核心层 `rustfrp-client` 依赖

**定位**：微内核。只含 SQLite CRUD + TOML 生成 + 进程管理 + 插件管理器。**不含网络 I/O、不含 UI、不含文件下载。**

```toml
# crates/rustfrp-core/Cargo.toml
[dependencies]
tokio.workspace = true
serde.workspace = true
serde_json.workspace = true
toml.workspace = true
rusqlite.workspace = true
thiserror.workspace = true
tracing.workspace = true
uuid.workspace = true
chrono.workspace = true

# 核心层专用（零网络依赖）
dirs = "5"                    # 获取系统标准目录
sha2 = "0.10"                 # SHA256（迁移 checksum 校验）
```

**核心层绝不引入**：`reqwest`、`flate2`、`tar`、`anyhow`、`axum`。HTTP API 由独立的 `rustfrp-daemon` crate 负责，FRP 二进制下载/解压由独立的 `rustfrp-bin` crate 负责。

---

## 三、Daemon 层 `rustfrp-daemon` 依赖

**定位**：HTTP API 服务器 + daemon 二进制。依赖 `rustfrp-client` 库，添加 axum HTTP 层。
仅当启用 `http-api` feature 时包含 HTTP 依赖；嵌入式目标不编译此 crate。

```toml
# crates/rustfrp-daemon/Cargo.toml
[dependencies]
rustfrp-client = { path = "../client" }
rustfrp-common = { path = "../common" }
tokio = { workspace = true, features = ["process", "sync", "time", "signal", "net"] }
serde.workspace = true
serde_json.workspace = true
tracing.workspace = true
tracing-subscriber = { workspace = true }
uuid.workspace = true
chrono.workspace = true
clap = { workspace = true }

# HTTP API (optional via feature flag)
axum = { version = "0.7", optional = true }
tower = { version = "0.4", optional = true }
tower-http = { version = "0.5", optional = true, features = ["cors", "trace"] }
```

**安全限制**：
- `tower-http` Trace 层明确禁用 body logging（避免 token 泄露到日志）
- API 默认绑定 `127.0.0.1`，MVP 阶段不鉴权（`NoAuth`）
- 鉴权中间件预留 `AuthMiddleware` trait 接口，未来可替换为 `BearerToken`

---

## 四、FRP 二进制管理层 `rustfrp-bin` 依赖

**定位**：FRP 二进制文件的下载、校验、解压、版本检测。从核心层拆分出来，无头模式（路由器）不编译此 crate，实现真正零网络依赖。

```toml
# crates/rustfrp-frp/Cargo.toml
[dependencies]
tokio.workspace = true
serde.workspace = true
thiserror.workspace = true
tracing.workspace = true

dirs = "5"
sha2 = "0.10"
flate2 = "1"                  # 解压 .tar.gz
tar = "0.4"
reqwest = { version = "0.12", features = ["rustls-tls"], default-features = false }
```

---

## 五、插件 SDK `rustfrp-sdk` 依赖

**定位**：提供给插件开发者使用的 SDK。包含 PluginContext、权限枚举、WIT 接口定义。

```toml
# crates/rustfrp-sdk/Cargo.toml
[dependencies]
wasmtime = "24"               # WASM 运行时
libloading = "0.8"            # 动态库加载
serde.workspace = true
serde_json.workspace = true
tracing.workspace = true
thiserror.workspace = true
```

---

## 六、监控服务器 `rustfrp-monitor` 依赖

**定位**：Pull 模式指标采集 + Web 大盘。

```toml
# crates/rustfrp-monitor/Cargo.toml
[dependencies]
tokio.workspace = true
serde.workspace = true
serde_json.workspace = true
reqwest.workspace = true
clap.workspace = true
tracing.workspace = true
thiserror.workspace = true

axum = "0.7"                  # Web 框架
tower = "0.4"
tower-http = { version = "0.5", features = ["cors", "trace"] }
prometheus = "0.13"           # Prometheus 客户端库
```

---

## 七、桌面端 `plugins/gui` 依赖

桌面端不重写前端：`plugins/webui` 的构建产物同时服务浏览器、容器和桌面窗口，
`plugins/gui` 只提供原生外壳。两个包的依赖见 `plugins/webui/package.json` 与
`plugins/gui/src-tauri/Cargo.toml`，此处记录**为何选这几个**。

### 7.1 Rust 侧（`plugins/gui/src-tauri/Cargo.toml`）

```toml
tauri = { version = "2", features = ["tray-icon"] }
tauri-build = "2"
tauri-plugin-single-instance = "2"   # 第二次启动聚焦已有窗口后退出
tauri-plugin-window-state = "2"      # 窗口位置/大小持久化
tauri-plugin-dialog = "2"            # 启动失败时的阻塞式错误提示

rustfrp-daemon = { path = "../../../crates/rustfrp-daemon" }  # DesktopSession
rustfrp-common = { path = "../../../crates/common" }          # 日志 / panic hook
```

**未采用的插件**（原设计列出，实际不需要）：

| 插件 | 不用的理由 |
|---|---|
| `tauri-plugin-shell` | 只会扩大 IPC 攻击面；"打开数据目录"用平台 `xdg-open`/`open`/`explorer` 一行命令即可 |
| `tauri-plugin-notification` | 断线告警走已有插件系统与 WebUI，不在外壳重复实现 |
| `tauri-plugin-autostart` | 首版不做开机自启；需要时单加一个插件，成本不变 |
| `tauri-plugin-store` | 窗口状态由 window-state 负责，其余偏好存在 WebUI 的 `localStorage` |
| `ts-rs` | 无 IPC command，就没有 Rust→TS 类型需要同步；API 契约在 OpenAPI/`api/types.ts` |

`tauri-plugin-single-instance` 在 Linux 依赖 D-Bus 会话总线；总线不可用时插件
只记一条 warning 并正常启动（已核对其实现），此时互斥仍由 `instance.lock` 兜底。

### 7.2 构建期工具

| 工具 | 用途 |
|---|---|
| `@tauri-apps/cli`（`plugins/gui` devDependency） | `tauri dev` / `tauri build` / `tauri icon` |
| `bun` | 执行 WebUI 与外壳的 npm 脚本 |
| `rsvg-convert`（仅重新生成图标时需要） | 由 `app-icon.svg` 渲染 1024px 母版 |

### 7.3 系统依赖（Linux）

| 包 | 用途 |
|---|---|
| `libwebkit2gtk-4.1-0` | WebView 运行时 |
| `libayatana-appindicator3-1` | 托盘图标 |
| `libgtk-3-0` | 窗口 |

deb 自动声明这三项；AppImage 不声明，运行时缺失会导致启动失败。

## 八、开发/测试/构建依赖

```toml
[workspace.dev-dependencies]
tempfile = "3"
test-log = "0.2"
rstest = "0.22"               # 参数化测试
mockall = "0.13"              # trait mock
criterion = "0.5"             # 性能基准测试
proptest = "1.5"              # 属性测试
serial_test = "3.1"           # 串行化测试（SQLite 测试需要）
pretty_assertions = "1"       # assert_eq! 的 diff 视图
tokio-test = "0.4"            # tokio 测试工具
insta = "1"                   # TOML 输出快照测试
loom = "0.7"                  # 并发 bug 检测（可选，编译慢）
```

---

## 九、选型理由

| 依赖 | 为什么选它 | 为什么没选替代品 |
|---|---|---|
| `mimalloc` | ARM 架构下表现优于 jemalloc（页表开销 4KB vs 4MB）；嵌入式设备更友好 | jemalloc 在 x86_64 服务器场景更强。通过 feature flag 让用户可选 |
| `rusqlite` + `bundled` | 编译时嵌入 SQLite，不依赖系统 libsqlite3，真正零配置 | `sqlx` 需要运行时数据库连接串，破坏"单文件"哲学 |
| `wasmtime` | 字节码联盟出品，Rust 生态最成熟的 WASM 运行时；安全沙箱完善 | `wasmer` 商业背景重，`wasmedge` 对非 Linux 平台支持弱 |
| `reqwest` + `rustls` | 纯 Rust TLS 实现，跨平台编译零痛苦 | `openssl` 在交叉编译时需要目标平台的 OpenSSL 头文件，极痛苦 |
| `axum` | tokio 生态最活跃的 Web 框架，零开销抽象 | `actix-web` 有自己独立的运行时，与 tokio 生态不完全兼容 |
| `ts-rs` | Rust struct 自动生成 TypeScript 类型定义，防止 IPC 类型漂移 | 手动维护两份类型定义极易不一致 |
| `insta` | TOML 输出快照测试，FRP 配置升级时可以快速发现生成内容变化 | 手写断言每次都要更新大量字符串 |
| `proptest` | 自动生成边界用例测试校验器，人工难以穷举所有非法输入 | 手写测试用例覆盖不全 |
| `just` | Rust 生态主流任务运行器，语法简洁，跨平台 | Makefile 语法晦涩且 Unix 独占；`cargo-make` 额外依赖太重 |

---

## 十、版本锁定策略

| 策略项 | 决定 |
|---|---|
| 依赖版本声明 | 使用 caret（`^`），即 `"1"` 表示 `>=1.0.0, <2.0.0` |
| 锁定文件 | `Cargo.lock` 和 `package-lock.json` 都提交进仓库 |
| 次要/补丁升级 | CI 通过则 Dependabot 自动合并 |
| 主版本升级 | 人工评估变更日志，需在 PR 中附升级理由 |
| 安全漏洞 | `cargo audit` 每日 CI 运行。`critical` 级别 24 小时内修复，`high` 级别 72 小时 |
| `cargo deny` | 每次 push 运行，检查：重复依赖、许可证冲突、被禁用的 crate |
| 降级规则 | 若升级导致 CI 失败且 2 小时内无法修复，回退到上一个通过版本 |
| Rust MSRV | 始终跟随最新 stable。不承诺支持旧版 Rust 编译器 |

---

## 十一、API 版本演进策略（WIT 接口）

插件 API（WIT 定义）发布后遵循语义化版本：

| 变更类型 | 示例 | 版本号变化 |
|---|---|---|
| 新增可选字段/函数 | 在 `traffic` interface 中新增 `get-history` 函数 | MINOR 升 |
| 新增必填字段 | `frps-profile` record 新增必填字段 | MAJOR 升 |
| 删除函数/字段 | 删除 `subscribe` 函数 | MAJOR 升 |
| 修改字段类型 | `server-port: u16` → `u32` | MAJOR 升 |

**兼容性承诺**：
- 同一个 MAJOR 版本内，插件不需要重新编译
- MAJOR 升时，提供至少一个 MAJOR 版本的过渡期（旧接口标记 `#[deprecated]`）
- 插件 `manifest.json` 中 `min_core_version` 声明最低核心版本

---

## 十二、不引入的依赖

| 不引入 | 原因 |
|---|---|
| `openssl` / `openssl-sys` | 交叉编译需要目标平台的 OpenSSL 头文件，在 ARM 嵌入式目标上极度痛苦。全部用 `rustls` |
| `sqlx` | 需要运行时数据库连接串。`rusqlite` 的编译时嵌入更契合"单文件"哲学 |
| `actix-web` | 自带 actor 运行时，与 tokio 生态不完全兼容 |
| `validator` | 为 HTTP 表单校验设计，拖入 Web 框架依赖链。FRP 配置校验手写解决 |
| `anyhow`（核心层） | 核心层需要结构化错误。`anyhow` 仅在应用层（monitor/gui）使用 |
| UI 组件库（Element Plus / Ant Design Vue / Vuetify 等） | 自带设计系统，强制风格一致性但破坏自主视觉。用 Headless UI + TailwindCSS |


## WebUI React 迁移依赖（2026-10）

WebUI 按用户要求迁移到原版 shadcn/ui，当前依赖以
`plugins/webui/package.json` 和 `bun.lock` 为准。React / React DOM、React Router
替代 Vue / Vue Router；TanStack Query 替代 Pinia 的服务端数据缓存与轮询；
shadcn/ui 仓库源码与 Radix、Sonner、class-variance-authority、clsx、tailwind-merge
替代 Naive UI；TanStack Virtual 保留日志虚拟列表；Lucide React 替代 Vue 专用
Iconify 插件。保留 Tailwind CSS 4、ofetch、ansi_up 和 Intl 格式化。
移除未使用的 ECharts，不增加图表运行时依赖。

构建使用 `@vitejs/plugin-react`、React 类型包及 TSX 检查；Playwright 仅用于开发回归测试。
新增依赖不进入 Rust 核心层，也不改变后端网络或持久化模型。

### WebUI 重建补充（2026-10）

用户明确要求使用成熟折线图库，新增 Recharts 3（由官方 shadcn Chart registry 安装）。图表随仪表盘路由懒加载。移除手绘指标图；UI 保持 React + shadcn/ui 单一组件体系，未引入第二套组件库。

### WebUI Astryx 组件迁移（2026-11）

用户要求 UI 改用 Meta 的 Astryx 组件库（0.7.17），布局参考 frpc-desktop。当前依赖以
`plugins/webui/package.json` 与 `bun.lock` 为准：

- 运行期新增 `@astryxdesign/core`、`@astryxdesign/theme-neutral`（图标注册表与
  Figtree 字体基座）及 peer `@stylexjs/stylex`。Astryx 以预编译 CSS/JS 发布，
  Vite 无需 babel/StyleX 构建插件；应用代码不写 `stylex.create()`。
- 开发期新增 `@astryxdesign/cli`，用于 `component`/`docs` 查询与 `theme build`；
  主题产物 `src/styles/theme.css`、`src/styles/rustfrp.js` 提交入库，
  `bun run check:theme` 校验产物与 `src/styles/theme.ts` 一致。
- 移除 shadcn/ui 源码目录 `src/components/ui` 及 `radix-ui`、`sonner`、
  `class-variance-authority`、`clsx`、`tailwind-merge`、`tw-animate-css`。
  组件替换：`Button`/`IconButton`、`TextInput`/`NumberInput`/`TextArea`、
  `Selector`、`TabList`、`Table`、`Dialog`/`AlertDialog`、`Badge`、
  `useToast`、`Card`/`Section`。
- 保留 Tailwind CSS 4，仅作布局工具类；颜色使用 Astryx token 桥
  （`text-secondary`、`bg-surface`、`border-border`），不再保留 shadcn 语义变量。
  级联层顺序由 `src/styles/layers.css` 首先导入声明。
- 图表继续使用 Recharts 3，但去掉 shadcn Chart 封装，直接按 Astryx token 绘制。
- Astryx 内置文案通过 `InternationalizationProvider` 跟随 WebUI 语言（zh-CN/en），
  与现有 typed message map 并存。

构建使用 `@vitejs/plugin-react`、React 类型包及 TSX 检查；Playwright 仅用于开发回归测试。
新增依赖不进入 Rust 核心层，也不改变后端网络、FRP 语义或持久化模型。

### Linux 流量采集（2026-10）

守护进程增加仅 Linux 目标的 `libc` 直接依赖（锁文件已有该版本），用于只读 TCP SOCK_DIAG 查询。无需 eBPF 工具、额外后台进程或新的核心层依赖。

### 桌面端外壳（2026-11）

新增 `plugins/gui`（Tauri v2）**不改变** Rust 依赖图：它只依赖 `rustfrp-daemon`
的 `DesktopSession` 与 `rustfrp-common` 的日志/panic hook，没有引入新的网络、
持久化或异步运行时依赖。该 crate 在根 `Cargo.toml` 中 `exclude`，因此
`tauri`、`tauri-plugin-*` 及其 GTK/WebKit 构建链不会进入 workspace 锁文件，
也不会成为无桌面机器与 CI runner 的前置条件。删除了原设计里未使用的
`tauri-plugin-shell`/`-notification`/`-autostart`/`-store` 与 `ts-rs`（无 IPC
command，无需类型导出）。

### v0.4.0 发布依赖修复

发布供应链检查要求更新 Wasmtime 36 LTS 至 36.0.19、ZIP 至 9.x，并更新
rustls、rustls-webpki、webpki-roots 与 Tokio 锁定版本，修复 RustSec 报告的问题。
ZIP 使用方式保持单文件读取，不调用归档整体解压；继续使用官方校验和验证。
