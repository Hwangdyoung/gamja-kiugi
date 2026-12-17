/* 기록에 붙이는 사진. 한 장씩 따로 저장해서, 저장 공간이 차도 나머지 기록(앱 상태)은 안전하다.
   올리기 전에 긴 변 1000px JPEG로 줄인다 (한 장에 보통 100~200KB). */
const PREFIX = 'gamja:photo:';
export const MAX_PHOTOS = 6;

export function compress(file, max = 1000, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('이미지를 읽지 못했어요'));
    };
    img.src = url;
  });
}

/* 저장하고 id를 돌려준다. 공간이 모자라면 null */
export function putPhoto(dataUrl) {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  try {
    localStorage.setItem(PREFIX + id, dataUrl);
    return id;
  } catch {
    return null;
  }
}

export function getPhoto(id) {
  try {
    return localStorage.getItem(PREFIX + id);
  } catch {
    return null;
  }
}

export function delPhotos(ids = []) {
  ids.forEach((id) => {
    try {
      localStorage.removeItem(PREFIX + id);
    } catch {
      /* 무시 */
    }
  });
}

export function clearPhotos() {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    /* 무시 */
  }
}
