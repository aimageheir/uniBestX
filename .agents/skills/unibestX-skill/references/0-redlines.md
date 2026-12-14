# 0 红线清单与排查对照手册 (Redlines & Quick Reference Matrix)

> 本文件收录 uni-app X Vapor + TypeScript 开发中**最高频的 A.1 快速排查对照表**与 **A.2 代码生成红线清单**。
> 在生成任何 `.uvue`、`.ts` 代码并宣告完成前，必须逐条自检本清单；命中条目时按标注进一步跳转各专项分册。

---

## A.1 快速排查与对照表 (Quick Reference Matrix)

| 场景 / 报错现象 | 错误写法 | 正确规范写法 |
| :--- | :--- | :--- |
| **隐式 `any` / 弱类型透传** | `function fetchList(params) { ... }` 或直接把 `Record<string, any>` 返回给页面 | 显式标注参数/返回值类型，并在 `src/api/` 内映射为强类型 DTO |
| **定时器句柄 `TS2322` (`Timeout` vs `number`)** | `pollingTimer = setInterval(() => { ... }, ms)`（`@types/node` 污染导致返回值被判为 `Timeout`） | 使用 `ReturnType<typeof setInterval>`，或显式 `number` 时 `(setInterval(...) as any) as number` |
| **动态 `:style` 绑定空值** | `:style="parent['style']"`（未做空值兜底） | `:style="parent['style'] ?? {}"` |
| **`<text>` 混合文本嵌套** | `<text>a<text>b</text>c</text>` | 外层 `<view class="flex flex-row flex-wrap">` 内放多个兄弟 `<text>` 节点 |
| **纯文本插槽缺少 `<text>` 宿主** | `<slot>默认文案</slot>`，父级直接传入裸文本 | `<text><slot>默认文案</slot></text>`（接收纯文本的插槽必须由 `<text>` 承载；接收任意节点的插槽保持 `<slot />`，不要包 `<text>`） |
| **Tailwind 边框解析限制** | `class="border border-gray-200"` | `class="border-[1px] border-solid border-[#e2e8f0]"`（需明确指定宽度、线型与颜色） |
| **等宽字体显示 (`parse-css-font`)** | `class="font-mono"`（原生解析器缺 `font-size` 报错） | 内联 `style="font-family: monospace;"` |
| **原生 `<button>` 布局限制** | `<button class="items-center justify-center">` | 用 `<view class="flex flex-row items-center justify-center">` 包裹 |
| **`<view>` 设置文字颜色或字体类样式** | `<view class="text-[#333] text-[30px] font-bold">` | `<text class="text-[#333] text-[30px] font-bold">`（所有端统一：颜色与字体类样式都必须由 `<text>` 承载，`<view>` 不承载） |
| **页面像 AI 通用模板** | 所有区块都是同款圆角卡片 + 阴影 + 渐变；无业务依据的 `01 / 02 / 03`；每个标题都加全大写 eyebrow | 先读分册 11 写设计计划：业务主体 / 受众 / 唯一任务 / 4–6 个具名十六进制 Token / 3–5 级排版 / 一个 signature；再按分册 2 落到原生端可执行的 flex 与文本规则 |
| **Align-Items 属性限制** | `class="items-baseline"`（原生不支持 `baseline`） | `class="items-end"` 或 `class="items-center"` |
| **原生端间距（gap 与 space）支持限制** | 原生 App 端依赖 `gap`、`gap-x-*`、`gap-y-*` 或 `space-x-*`、`space-y-*` | 严禁使用 `gap` 与 `space-*`；水平排列改用 `mr-*` / `ml-*`，垂直列表挂载 `mb-*` 或 `mt-*` |
| **键盘高度全局监听与解绑平台限制** | App 端调用 `uni.onKeyboardHeightChange`（未实现），或向 `uni.offKeyboardHeightChange` 传回调函数 | App 端必须通过 `<input>`/`<textarea>` 监听 `@keyboardheightchange` 且参数标为 `UniInputKeyboardHeightChangeEvent`；全局 API 仅限微信小程序（`// #ifdef MP-WEIXIN`），且解绑时传入注册返回的 ID（详见 **3.3**） |
| **组件实例方法动态调用 (`$callMethod`)** | 强转 `as any` 后调用不存在的方法名 | 保持 `ComponentPublicInstance` 类型：`const sigRef = ref<ComponentPublicInstance \| null>(null)` 并调用 `sigRef.value?.$callMethod('clear')`（详见 **1.23**） |
| **`<web-view>` 的 `@message` 事件入参** | 回调参数标为 `(e: any)` 丢失类型提示 | 显式声明为 `(e: UniWebViewMessageEvent)`（详见 **1.24**） |
| **任意 `.ts` / `.js` 循环依赖** | 模块间 `A → B → A` 直接或间接循环；包括底层模块互相引用 `index.ts` 聚合门面、总入口反向 `export *` 自环 | **一律禁止循环依赖，依赖图必须是单向 DAG**：公共类型 / 常量 / 纯函数下沉到零依赖叶子文件；全局坚持**精准导入**（如 `@/src/config/env/env.ts`、`@/src/utils/systemInfo/index.ts`）；第三方模块从其**公开入口**导入（如 `@/uni_modules/route-bestX/index.uts`）（详见 **1.22**） |
| **H5 双向滚动拖不动 / 放大后被压回屏宽** | `<scroll-view direction="all"><view class="flex flex-row"><image style="width:812px" /></view></scroll-view>` | 溢出元素**直挂** `scroll-view` 并显式 `flex-shrink:0`：`<scroll-view direction="all"><image :style="'width:812px;flex-shrink:0'" /></scroll-view>`；居中用左右 `margin`，别用 `justify-content:center`（详见 **2.22**） |
| **绝对定位图元画布放大后拖不动** | 内容是一层 `<view>` 里的一堆 `position:absolute` 图元，套在 `scroll-view` 内被中间层裁掉 | **不滚动，改手指平移**：承载区 flex 居中 + 画布自己吃 `touchstart/move/end`，`canvasStyle = rootStyle + 'left:${panX}px;top:${panY}px;'`，并做 `clamp(±画布尺寸)` 限幅与切档复位（详见 **2.22** 补充） |
| **加了 `flatten` 后点击 / 触摸没反应、遮罩层压不住、阴影没了** | 在挂了 `@click` / `@touch*` 的元素，或依赖 `z-index` / `visibility` / `background-image` / `display:fixed` 的元素上拍平 | 只给**纯装饰、无事件、不依赖 z-index/visibility** 的元素拍平；交互元素与遮罩层一律不拍。仅蒸汽模式生效（`vapor:true`）；初始化属性不能动态绑定；**鸿蒙要至少两个相邻元素同时拍平才有收益**（详见 **3.24**） |
| **App 端 `min-width` / `min-height` / `max-width:100%` 静默失效** | 写百分比 `min-height:100%` / `min-width:100%` / `max-width:100%`（原生端只认 `number` 与 `px`） | 「至少撑满」写 `flex:1`、「至多铺满」写 `width:100%`，带 padding / border 时补 `box-sizing:border-box`（详见 **2.23**） |
| **流式渲染时 App 闪退 `UTS instance N is not registered`** | 计时器每来一个 chunk 就把未闭合的整串内容喂给富文本渲染器（`streamText.value = full`） | 接收与渲染分离：**只在块边界推进渲染快照**（`text.lastIndexOf('\n\n')` 取最后一个完整块的结尾），半截块永不进渲染；`complete` 回调里再补渲染一次尾巴（详见 **3.23**） |
| **系统尺寸与高度获取** | 散落调用 `uni.getSystemInfoSync()` 或样式手写 `100vh` | 优先引入 `@/src/utils/systemInfo/index.ts` 中的响应式变量（`availableHeight`、`statusBarHeight`、`navBarHeight`、`safeAreaBottom`）或使用 `sys` 单例（详见 **分册 7**） |
| **环境变量与服务地址读取** | 手写 `process.env` / `import.meta.env` 或在代码里硬编码域名 IP | 统一从 `@/src/config/env/env.ts` 引入具名方法（`getApiBaseUrl()`、`getOssBaseUrl()`、`isDev()`、`isProd()`、`isVaporMode()`）（详见 **分册 7**） |
| **页面跳转与路由控制** | 直接调用原生 `uni.navigateTo` / `uni.switchTab` / `uni.navigateBack`；或用 `onLoad((options) => {...})` 取参数、手写 `getCurrentPages()` 读当前页 | 跳转一律 `useRouter().push / replace / relaunch / switchTab / back`；路由信息一律 `useRoute()`（`query` 已是解码态 `Map`，值为 `string`，需自行转类型）。所有路由符号从 `@/uni_modules/route-bestX/index.uts` 导入（**严禁 import 模块内部文件**）；`toLoginPage`、`LOGIN_PAGE`、黑白名单分别来自 `@/src/utils/auth/toLoginPage.ts`、`@/src/router/config.ts`（详见 **分册 8**） |
| **TabBar 状态、生命周期与底部避让** | 直接 import `src/tabbar/core` / `adapters`、手改 `TabViews.uvue`、从 `useTabbar()` 解构 `activeThemeColor`、用固定 `50px/80px` 垫高 | 业务统一从 `@/src/tabbar/index.ts` 使用 `useTabbar*` hooks；Tab 配置只改 `src/tabbar/config.ts`；主题色走 `useTabbarTheme()`，尺寸与占位走 `useTabbarMetrics()` / `<TabbarPlaceholder>`（详见 **分册 9**） |
| **HTTP 请求与异步状态管理** | 页面直接 `uni.request`；在页面里拼请求而不建 `src/api`；`useQuery` 里直接读 `error`；写操作后手改列表副本 | 页面 → `src/api/<module>/<file>.ts` → `src/http` 的 `http` / `secondaryHttp`；读用 `useQuery`、写用 `useMutation`，错误字段为 `lastError`，写成功后 `invalidateQueries`（详见 **分册 10**） |
| **LeakCanary 报 Activity 内存泄漏** | 页面或根容器通过 `uni.$on` 注册全局监听但未在 `onUnmounted` 中通过 `uni.$off` 注销 | 回调函数必须抽离为**具名函数**，`onMounted` 注册，`onUnmounted` 必须严格调用 `uni.$off(eventName, handler)` 注销（详见 **3.26**） |
| **跨端平台判断（常规逻辑 vs 原生未声明符号）** | 在 `src/` 业务代码中散落手写 `// #ifdef ...`；或企图用 `if (isH5)` 包裹端专属未声明原生符号（如 `window`、`my`、`wx`） | 遵循**两级分层治理**：① 常规跨端业务逻辑引入 `@/src/config/env/platform.ts` 常量走普通 `if` 分支；② 端专属未声明全局符号或模板静态分流，**必须使用 `// #ifdef ...` 物理隔离**（详见 **3.27**） |
| **浏览器特有 API** | `document.documentElement.style.setProperty(...)`、`localStorage.getItem(...)`、`history.pushState(...)` | 样式用 `:style` 响应式绑定；存储用 `uni.setStorageSync` / `uni.getStorageSync`；跳转走 `useRouter()`；确需 Web 专属逻辑时 `// #ifdef H5` 物理隔离（详见 **3.28**） |
| **非全端 API 裸调用** | `uni.getLocale()`、`uni.vibrateShort()`（App 端不直接支持） | 用条件编译包裹，或改用全端支持的等价 API；App 端取应用语言用 `uni.getAppBaseInfo().appLanguage`（详见 **3.28**） |
| **查询结果可空时包 `computed` 兜底** | `const list = computed(() => data.value ?? [])` | 模板直接判 `data != null`；稳定空结构确需占位时才用 `initialData`。只有真实计算 / 转换才用 `computed`（详见 **4.3.4**） |
| **给 hook 状态再包纯转发 `computed`** | `const isLoading = computed(() => isPending.value == true)` | `isPending` / `isFetching` / `isError` 本身就是 Ref：模板直接写 `isPending`，script 内读值才写 `.value`（详见 **4.3.4 / 10.4.2**） |
| **安全区 / 行高手写** | `style="padding-bottom: env(safe-area-inset-bottom); line-height: 22px"` | 项目工具类 `p-safe` / `pt-safe` / `pb-safe` + `leading-[22px]`（详见 **2.25**） |
| **Easycom 组件手动 import** | `import UniIcons from '@/uni_modules/uni-icons/...'` 再用 `<UniIcons />` | `uni_modules/*/components/` 与根 `components/` 的组件直接写短横线标签 `<uni-icons />`，无需 import；**页面私有组件（`src/pages/*/components/`）不在扫描范围，必须手动 import**（详见 **4.4**） |

---

## A.2 代码生成红线清单 (Redlines Checklist)

在生成任何 `.uvue`、`.ts` 代码并宣告完成前，必须逐条自检以下 TypeScript 与 Vapor 跨端规范：

- [ ] **1. 严禁隐式 `any` 与裸弱类型出 API 层**（函数参数、返回值与响应式状态显式标注 TS 类型，API 响应在 `src/api/` 内映射为 DTO 后返回）
- [ ] **2. 定时器句柄（`setTimeout` / `setInterval`）注意 `@types/node` 类型污染**（使用 `ReturnType<typeof setTimeout>`，或显式 `number` 标注时 `(setTimeout(...) as any) as number`，避免 `TS2322`）
- [ ] **3. 原生 `<button>` 上严禁挂载 flex 对齐类名**（复杂排版一律使用 `<view>` 包裹）
- [ ] **4. `<view>` 上严禁挂载文字颜色与字体类样式**（所有端统一：`color` / `font-size` / `font-weight` / `leading` / `tracking` 等都必须下沉到子级 `<text>`；字体类由 `uvue-no-view-font-style` 拦截）
- [ ] **5. `<text>` 内部严禁混合嵌套多个文本节点**（多色文本排版一律使用兄弟 `<text>` 标签）
- [ ] **6. 严禁使用 `font-mono` / `font-sans` 工具类**（等宽排版必须使用内联 `font-family: monospace;`）
- [ ] **7. 严禁使用 `items-baseline`**（原生编译器不支持，必须改用 `items-end` 或 `items-center`）
- [ ] **8. 原生平台严禁使用 `gap` 及其原子化类名与 `space-x-*` / `space-y-*`**（原生 Flexbox 引擎不支持 gap 和兄弟选择器；水平排列用 `mr-*`/`ml-*`，垂直列表用 `mb-*`/`mt-*`）
- [ ] **9. 计时器高频驱动的流式渲染，严禁把「块结构未完成」的整串内容喂给富文本渲染器**（必须把接收与渲染分离，只按块边界推进渲染快照，见 3.23）
- [ ] **10. 严禁给挂了事件或依赖 `z-index` / `visibility` / `display:fixed` / `background-image` 的元素加 `flatten`**（拍平后事件与这批 CSS 全部静默失效，仅用于纯装饰图元，见 3.24）
- [ ] **11. 严禁在页面各处直接调用 `uni.getSystemInfoSync()` 与使用 CSS `100vh`**（系统信息与视口高度必须优先从 `@/src/utils/systemInfo/index.ts` 引入 `statusBarHeight`、`availableHeight` 等响应式变量，见分册 7）
- [ ] **12. 严禁手写 `process.env` / `import.meta.env` 或硬编码请求域名**（必须统一从 `@/src/config/env/env.ts` 引入 `getApiBaseUrl()`、`isDev()` 等方法，见分册 7）
- [ ] **13. 严禁在业务页面中散落调用原生 `uni.showToast({ title, icon: 'none' })`**（必须统一使用 `@/src/utils/toast/index.ts` 导出的 `toast(msg)` 或 `showToast(...)`，见分册 7）
- [ ] **14. 业务功能开发前优先复用 `@/src/utils/` 下既有封装**（引用路径一律使用 `@/src/utils/<module>/index.ts` 绝对路径，见分册 7）
- [ ] **15. 全局开发统一坚持「精准导入（Deep / Precise Import）」原则**（严禁底层模块从聚合门面 `index.ts` 互相穿透引用，业务代码精准指向具体实现文件如 `@/src/config/env/env.ts`、`@/src/utils/systemInfo/index.ts`、`@/src/i18n/utils/index.ts`；第三方模块如 `route-bestX` 从其公开入口 `@/uni_modules/route-bestX/index.uts` 导入，严禁穿透内部文件，见 1.22）
- [ ] **16. 严禁在 App 原生端直接调用全局 `uni.onKeyboardHeightChange`**（App 端必须使用 `<input>` / `<textarea>` 的 `@keyboardheightchange` 组件事件，见 3.3）
- [ ] **17. 严禁在页面或组件中使用 `uni.$on` 注册全局事件后不执行 `uni.$off` 注销**（监听回调抽为具名函数，在 `onMounted` 注册并在 `onUnmounted` 中调用 `uni.$off` 严格注销，见 3.26）
- [ ] **18. 通用算法能力严禁直接手写**（优先复用 `uni_modules/` 下生态库：`lime-shared`、`lime-use`、`lime-color`、`lime-dayuts`、`bignumber-bestX`、`crypto-bestX`；注意 `lime-shared` 必须深引入到具体函数文件，见分册 6.5）
- [ ] **19. 页面 / 组件里的跳转与取路由必须走组合式 hooks**（跳转一律 `useRouter()`，**严禁直接调用 `uni.navigateTo` / `uni.switchTab` / `uni.navigateBack`**；路由信息一律 `useRoute()`，**严禁 `onLoad((options) => {...})` 取参数**；所有路由符号从 `@/uni_modules/route-bestX/index.uts` 导入，见分册 8）
- [ ] **20. 跨端平台判断遵循两级分层治理**（常规逻辑引入 `@/src/config/env/platform.ts` 常量走标准 `if` 分支；端专属未声明全局符号如 `window`、`my`、`wx` 必须使用 `// #ifdef ...` 物理隔离，见 3.27）
- [ ] **21. 严禁依赖浏览器特有 API**（`window`、`document`、`navigator`、`localStorage`、`sessionStorage`、`history` 在原生端不存在）：样式走 `:style`、存储走 `uni.setStorageSync` / `uni.getStorageSync`、跳转走 `useRouter()`，见 3.28
- [ ] **22. 非全端 API 严禁裸调用**（如 `uni.vibrateShort`、`uni.getLocale` 在 App 端需条件编译包裹或改用等价 API，见 3.28）
- [ ] **23. 安全区与行高严禁手写**（安全区用 `p-safe` / `pt-safe` / `pb-safe`，行高用 `leading-[...]`，见 2.25）
- [ ] **24. Easycom 范围内的组件严禁手动 import**（`uni_modules/*/components/` 与根 `components/` 直接写短横线标签）；页面私有组件（`src/pages/*/components/`）不在扫描范围，必须手动 import，见 4.4
- [ ] **25. hook 状态不做纯转发**：`useQuery` / `useMutation` 解构出的 `isPending` / `isFetching` / `isError` 本身是 Ref，严禁再包一层无语义的 `computed`（见 4.3.4 / 10.4.2）
- [ ] **26. 已有页面不得擅自合并或迁移**：新增页面与已有页面同属一个业务模块时，必须先询问开发者是否放到同一业务模块目录；存量页面默认保持原路径与 URL（见 5.2 / 5.10）
- [ ] **27. 纯文本插槽必须由 `<text>` 承载**：组件接收一段纯文本时必须写 `<text><slot>默认文案</slot></text>`；接收任意节点时保持 `<slot />`（见 4.7.7）
- [ ] **28. 严禁 `.ts` / `.js` 循环依赖**：保持单向 DAG，公共类型 / 常量 / 纯函数下沉到零依赖叶子文件（见 1.22）
- [ ] **29. 新建页面 / UI 重做严禁跳过设计判断直接堆模板**：先按分册 11 明确业务主体、受众、唯一任务、4–6 个颜色 Token、3–5 级排版与一个 signature（见分册 11）
