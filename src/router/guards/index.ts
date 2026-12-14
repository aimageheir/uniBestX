/**
 * 业务守卫规则编排中心 (src/router/guards)
 *
 * 聚合所有业务守卫规则（停服维护、登录鉴权等），通过流水线责任链统一挂载至 router.beforeEach。
 */
import type {
  GuardResult,
  NextFunction,
  RouteGuardContext,
  Router,
  RouteTarget
} from '@/uni_modules/route-bestX/index.uts';
import { buildGuardContext } from '@/uni_modules/route-bestX/index.uts';
import { maskSensitive } from '@/src/utils/report/error.ts';
import { hideToast } from '@/src/components/AppToast/toastService.ts';
import { guardMaintenance } from './guardMaintenance.ts';
import { guardLogin } from './guardLogin.ts';

/**
 * 对路由 URL 或合成值进行敏感信息脱敏（包括 query 中的 token/password/secret 等和手机号）
 */
function sanitizeUrl(rawUrl: string): string {
  if (rawUrl == '') {
    return '';
  }
  return maskSensitive(rawUrl);
}

/**
 * 对 query Map 严格按照白名单脱敏处理（抹除敏感 key 的具体值）
 */
function sanitizeQuery(query: Map<string, string>): Map<string, string> {
  const sanitized = new Map<string, string>();
  query.forEach((val, key) => {
    const k = key.toLowerCase();
    if (
      k.includes('token')
      || k.includes('password')
      || k.includes('pwd')
      || k.includes('secret')
      || k.includes('auth')
      || k.includes('ticket')
      || k.includes('credential')
    ) {
      sanitized.set(key, '****');
    }
    else {
      sanitized.set(key, maskSensitive(val));
    }
  });
  return sanitized;
}

/**
 * ## 业务前置守卫规则队列（责任链流水线模式）
 *
 * 核心执行机制：
 * 1. 数组内的规则按**自上而下**的顺序依次执行；
 * 2. 遇到任一未放行规则（`decision.pass == false`）立即改跳并短路中断，后续规则不再跑；
 * 3. 全部规则通过后，自动调用 `next()` 放行本次路由。
 *
 * ---
 *
 * 执行优先级排序：
 * 1. guardMaintenance: 系统维护公告拦截（最高优先级，停服维护时所有业务页面全部拦下跳转维护页）
 * 2. guardLogin: 登录认证与黑白名单策略拦截（基础身份校验）
 */
type RouteGuardHandler = (ctx: RouteGuardContext) => GuardResult;

const ROUTE_GUARDS: RouteGuardHandler[] = [
  // 1. 系统维护公告拦截（最高优先级）
  guardMaintenance,
  // 2. 登录认证拦截
  guardLogin
];

/**
 * 守卫责任链流水线执行函数
 */
function runGuardsPipeline(to: RouteTarget, from: RouteTarget, next: NextFunction, api?: string): void {
  // 统一装配中立的上下文事实
  const ctx = buildGuardContext(to, from, api ?? 'navigateTo');

  for (let i = 0; i < ROUTE_GUARDS.length; i++) {
    const result = ROUTE_GUARDS[i](ctx);
    if (!result.pass) {
      next(result.redirect);
      return;
    }
  }

  // 全部规则放行
  next();
}

/**
 * 安装业务全局路由守卫与生命周期钩子（挂载至路由实例，幂等防重由 route-bestX 插件底层保障）
 */
export function setupRouteGuards(router: Router): void {
  // 1. 注册全局前置守卫（责任链流水线）
  router.beforeEach((to: RouteTarget, from: RouteTarget, next: NextFunction, api?: string): any | null => {
    // to路径
    const sanitizedTo = sanitizeUrl(to.fullPath != '' ? to.fullPath : to.path);
    // from路径
    const sanitizedFrom = sanitizeUrl(from.fullPath != '' ? from.fullPath : from.path);
    // query参数
    const _sanitizedQuery = sanitizeQuery(to.query);

    if (sanitizedTo !== sanitizedFrom) {
      // 页面跳转时立即隐藏当前全局 Toast（无跨页面动画残留）
      hideToast(true);
    }
    runGuardsPipeline(to, from, next, api);
    return null;
  });

  // 2. 注册全局后置钩子（页面跳转完成、数据统计与埋点上报）
  router.afterEach((to: RouteTarget, from: RouteTarget, failure?: any | null) => {
    if (failure != null) {
      console.warn('[Router afterEach] 导航中断/异常:', failure);
      return;
    }
    const _sanitizedTo = sanitizeUrl(to.fullPath != '' ? to.fullPath : to.path);
    const _sanitizedFrom = sanitizeUrl(from.fullPath != '' ? from.fullPath : from.path);
  });

  // 3. 注册全局路由错误捕获回调
  router.onError((error: any, to?: RouteTarget | null, from?: RouteTarget | null) => {
    console.error('[Router onError] 路由异常:', error, 'to:', to?.path, 'from:', from?.path);
  });
}
