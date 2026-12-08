/** 状态管理对外类型唯一真源。只放 type，不放运行时代码。 */

// ==========================================
// theme store
// ==========================================

export type IThemeState = {
  theme: string;
  themeMode: string; // 'auto'（跟随系统）| 'light' | 'dark'
  isDark: boolean; // 实际生效的亮/暗（auto 模式下跟随系统/宿主主题）
  darkTheme: string; // 当前主题色对应的深色模式主色（由 Ant Design 算法生成）
  activeTheme: string; // 当前深浅模式下实际生效的主题主色（isDark ? darkTheme : theme）
};

// ==========================================
// i18n store
// ==========================================

export type II18nState = {
  locale: string;
};

// ==========================================
// font store
// ==========================================

/** 全局字号缩放状态 */
export type IFontState = {
  /** 字号缩放比例，1 表示原始大小 */
  fontScale: number;
};

// ==========================================
// token store
// ==========================================

/**
 * 登录表单参数
 */
export type ILoginForm = {
  username: string;
  password: string;
};

/**
 * 单 Token 模式返回值
 */
export type ISingleTokenRes = {
  token: string;
  expiresIn: number;
};

/**
 * 双 Token 模式返回值
 */
export type IDoubleTokenRes = {
  accessToken: string;
  accessExpiresIn: number;
  refreshToken: string;
  refreshExpiresIn: number;
};

/**
 * Token 信息联合类型（为保持 UTS 严格类型，使用单一 state 结构）
 */
export type ITokenState = {
  /** 单 token 模式 */
  token: string;
  expiresIn: number;
  /** 双 token 模式 */
  accessToken: string;
  accessExpiresIn: number;
  refreshToken: string;
  refreshExpiresIn: number;
  /** AccessToken 过期时间戳 (ms) */
  tokenExpireTime: number;
  /** RefreshToken 过期时间戳 (ms)；0 表示无 */
  refreshTokenExpireTime: number;
};

// ==========================================
// user store
// ==========================================

export type IUserInfo = {
  userId: number;
  username: string;
  nickname: string;
  avatar: string;
  /** 权限码，如 report:read；`*` 表示全部权限 */
  permissions: Array<string>;
};

export type IUserState = {
  userInfo: IUserInfo;
};

// ==========================================
// modal store（TabbarMaskModal 实例桥）
// ==========================================

/** 打开弹窗时传入的数据。保持扁平的基础类型，便于透传与序列化。 */
export type IModalPayload = {
  /** 弹窗标题 */
  title: string;
  /** 弹窗正文文案 */
  message: string;
  /** 数据来源标识（用来演示「同一实例被不同入口驱动」） */
  source: string;
};
