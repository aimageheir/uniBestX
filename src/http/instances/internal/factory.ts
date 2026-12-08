/**
 * 业务 HTTP 实例工厂 (Business HTTP Instance Factory)
 *
 * 职责：
 * 1. 封装业务 Token 鉴权、无感刷新、统一 Toast 提示与业务错误码解包；
 * 2. 提供 `createApiInstance` 与 `buildApiInstanceOptions`，支持为不同 API 基础地址创建专用的独立 HttpClient 实例与配置。
 */

import { useTokenStore, useUserStore } from '@/src/store/index.ts';
import { toLoginPage } from '@/src/utils/auth/toLoginPage.ts';
import {
  cloneConfig,
  ContentTypeEnum,
  createHttpClient,
  defaultLifecycle,
  extractErrorMessage,
  extractStatusCode
} from '@/uni_modules/request-bestX/index.uts';
import type {
  HttpClient,
  HttpClientOptions,
  HttpRequestConfig,
  RespondedOptions
} from '@/uni_modules/request-bestX/index.uts';
import {
  BusinessError,
  HttpError,
  resolveErrorMessage
} from '../../error/error.ts';
import { ResultEnum, ShowMessage } from './enum.ts';
import { getApiBaseUrl, getH5UseProxy, getUseMock } from '@/src/config/index.ts';
import { resolveServiceBaseUrl } from './config.ts';

/** 具备配置读取能力的客户端抽象（避免在 UTS 中对 any 做动态方法调用） */
type HttpClientOptionsProvider = {
  getOptions: () => HttpClientOptions | null;
};

/**
 * 清理完整登录态：Token 与用户信息必须同时清空，避免 401 后残留旧权限。
 */
function clearAuthSession(): void {
  useTokenStore().clearToken();
  useUserStore().clearUserInfo();
}

// ==========================================
// 业务拦截器生成函数
// ==========================================

/**
 * 业务默认请求前置拦截钩子：处理业务 Token 鉴权注入
 * @param config 会被原地改写的请求配置
 */
export function defaultBusinessBeforeRequest(config: HttpRequestConfig): void {
  // 业务 Token 鉴权与自动注入
  config.header ??= {} as JsonObject;
  const header = config.header as JsonObject;
  const extra = config.extra;
  let ignoreAuth = false;
  if (extra != null) {
    const extraObj = extra as JsonObject;
    const authVal = typeof extraObj.getBoolean == 'function'
      ? extraObj.ignoreAuth
      : (extraObj.ignoreAuth as boolean | null);
    if (authVal == true) {
      ignoreAuth = true;
    }
  }
  if (!ignoreAuth) {
    const existingToken = typeof header.getString == 'function'
      ? header.token
      : (header.token as string | null);
    if (existingToken == null || existingToken == '') {
      const tokenStore = useTokenStore();
      const token = tokenStore.getToken();
      if (token == '') {
        // 本地 Mock 模式（pnpm dev:mock）免登录放行，自动注入 mock-token 便于离线联调
        if (getUseMock()) {
          header.token = 'mock-dev-token';
          return;
        }
        clearAuthSession();
        throw new Error('[请求错误]：未登录');
      }
      header.token = token;
    }
  }
}

/**
 * 业务默认响应成功钩子：状态码判定、业务 code 校验、Toast 提示、业务 401 令牌刷新/重放与数据解包
 */
export function defaultBusinessAfterSuccess(
  data: any,
  config: HttpRequestConfig,
  client: any | null = null,
  customOptions: HttpClientOptions | null = null
): any {
  if (data == null) {
    throw new Error('返回的响应数据为空');
  }
  // ⚠️ 必须判「是不是 JSON 对象」再取字段：
  //    而字符串上没有 getNumber / get 等方法。HTTP 404 的 HTML 错误页、后端返回的
  //    "Function Not Found" 这类纯文本就是这种形态，不判类型直接调用会抛
  //    `resultObj.getNumber is not a function`，把真正的 HTTP 错误掩盖成一条无意义的 TypeError。
  const parsedResult = JSON.parse(JSON.stringify(data));
  const resultObj: JsonObject | null = parsedResult != null && typeof parsedResult === 'object' ? parsedResult as JsonObject : null;
  if (resultObj != null) {
    const code = resultObj.code;
    // 有code 字段, 返回data
    if (code != null) {
      const codeVal = code as number;
      // code不是成功码, 直接抛出异常
      if (codeVal != ResultEnum.Success0 && codeVal != ResultEnum.Success200) {
        const msgByKey = resultObj.message as string | null;
        const msgByMsg = resultObj.msg as string | null;
        const message: string = msgByKey ?? msgByMsg ?? '未知错误';

        const extra = config.extra;
        let toastEnabled = true;
        if (extra != null) {
          const toastVal = (extra as JsonObject).toast;
          if (toastVal == false) {
            toastEnabled = false;
          }
        }
        if (toastEnabled) {
          uni.showToast({ title: message, icon: 'none' });
        }
        // 401 未授权，触发刷新令牌并重试
        if (codeVal >= 400 && codeVal <= 599) {
          if (codeVal == ResultEnum.Unauthorized) {
            let skipRefresh = false;
            if (extra != null) {
              const extraObj = extra as JsonObject;
              const skipVal = typeof extraObj.getBoolean == 'function'
                ? extraObj.skipRefresh
                : (extraObj.skipRefresh as boolean | null);
              if (skipVal == true) {
                skipRefresh = true;
              }
            }
            let activeOptions: HttpClientOptions | null = customOptions;
            if (client != null) {
              activeOptions = (client as HttpClientOptionsProvider).getOptions();
            }

            if (skipRefresh || client == null) {
              const onUnauth = activeOptions?.onUnauthorized;
              clearAuthSession();
              if (onUnauth != null) {
                onUnauth();
              }
              else {
                toLoginPage({ mode: 'reLaunch' } as JsonObject);
              }
              const fullData = resultObj ?? data;
              throw new HttpError(`未授权[${ResultEnum.Unauthorized}]：${message}`, codeVal, fullData);
            }

            // 触发业务刷新令牌并重试
            const doRefresh: Promise<boolean> = activeOptions?.refreshToken != null
              ? activeOptions!.refreshToken!()
              : Promise.resolve(false);

            return doRefresh.then((refreshOk: boolean): Promise<any> => {
              if (!refreshOk) {
                const onUnauth = activeOptions?.onUnauthorized;
                clearAuthSession();
                if (onUnauth != null) {
                  onUnauth();
                }
                else {
                  toLoginPage({ mode: 'reLaunch' } as JsonObject);
                }
                const fullData = resultObj ?? data;
                return Promise.reject(new HttpError(`未授权[${ResultEnum.Unauthorized}]：${message}`, codeVal, fullData)) as Promise<any>;
              }

              // 准备重放配置
              const replayConfig = cloneConfig(config);
              replayConfig.extra ??= {} as JsonObject;
              const replayExtra = replayConfig.extra as JsonObject;
              replayExtra.skipRefresh = true;

              // 清空旧 token，确保重放时 beforeRequest 能重新注入新 token
              if (replayConfig.header != null) {
                const h = replayConfig.header as JsonObject;
                h.token = '';
              }

              const targetClient = client as HttpClient;
              return targetClient.request<any>(replayConfig);
            });
          }
          const errorMessage = ShowMessage(codeVal);
          const fullData = resultObj ?? data;
          throw new HttpError(`${errorMessage}：${message}`, codeVal, fullData);
        }
        const fullData = resultObj ?? data;
        throw new BusinessError(message, codeVal, fullData);
      }
    }
    // 无code 字段, 返回data
    const innerData = resultObj.get('data');

    // 有可能内层的data也是
    if (innerData != null) {
      const wrapped = JSON.parse(JSON.stringify(innerData));
      return wrapped ?? innerData;
    }
  }
  const fallbackWrapped = JSON.parse(JSON.stringify(data));

  return fallbackWrapped ?? data;
}

/**
 * 业务默认响应失败钩子：统一网络错误提示
 */
export function defaultBusinessAfterError(err: any, config: HttpRequestConfig): void {
  console.error('request error ===>', err);
  const rawMsg = extractErrorMessage(err);
  if (rawMsg.toLowerCase().includes('abort')) {
    return;
  }
  if (err instanceof BusinessError) {
    return;
  }
  const extra = config.extra;
  if (extra != null) {
    const toastVal = (extra as JsonObject).toast;
    if (toastVal == false) {
      return;
    }
  }
  uni.showToast({ title: resolveErrorMessage(rawMsg, -1, extractStatusCode(err)).message, icon: 'none' });
}

/**
 * 业务默认响应完成钩子：请求收尾处理
 */
export function defaultBusinessAfterComplete(_config: HttpRequestConfig): void {
  // 默认收尾钩子，供业务埋点、关闭全屏 loading 等扩展
}

// ==========================================
// 实例配置构建与工厂函数
// ==========================================

/**
 * 构建针对特定 API 基础地址的业务 HttpClientOptions 配置项
 *
 * 自动装配业务标准能力（Token 鉴权、401 无感刷新、业务 code 校验拆包、网络错误统一提示），
 * 支持传入不同的 baseURL 以及自定义 H5 代理字段。
 *
 * @param baseURL API 服务根地址（默认 getApiBaseUrl()）
 * @param proxyPrefix H5 开启代理时的代理前缀字段（默认第一个字段 '/api'，第二个参数可指定自定义代理字段）
 * @param customOptions 可选的个性化定制参数（可覆盖 header / timeout / 拦截钩子等）
 * @returns 完整的业务 HttpClientOptions 配置项
 */
export function buildApiInstanceOptions(
  baseURL: string = '',
  proxyPrefix: string = '',
  customOptions: HttpClientOptions | null = null
): HttpClientOptions {
  const targetBaseUrl = baseURL != '' ? baseURL : getApiBaseUrl();
  let effectiveBaseUrl: string = targetBaseUrl;
  // #ifdef H5
  if (getH5UseProxy()) {
    effectiveBaseUrl = resolveServiceBaseUrl(targetBaseUrl, proxyPrefix);
  }
  // #endif

  const respondedOptions: RespondedOptions | null = customOptions != null && customOptions.responded != null
    ? customOptions.responded as RespondedOptions
    : null;

  const options: HttpClientOptions = {
    baseURL: effectiveBaseUrl,
    timeout: customOptions?.timeout ?? 5000,
    header: (customOptions?.header ?? {
      'Content-Type': ContentTypeEnum.AppJson,
      'Accept': 'application/json, text/plain, */*'
    } as JsonObject) as JsonObject,
    requestAdapter: customOptions?.requestAdapter,
    lifecycle: customOptions?.lifecycle ?? defaultLifecycle,
    beforeRequest: (config: HttpRequestConfig): void => {
      if (customOptions?.beforeRequest != null) {
        customOptions.beforeRequest!(config);
      }
      else {
        defaultBusinessBeforeRequest(config);
      }
    },
    responded: {
      onSuccess: (data: any, config: HttpRequestConfig, client?: any): any => {
        if (respondedOptions != null && respondedOptions.onSuccess != null) {
          return respondedOptions.onSuccess!(data, config, client);
        }
        return defaultBusinessAfterSuccess(data, config, client, customOptions);
      },
      onError: (err: any, config: HttpRequestConfig): void => {
        if (respondedOptions != null && respondedOptions.onError != null) {
          respondedOptions.onError!(err, config);
        }
        else {
          defaultBusinessAfterError(err, config);
        }
      },
      onComplete: (config: HttpRequestConfig): void => {
        if (respondedOptions != null && respondedOptions.onComplete != null) {
          respondedOptions.onComplete!(config);
        }
        else {
          defaultBusinessAfterComplete(config);
        }
      }
    } as RespondedOptions,
    refreshToken: (): Promise<boolean> => {
      if (customOptions?.refreshToken != null) {
        return customOptions.refreshToken!();
      }
      // 由具体业务实例注入刷新实现，避免 factory → refresh → api/auth → http 的循环依赖
      return Promise.resolve(false);
    },
    onUnauthorized: () => {
      clearAuthSession();
      if (customOptions?.onUnauthorized != null) {
        customOptions.onUnauthorized!();
      }
      else {
        toLoginPage({ mode: 'reLaunch' } as JsonObject);
      }
    }
  };

  return options;
}

/**
 * 创建针对特定 API 基础地址的业务 HttpClient 实例
 *
 * @param baseURL API 服务根地址（默认 getApiBaseUrl()）
 * @param proxyPrefix H5 开启代理时的代理前缀字段（默认第一个字段 '/api'，第二个参数可指定自定义代理字段）
 * @param customOptions 可选的个性化定制参数（可覆盖 header / timeout / 拦截钩子等）
 * @returns 独立的 HttpClient 实例
 */
export function createApiInstance(
  baseURL: string = '',
  proxyPrefix: string = '',
  customOptions: HttpClientOptions | null = null
): HttpClient {
  return createHttpClient(buildApiInstanceOptions(baseURL, proxyPrefix, customOptions));
}
