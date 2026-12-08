# Store 状态管理

全项目统一使用官方 Pinia 与 `pinia-plugin-persistedstate`。

## 目录

```text
src/store/
├── index.ts    # 业务唯一入口，统一转发 Pinia 实例、类型与 stores
├── pinia.ts    # Pinia 实例与持久化配置
├── types.ts    # 对外类型真源
├── font.ts
├── i18n.ts
├── modal.ts
├── theme.ts
├── token.ts
└── user.ts
```

业务代码只从 `@/src/store/index.ts` 导入。

```ts
import { useThemeStore, useTokenStore } from '@/src/store/index.ts';
```

新增 Store 时，在 `src/store/` 新建 `<name>.ts`，并在 `index.ts` 增加一条 `export *`。对外共享类型统一放入 `types.ts`。
