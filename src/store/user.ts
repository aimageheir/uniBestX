import { reactive } from 'vue';
import { defineStore } from 'pinia';
import type { IUserInfo, IUserState } from './types.ts';

const DEFAULT_AVATAR = '/static/logo.png';

const defaultUserInfo: IUserInfo = {
  userId: -1,
  username: '',
  nickname: '',
  avatar: DEFAULT_AVATAR,
  permissions: []
};

export const useUserStore = defineStore('user', () => {
  // 1. 响应式状态
  const state = reactive<IUserState>({
    userInfo: {
      userId: defaultUserInfo.userId,
      username: defaultUserInfo.username,
      nickname: defaultUserInfo.nickname,
      avatar: defaultUserInfo.avatar,
      permissions: []
    }
  });

  // ==========================================
  // Actions
  // ==========================================

  function setUserInfo(info: IUserInfo): void {
    const permissions: Array<string> = [];
    for (let i = 0; i < info.permissions.length; i++) {
      permissions.push(info.permissions[i]);
    }
    state.userInfo = {
      userId: info.userId,
      username: info.username,
      nickname: info.nickname,
      avatar: info.avatar != '' ? info.avatar : DEFAULT_AVATAR,
      permissions
    };
  }

  function setAvatar(avatar: string): void {
    state.userInfo.avatar = avatar;
  }

  function clearUserInfo(): void {
    state.userInfo = {
      userId: defaultUserInfo.userId,
      username: defaultUserInfo.username,
      nickname: defaultUserInfo.nickname,
      avatar: defaultUserInfo.avatar,
      permissions: []
    };
  }

  return {
    state,
    setUserInfo,
    setAvatar,
    clearUserInfo
  };
}, {
  persist: true
});
