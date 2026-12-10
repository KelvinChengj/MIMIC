/** 積木庫裡每種積木的小圖示（單色線條 + 狀態色塊） */
const svg = (children: React.ReactNode) => (
  <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">{children}</svg>
);

export const LampIcon = () =>
  svg(<><rect x="3" y="3" width="26" height="26" rx="6" fill="#fff" stroke="#cfccc6" /><circle cx="16" cy="14" r="6" fill="#4b7f4a" /><path d="m13.2 14 2 2 3.6-3.8" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /><path d="M10 24h12" stroke="#9aa0a8" strokeWidth="1.6" strokeLinecap="round" /></>);

/** 值班情境燈號：一顆燈代表一整頁燈號 */
export const DutyIcon = () =>
  svg(<><rect x="3" y="3" width="12" height="12" rx="3" fill="#f8e6e3" stroke="#b3342a" /><rect x="17" y="3" width="12" height="12" rx="3" fill="#fff" stroke="#4b7f4a" /><rect x="3" y="17" width="12" height="12" rx="3" fill="#fff" stroke="#4b7f4a" /><rect x="17" y="17" width="12" height="12" rx="3" fill="#fbf3d6" stroke="#d9a21f" /></>);

export const TextIcon = () =>
  svg(<><rect x="3" y="3" width="26" height="26" rx="6" fill="#fff" stroke="#cfccc6" strokeDasharray="3 3" /><path d="M10 11h12M16 11v11" stroke="#2b4764" strokeWidth="2.2" strokeLinecap="round" /></>);

/** 數值：數字＋單位 */
export const ValueIcon = () =>
  svg(<><rect x="3" y="3" width="26" height="26" rx="6" fill="#fff" stroke="#cfccc6" /><text x="7" y="20" fontSize="11" fontWeight="700" fill="#2b4764" fontFamily="sans-serif">123</text><path d="M8 24h16" stroke="#9aa0a8" strokeWidth="1.6" strokeLinecap="round" /></>);

/** 量表：半圓刻度與指針 */
export const GaugeIcon = () =>
  svg(<><rect x="3" y="3" width="26" height="26" rx="6" fill="#fff" stroke="#cfccc6" /><path d="M8 21a8 8 0 0 1 16 0" fill="none" stroke="#4b7f4a" strokeWidth="2.4" /><path d="M21.7 15.3a8 8 0 0 1 2.3 5.7" fill="none" stroke="#b3342a" strokeWidth="2.4" /><path d="M16 21l4-6" stroke="#2b4764" strokeWidth="1.8" strokeLinecap="round" /><circle cx="16" cy="21" r="1.6" fill="#2b4764" /></>);

/** 燈號統計：各色數量 */
export const StatsIcon = () =>
  svg(<><rect x="3" y="3" width="26" height="26" rx="6" fill="#fff" stroke="#cfccc6" /><circle cx="10" cy="12" r="3" fill="#b3342a" /><circle cx="22" cy="12" r="3" fill="#d9a21f" /><circle cx="10" cy="22" r="3" fill="#4b7f4a" /><circle cx="22" cy="22" r="3" fill="#9aa0a8" /></>);

/** 區域框：虛線框與標籤 */
export const FrameIcon = () =>
  svg(<><rect x="4" y="7" width="24" height="20" rx="3" fill="#eef3f9" stroke="#5b7da3" strokeDasharray="3 2" /><rect x="6" y="4" width="11" height="6" rx="2" fill="#5b7da3" /></>);

/** 連結按鈕：按鈕與箭頭 */
export const LinkIcon = () =>
  svg(<><rect x="3" y="9" width="26" height="14" rx="7" fill="#2b4764" /><path d="M11 16h9m-3-3 3 3-3 3" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></>);
