import { createPinia, setActivePinia } from 'pinia';
import { createPersistedState } from 'pinia-plugin-persistedstate';

const pinia = createPinia();

pinia.use(
  createPersistedState({
    key: (id: string): string => `pinia:${id}`,
    storage: {
      getItem: (key: string): string | null => {
        const value = uni.getStorageSync(key);
        return value != null && value != '' ? `${value}` : null;
      },
      setItem: (key: string, value: string): void => {
        uni.setStorageSync(key, value);
      }
    }
  })
);

setActivePinia(pinia);

export default pinia;
