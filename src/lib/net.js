import { useEffect, useState } from 'react';

/* 인터넷 연결 상태. 끊기면 앱 전체를 멈추지 않고 띠 하나로만 알린다 (UI-UX 지시서: Offline State) */
export function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

/* 서버 오류 문구를 사용자 말로: 원인 → 할 수 있는 일 */
export function friendlyError(e, what = '내용') {
  const msg = String(e?.message ?? e ?? '');
  if ((typeof navigator !== 'undefined' && navigator.onLine === false) || /fetch|network|load failed|timeout/i.test(msg)) {
    return `인터넷 연결이 불안정해서 ${what}을 못 불러왔어요. 연결을 확인하고 다시 불러와 주세요.`;
  }
  return `${what}을 불러오지 못했어요. 잠시 뒤 다시 불러와 주세요.`;
}
