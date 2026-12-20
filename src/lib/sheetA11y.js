/* 아래에서 올라오는 창(.f-sheet)과 안내 카드의 키보드 접근성 (접근성 지시서: 모달은 Esc로 닫고, 닫으면 열었던 버튼으로 포커스를 돌려준다)
   - 창이 열리면 포커스를 창 안 첫 버튼으로 옮긴다
   - Esc를 누르면 가장 위에 열린 창의 닫기(어두운 바깥 영역 버튼)를 누른다
   - 창이 닫히면 창을 열었던 버튼으로 포커스를 되돌린다 */
export function installSheetA11y(root = document) {
  let opener = null;
  const topSheet = () => {
    const all = root.querySelectorAll('.f-sheet-wrap');
    return all[all.length - 1] ?? null;
  };
  const onKey = (e) => {
    if (e.key !== 'Escape') return;
    const wrap = topSheet();
    if (wrap) {
      e.preventDefault();
      wrap.querySelector('.f-dim')?.click();
    }
  };
  const obs = new MutationObserver((list) => {
    for (const m of list) {
      for (const n of m.addedNodes) {
        if (n.nodeType === 1 && n.classList?.contains('f-sheet-wrap')) {
          opener = document.activeElement;
          const first = n.querySelector('.f-sheet button, .f-sheet [href], .f-sheet input, .f-sheet textarea');
          requestAnimationFrame(() => first?.focus({ preventScroll: true }));
        }
      }
      for (const n of m.removedNodes) {
        if (n.nodeType === 1 && n.classList?.contains('f-sheet-wrap') && !topSheet()) {
          if (opener && opener.isConnected) opener.focus({ preventScroll: true });
          opener = null;
        }
      }
    }
  });
  document.addEventListener('keydown', onKey);
  obs.observe(root === document ? document.body : root, { childList: true, subtree: true });
  return () => {
    document.removeEventListener('keydown', onKey);
    obs.disconnect();
  };
}
