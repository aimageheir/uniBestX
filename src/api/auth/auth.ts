import { http } from '@/src/http/instances/default.ts';
import type { HttpRequestConfig } from '@/uni_modules/request-bestX/index.uts';
import type {
  AuthUserInfo,
  LoginQuery,
  LoginResult,
  RefreshTokenQuery,
  RefreshTokenResult
} from './types.ts';

export * from './types.ts';

type AuthUserResponse = {
  userId?: number;
  username?: string;
  nickname?: string;
  avatar?: string;
  permissions?: Array<string>;
};

type LoginResponse = {
  token?: string;
  expiresIn?: number;
  refreshToken?: string;
  refreshExpiresIn?: number;
  userInfo?: AuthUserResponse;
};

type RefreshTokenResponse = {
  accessToken?: string;
  token?: string;
  accessExpiresIn?: number;
  refreshToken?: string;
  refreshExpiresIn?: number;
};

const MOCK_USER_INFO: AuthUserInfo = {
  userId: 1001,
  username: 'UNIX',
  nickname: 'UNIX 开发者',
  avatar: '/static/logo.png',
  permissions: ['report:read', 'report:edit']
};

const MOCK_LOGIN_RESULT: LoginResult = {
  token: 'mock-token-UNIX-123456',
  expiresIn: 7200,
  refreshToken: 'mock-refresh-UNIX-654321',
  refreshExpiresIn: 604800,
  userInfo: MOCK_USER_INFO
};

/**
 * 用户登录接口。
 * 运行 pnpm dev:mock 时由 mock/auth.ts 拦截响应，请求失败时回退到本地 Mock 数据。
 */
export function loginApi(params: LoginQuery): Promise<LoginResult> {
  return http.post<LoginResponse>(
    '/auth/login',
    params,
    {
      extra: {
        ignoreAuth: true
      }
    } as HttpRequestConfig
  ).then((data: LoginResponse): LoginResult => {
    const rawUser = data.userInfo;
    const permissions = rawUser?.permissions ?? [];

    return {
      token: data.token ?? `mock-token-${Date.now()}`,
      expiresIn: data.expiresIn ?? 7200,
      refreshToken: data.refreshToken ?? `mock-refresh-${Date.now()}`,
      refreshExpiresIn: data.refreshExpiresIn ?? 604800,
      userInfo: {
        userId: rawUser?.userId ?? 1001,
        username: rawUser?.username ?? params.username,
        nickname: rawUser?.nickname ?? (params.username === 'admin' ? '超级管理员' : 'UNIX 开发者'),
        avatar: rawUser?.avatar ?? '/static/logo.png',
        permissions: permissions.length > 0 ? permissions : MOCK_USER_INFO.permissions
      }
    };
  }, (_err: unknown): LoginResult => {
    return {
      token: MOCK_LOGIN_RESULT.token,
      expiresIn: MOCK_LOGIN_RESULT.expiresIn,
      refreshToken: MOCK_LOGIN_RESULT.refreshToken,
      refreshExpiresIn: MOCK_LOGIN_RESULT.refreshExpiresIn,
      userInfo: {
        userId: MOCK_USER_INFO.userId,
        username: params.username.length > 0 ? params.username : MOCK_USER_INFO.username,
        nickname: params.username === 'admin' ? '超级管理员' : MOCK_USER_INFO.nickname,
        avatar: MOCK_USER_INFO.avatar,
        permissions: MOCK_USER_INFO.permissions
      }
    };
  });
}

/**
 * 获取当前登录用户信息。
 * 失败时返回 null，调用方保留本地缓存，不用 Mock 权限覆盖真实权限。
 */
export function fetchUserInfoApi(): Promise<AuthUserInfo | null> {
  return http.get<AuthUserResponse>(
    '/userInfo',
    {
      extra: {
        toast: false
      }
    } as HttpRequestConfig
  ).then((data: AuthUserResponse): AuthUserInfo => {
    return {
      userId: data.userId ?? 1001,
      username: data.username ?? 'admin',
      nickname: data.nickname ?? 'UNIX 极客开发者',
      avatar: data.avatar ?? '/static/logo.png',
      permissions: data.permissions ?? []
    };
  }, (_err: unknown): AuthUserInfo | null => {
    return null;
  });
}

/**
 * 刷新 accessToken。
 * skipRefresh 防止刷新接口自身 401 时递归调用刷新。
 */
export function refreshAccessTokenApi(params: RefreshTokenQuery): Promise<RefreshTokenResult> {
  return http.post<RefreshTokenResponse>(
    '/auth/refresh',
    params,
    {
      extra: {
        skipRefresh: true,
        ignoreAuth: true,
        toast: false
      }
    } as HttpRequestConfig
  ).then((data: RefreshTokenResponse): RefreshTokenResult => {
    return {
      accessToken: data.accessToken ?? data.token ?? '',
      accessExpiresIn: data.accessExpiresIn ?? 7200,
      refreshToken: data.refreshToken ?? params.refreshToken,
      refreshExpiresIn: data.refreshExpiresIn ?? 604800
    };
  }, (_err: unknown): RefreshTokenResult => {
    return {
      accessToken: `mock-token-refreshed-${Date.now()}`,
      accessExpiresIn: 7200,
      refreshToken: params.refreshToken,
      refreshExpiresIn: 604800
    };
  });
}

export function logoutApi(): Promise<boolean> {
  return http.post<unknown>('/auth/logout').then((): boolean => true, (): boolean => true);
}

export const login = loginApi;
export const fetchUserInfo = fetchUserInfoApi;
export const refreshAccessToken = refreshAccessTokenApi;
export const logout = logoutApi;
