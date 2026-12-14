# 1 TypeScript 类型与编码规范手册 (TypeScript & Vapor Conventions)

> 本分册定义 unibestX（uni-app X Vapor + TypeScript）项目的类型规范、模块导入/导出约束与常见坑点。
> 项目业务代码与页面脚本统一使用 `.ts` 与 `<script setup lang="ts">`，不再受限于旧版 UTS 名义强类型编译限制。

---

## 1.1 对象类型声明（`type` / `interface`）

在 TypeScript 下，`type` 与 `interface` 均可用，建议遵循以下约定保持风格一致：

- **DTO / 数据模型 / 联合类型 / 映射类型**：优先使用 `type`（与项目既有 `src/api/**/types.ts`、`src/store/types.ts` 保持一致）。
- **类型仅放文件顶层作用域**：不要在函数体内部声明导出的类型。
- **跨模块公共类型下沉为叶子文件**：被 2 个及以上文件共用的类型统一放入零依赖的 `types.ts`（见 **1.22**）。

```ts
// ✅ 推荐：顶层 type 声明
export type UserInfo = {
  id: string;
  nickname: string;
  age?: number;
};

// ✅ 也允许使用 interface（如扩展组件/插件契约）
export interface PaginatedQuery {
  pageNo: number;
  pageSize: number;
}
```

---

## 1.2 空值处理（`null` / `undefined` / 可选属性）

- 标准 TypeScript 中 `null`、`undefined` 与可选属性 `?` 均可正常使用。
- 读取外部/后端数据时，统一用空值合并运算符 `??` 与可选链 `?.` 兜底，避免在模板或深层属性访问时出现 `Cannot read properties of undefined`：

```ts
const title = route.meta?.title ?? '';
const count = raw?.total ?? 0;
```

- 与第三方 `.uts` 插件（如 `uni_modules/` 下的 UTS 插件）交互时，若插件签名要求 `T | null`，请显式传入 `null` 而非 `undefined`（例如 `ref<ComponentPublicInstance | null>(null)`）。

---

## 1.3 显式类型标注与禁止隐式 `any`

- **函数入参与返回值**：导出的工具函数、API 函数、Composable Hook 必须显式标注参数类型与返回值类型。
- **响应式状态**：`ref` / `reactive` 在无法从初始值准确推断（如空数组 `[]`、可空对象 `null`）时必须显式提供泛型参数：

```ts
const list = ref<OrderItem[]>([]);
const detail = ref<OrderDetail | null>(null);
const isLoading = ref<boolean>(false);
```

- **禁止裸弱类型透出 API 层**：后端返回的 `Record<string, any>` / `JsonObject` 必须在 `src/api/<module>/` 内映射为强类型 DTO 后再返回给页面。

---

## 1.22 严禁循环依赖：统一遵循「精准导入（Deep / Precise Import）」（DAG 原则）

无论 `.ts` 还是 `.js` 模块，依赖图必须保持**单向有向无环图（DAG）**，严禁直接或间接循环引用（`A → B → A`）。包括 `import`、`import type`、`export *` 转发及条件编译分支形成的依赖边一律计入。

### 规范做法

1. **公共类型 / 常量 / 纯函数下沉到零依赖叶子文件**：例如 `types.ts`、`constants.ts` 只包含纯类型或纯常量，不反向引用业务模块或门面 `index.ts`。
2. **业务模块内坚持精准导入**：直接指向具体实现文件（如 `@/src/config/env/env.ts`、`@/src/utils/systemInfo/index.ts`、`@/src/i18n/utils/index.ts`），不要让底层模块去 `import` 聚合门面 `index.ts`。
3. **第三方 `uni_modules/` 插件从其公开入口导入**：如 `@/uni_modules/route-bestX/index.uts`、`@/uni_modules/request-bestX/index.uts`，严禁穿透其内部 `core/` / `hooks/` 文件。

```ts
// ✅ 正确：精准导入具体实现文件（保留 .ts 后缀）
import { getApiBaseUrl } from '@/src/config/env/env.ts';
import { availableHeight } from '@/src/utils/systemInfo/index.ts';
import { useRouter } from '@/uni_modules/route-bestX/index.uts';

// ❌ 错误：底层模块反向引用上层门面造成环依赖
import { useUserStore } from '@/src/store/index.ts';
```

---

## 1.23 组件实例方法动态调用（`ComponentPublicInstance` + `$callMethod`）

调用第三方或自定义组件暴露的方法（如 `lime-signature`、`z-paging-x`）时，保持 `ComponentPublicInstance` 类型标注，避免无意义的 `as any` 抹掉类型：

```ts
import { ref } from 'vue';
import type { ComponentPublicInstance } from 'vue';

const sigRef = ref<ComponentPublicInstance | null>(null);

function handleClear(): void {
  sigRef.value?.$callMethod('clear');
}
```

对于具备完整 TS 导出类型的组件（如 `ZPagingXInstance`），直接使用对应实例类型：

```ts
import type { ZPagingXInstance } from '@/uni_modules/z-paging-x/components/z-paging-x/types/index.uts';

const pagingRef = ref<ZPagingXInstance | null>(null);
pagingRef.value?.reload();
```

---

## 1.24 `<web-view>` 组件 `@message` 事件入参类型

监听 `<web-view>` 的 `@message` 事件时，显式使用官方事件类型 `UniWebViewMessageEvent`：

```ts
function onWebViewMessage(e: UniWebViewMessageEvent): void {
  const payload = e.detail?.data ?? [];
  // 处理回传消息
}
```

---

## 1.26 定时器句柄 `TS2322`（`@types/node` 冲突处理）

由于工程依赖与 Vite 配置中存在 `@types/node`，VSCode / Volar 在检查全局 `setTimeout` / `setInterval` 时可能将其返回值推断为 `NodeJS.Timeout`，若变量显式标注为 `: number`，直接赋值会报：

`TS2322: 不能将类型“Timeout”分配给类型“number”`

### 推荐写法（任选其一）

```ts
// 方式 1（推荐）：使用 ReturnType<typeof setTimeout>
let timerId: ReturnType<typeof setTimeout> | null = null;
timerId = setTimeout(() => {
  // ...
}, 300);

// 方式 2：必须标注为 number 时，就地双层强转
let pollingTimer: number = 0;
pollingTimer = (setInterval(() => {
  // ...
}, 1000) as any) as number;
```

清理时注意判空：

```ts
if (timerId != null) {
  clearTimeout(timerId);
  timerId = null;
}
```

---

## 1.27 弱类型边界对象处理（`Record<string, any>` / `JsonObject`）

在 `src/api/` 解析后端响应或与第三方 `.uts` 插件互操作时：

- **禁止将 `UTSJSONObject` 或 `Record<string, any>` 直接透传给页面模板**。
- 在 `.ts` 业务层中统一使用 `JsonObject`（即 `Record<string, any>`）或强类型 DTO；向 `lime-i18n` 等 `.uts` 插件传入配置对象时，按插件公开入口的类型声明传参即可。

```ts
// src/api/user/user.ts
export type UserProfile = {
  id: string;
  name: string;
  vip: boolean;
};

function mapUserProfile(raw: Record<string, any>): UserProfile {
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? ''),
    vip: Boolean(raw.vip ?? false)
  };
}
```

---

## 1.28 语句分隔与代码风格

- 遵循项目 ESLint 配置：使用分号 `;`、单引号 `'`、2 空格缩进、不留未使用变量或导入（仅未使用的回调入参允许 `_` 前缀，如 `_err`）。
- 交付前对改动文件执行 `pnpm exec eslint <file>` 与 `pnpm typecheck`，确保 **0 error、0 新增 warning**。

---

## 1.32 完整示例：一个标准的 `.ts` 工具模块

```ts
// src/utils/format/price.ts
export type PriceFormatOptions = {
  symbol?: string;
  decimals?: number;
};

/**
 * 将分（整数）格式化为展示金额
 * @param cents 金额（单位：分）
 * @param options 格式化配置
 */
export function formatCentsToYuan(cents: number, options?: PriceFormatOptions): string {
  const symbol = options?.symbol ?? '¥';
  const decimals = options?.decimals ?? 2;
  if (!Number.isFinite(cents)) {
    return `${symbol}0.00`;
  }
  const yuan = cents / 100;
  return `${symbol}${yuan.toFixed(decimals)}`;
}
```

---

## 1.37 自检红线清单（语言层）

- [ ] **1. 业务脚本统一使用 `.ts` 与 `<script setup lang="ts">`**（不混写旧版 UTS 专有语法）。
- [ ] **2. 无隐式 `any`，导出函数、Composable、响应式空容器均显式标注类型**。
- [ ] **3. 外部 / 后端弱类型在 `src/api/` 内映射为强类型 DTO，不直接透传给页面**。
- [ ] **4. 定时器句柄使用 `ReturnType<typeof setTimeout>` 或 `(setTimeout(...) as any) as number`**，不留 `TS2322`。
- [ ] **5. 保持单向 DAG 依赖**：精准导入具体实现文件（`.ts` 后缀），第三方 `uni_modules/` 从公开入口导入，无循环依赖。
- [ ] **6. ESLint 与 `pnpm typecheck` 均通过，新增 warning 为 0**。
