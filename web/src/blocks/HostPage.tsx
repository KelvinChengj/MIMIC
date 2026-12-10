import { createContext, useContext } from 'react';
import type { UserPage } from '../types';

/**
 * 積木所在的頁面：「燈號統計」的「這一頁」要知道自己放在哪一頁。
 * 畫布頁（檢視、編輯、編輯對話框的預覽）都由 UserPageView 提供；沒有頁面的情境為 undefined。
 */
export const HostPageContext = createContext<UserPage | undefined>(undefined);
export const useHostPage = () => useContext(HostPageContext);
