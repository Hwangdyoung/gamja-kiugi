/* 발표용 바로가기 (11/29): 데모에서 오래 걸리는 장면을 한 번에 띄운다.
   - 졸업 상태로: 로드맵 할 일을 모두 기록한 상태 → 감자가 학사모를 쓰고, 내 기록이 이력서 재료로 꽉 찬다
   - 마감 조르기: 스크랩한 기회 하나를 '마감 3일 남음'으로 보고 홈 감자가 조른다
   - 되돌리기: 바로가기 누르기 전의 기록·스크랩으로 돌아간다 */
export default function DemoShortcuts({ onGrad, onNag, onUndo, canUndo, className = '' }) {
  return (
    <div className={`demo-shortcuts ${className}`}>
      <p className="demo-label">발표 바로가기</p>
      <div className="demo-shortcut-row">
        <button type="button" className="btn outline sm" onClick={onGrad}>
          졸업 상태로 (학사모)
        </button>
        <button type="button" className="btn outline sm" onClick={onNag}>
          마감 조르기 보기
        </button>
      </div>
      {canUndo && (
        <button type="button" className="btn ghost sm" onClick={onUndo}>
          시연 전으로 되돌리기
        </button>
      )}
    </div>
  );
}
