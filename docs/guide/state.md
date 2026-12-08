# 状态篇

项目统一使用官方 Pinia 与 `pinia-plugin-persistedstate`，入口固定为 `src/store/index.ts`。

## 使用 Store

```ts
import { useTokenStore, useUserStore } from '@/src/store/index.ts';
import type { ISingleTokenRes, IUserInfo } from '@/src/store/index.ts';

const tokenStore = useTokenStore();
const userStore = useUserStore();

tokenStore.setSingleToken({ token: 'xxx', expiresIn: 7200 } as ISingleTokenRes);
userStore.setUserInfo({
  userId: 1,
  username: 'unix',
  nickname: 'UNIX',
  avatar: '',
  permissions: ['report:read']
} as IUserInfo);
```

## 新增 Store

- 在 `src/store/<name>.ts` 新建实现。
- 在 `src/store/types.ts` 定义对外共享类型。
- 在 `src/store/index.ts` 增加 `export *`。

业务代码只从 `src/store/index.ts` 导入，状态持久化只用于需要跨启动保存的数据。

> 完整目录与示例见 [src/store/README.md](https://github.com/aimageheir/uniBestX/blob/main/src/store/README.md)。
