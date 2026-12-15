import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata = { title: "사용 설명서 | 괌 셔틀 가이드 관리자" };

/** 캡처 이미지 크기 (800×512). 번호 표시는 이 좌표계 기준 */
const W = 800;
const H = 512;

interface Mark { n: number; x: number; y: number }

function Shot({ src, alt, marks }: { src: string; alt: string; marks: Mark[] }) {
  return (
    <div className="relative overflow-hidden rounded-lg border border-slate-300 shadow-sm">
      <Image src={src} alt={alt} width={W} height={H} unoptimized className="block h-auto w-full" />
      {marks.map((m) => (
        <span
          key={m.n}
          aria-hidden
          className="absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-red-600 text-xs font-bold text-white shadow"
          style={{ left: `${(m.x / W) * 100}%`, top: `${(m.y / H) * 100}%` }}
        >
          {m.n}
        </span>
      ))}
    </div>
  );
}

function Legend({ items }: { items: string[] }) {
  return (
    <ol className="flex flex-col gap-1 text-sm">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-600 text-xs font-bold text-white">{i + 1}</span>
          <span>{t}</span>
        </li>
      ))}
    </ol>
  );
}

function Card({ id, title, lead, children }: { id: string; title: string; lead?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-4 rounded-xl bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">{title}</h2>
      {lead && <p className="mt-1 text-sm text-slate-600">{lead}</p>}
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

const TOC = [
  ["flow", "전체 흐름"],
  ["timetable", "시간표란?"],
  ["publish", "새 시간표 게시"],
  ["trips", "운행편 보기"],
  ["calendar", "운행 기간·요일 변경"],
  ["benefit", "이용 혜택"],
  ["stops", "정류장"],
  ["route", "노선 순서"],
  ["notice", "공지 제안"],
  ["translate", "번역"],
  ["help", "막힐 때·코드 읽는 법"],
] as const;

export default function ManualPage() {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-bold">관리자 사용 설명서</h1>
        <p className="mt-1 text-sm text-slate-600">화면 캡처의 <b className="text-red-600">빨간 번호</b>와 아래 설명의 번호가 짝입니다.</p>
      </div>

      <nav aria-label="목차" className="flex flex-wrap gap-2 rounded-xl bg-white p-3 shadow-sm">
        {TOC.map(([id, label]) => (
          <a key={id} href={`#${id}`} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm hover:bg-slate-200">{label}</a>
        ))}
      </nav>

      <Card id="flow" title="전체 흐름" lead="앞 단계가 있어야 다음 단계를 만들 수 있습니다.">
        <ol className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {[["운영사·셔틀", "/admin/shuttles"], ["정류장·지점", "/admin/stops"], ["노선", "/admin/routes"], ["시간표", "/admin/timetables"], ["공지·혜택·번역", "/admin/notices"]].map(([label, href], i, a) => (
            <li key={href} className="flex items-center gap-2">
              <Link href={href} className="rounded-lg bg-teal-50 px-3 py-2 text-teal-800 hover:bg-teal-100">{label}</Link>
              {i < a.length - 1 && <span aria-hidden className="text-slate-400">→</span>}
            </li>
          ))}
        </ol>
        <p className="rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-900">노선 = <b>어디를</b> 지나가나 · 시간표 = <b>언제</b> 지나가나</p>
      </Card>

      <Card id="timetable" title="시간표란?" lead="시간표는 세 부품입니다.">
        <div className="grid gap-2 text-sm sm:grid-cols-3">
          <div className="rounded-lg border border-slate-200 p-3"><b>운행 요일</b><br />어느 요일·기간에 다니나<br /><span className="text-slate-500">월~토, 12/11~12/31</span></div>
          <div className="rounded-lg border border-slate-200 p-3"><b>운행편</b><br />하루 한 회차의 정류장별 시각<br /><span className="text-slate-500">11:35 출발 → 11:45 …</span></div>
          <div className="rounded-lg border border-slate-200 p-3"><b>버전</b><br />운행편을 묶은 개정판<br /><span className="text-slate-500">2027년 1월 개정</span></div>
        </div>
        <Shot
          src="/manual/timetable-list.jpg"
          alt="시간표 버전 목록 화면"
          marks={[{ n: 1, x: 768, y: 256 }, { n: 2, x: 108, y: 363 }]}
        />
        <Legend items={["버전 목록. 상태(작성 중·게시됨·보관), 검증, 실데이터/테스트가 배지로 보임", "새 개정판은 여기서 '버전 추가'"]} />
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          사용자에게 보이려면 <b>실데이터 + 게시됨 + 버전·운행편·운행 요일 검증</b>이 모두 필요합니다.
        </p>
      </Card>

      <Card id="publish" title="새 시간표 게시" lead="시각이 바뀌면 고치지 말고 새 버전을 만들어 게시한 뒤, 옛 버전을 보관합니다.">
        <Shot
          src="/manual/timetable-detail.jpg"
          alt="시간표 버전 상세 화면"
          marks={[{ n: 1, x: 640, y: 185 }, { n: 2, x: 16, y: 281 }, { n: 3, x: 268, y: 331 }, { n: 4, x: 608, y: 437 }]}
        />
        <Legend items={[
          "버전 검증 상태 → '출처 확인'으로 바꾸고 근거(예: 2027-01판) 적기",
          "게시 전 자동 검사. 빨간 오류가 있으면 게시 버튼이 막힘",
          "게시 / 작성 중으로 되돌리기 / 보관 (옛 버전은 '보관')",
          "모든 운행편의 검증 상태를 한 번에 변경",
        ]} />
        <p className="text-sm text-slate-600">순서: 버전 추가 → 운행편 입력 → ② 검사 통과 → ①④ 검증 → ③ 게시 → 옛 버전 보관</p>
      </Card>

      <Card id="trips" title="운행편 보기·입력" lead="작성 중인 버전에서만 추가·삭제할 수 있습니다. 시각은 07:30처럼 입력, 서지 않으면 비움, 자정 넘기면 24:10.">
        <Shot
          src="/manual/timetable-trips.jpg"
          alt="운행편 시각표"
          marks={[{ n: 1, x: 50, y: 214 }, { n: 2, x: 300, y: 214 }]}
        />
        <Legend items={["이 회차가 다니는 운행 요일 묶음 (예: DONKI-MONSAT = 월~토)", "정류장별 도착·출발 시각 (— 는 서지 않음)"]} />
      </Card>

      <Card id="calendar" title="운행 기간·요일 변경" lead="시간표 화면 아래 '운행 요일'에서 고칩니다. 저장하면 공지 제안이 자동으로 생깁니다.">
        <Shot
          src="/manual/calendar-edit.jpg"
          alt="운행 요일 수정 화면"
          marks={[{ n: 1, x: 22, y: 123 }, { n: 2, x: 770, y: 240 }, { n: 3, x: 408, y: 380 }]}
        />
        <Legend items={["'기간·요일 수정'을 펼쳐 요일·시작일·종료일을 고치고 저장", "종료일 연장·단축은 여기서", "공휴일 운휴·특별 운행은 '예외일 추가' (날짜·운휴/운행 추가·사유)"]} />
      </Card>

      <Card id="benefit" title="이용 혜택 (JCB 카드 무료 등)" lead="기간을 바꾸면 사용자 화면의 '적용 중/시작 전/종료' 안내와 홈 배지가 자동으로 바뀝니다.">
        <Shot
          src="/manual/eligibility.jpg"
          alt="이용 혜택 화면"
          marks={[{ n: 1, x: 458, y: 281 }, { n: 2, x: 86, y: 414 }]}
        />
        <Legend items={["시작일·종료일 수정 (비우면 기한 없음)", "저장 → 공지 화면에 '혜택 변경' 제안이 생김"]} />
      </Card>

      <Card id="stops" title="정류장" lead="정류장 안의 '승하차 지점'(실제 타는 위치·좌표·사진)이 있어야 노선에 넣을 수 있습니다.">
        <Shot
          src="/manual/stops.jpg"
          alt="정류장 목록 화면"
          marks={[{ n: 1, x: 112, y: 189 }, { n: 2, x: 162, y: 189 }]}
        />
        <Legend items={["이름 옆 코드 (아래 '코드 읽는 법' 참고). 눌러서 상세·지점 추가", "검증 상태와 실데이터/테스트 구분"]} />
      </Card>

      <Card id="route" title="노선 순서" lead="노선 상세에서 정차 순서를 바꿉니다. 바꾸면 공지 제안이 생깁니다.">
        <Shot
          src="/manual/route-stops.jpg"
          alt="노선 정차 순서 화면"
          marks={[{ n: 1, x: 62, y: 182 }, { n: 2, x: 121, y: 182 }]}
        />
        <Legend items={["위로 / 아래로 — 한 칸씩 순서 변경", "빼기 — 이 노선에서 정차 제외"]} />
        <p className="text-sm text-slate-600">정차가 늘거나 줄면 해당 시간표 운행편에도 그 정류장 시각을 맞춰야 합니다(자동 검사가 알려 줌).</p>
      </Card>

      <Card id="notice" title="공지 제안 (자동 알림)" lead="노선·운행 기간·요일·예외일·혜택이 바뀌면 자동으로 쌓입니다. 사용자에게는 아직 안 보입니다.">
        <Shot
          src="/manual/notice-suggestion-top.jpg"
          alt="공지 제안 카드"
          marks={[{ n: 1, x: 28, y: 103 }]}
        />
        <Shot
          src="/manual/notice-suggestion.jpg"
          alt="공지 제안 게시 버튼"
          marks={[{ n: 2, x: 400, y: 125 }, { n: 3, x: 192, y: 337 }, { n: 4, x: 168, y: 381 }]}
        />
        <Legend items={[
          "어떤 변경인지 (노선·기간·요일·예외일·혜택·새 시간표)",
          "한국어·영어·일본어 초안이 채워져 있음. 필요하면 고침",
          "이 내용으로 공지 게시 (게시 시작·종료 시각은 괌 시각, 비우면 지금부터)",
          "공지가 필요 없으면 닫기",
        ]} />
        <p className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          운행편 <b>시각만</b> 바꾼 경우, 정류장 이름·사진 변경은 자동 제안이 없습니다. 필요하면 공지 화면에서 직접 작성하세요.
        </p>
      </Card>

      <Card id="translate" title="번역" lead="원문은 한국어. 영어·일본어를 입력하고 상태를 정합니다. 번역이 없으면 대체 언어로 보입니다.">
        <Shot
          src="/manual/translations.jpg"
          alt="번역 화면"
          marks={[{ n: 1, x: 45, y: 147 }, { n: 2, x: 33, y: 186 }, { n: 3, x: 604, y: 421 }]}
        />
        <Legend items={["언어 선택 (English / 日本語)", "종류 선택 (셔틀·노선·정류장·공지 등)", "번역 입력 후 상태(자동 번역/초안/검토 완료) 선택 → 저장"]} />
      </Card>

      <Card id="help" title="막힐 때 · 코드 읽는 법">
        <ul className="flex flex-col gap-2 text-sm">
          <li><b>게시했는데 안 보여요</b> → 실데이터인지, 버전·운행편·운행 요일이 모두 &apos;출처 확인&apos; 이상인지</li>
          <li><b>게시 버튼이 안 눌려요</b> → 자동 검사의 빨간 오류를 먼저 해결</li>
          <li><b>게시된 시각을 고치고 싶어요</b> → 새 버전을 만들어 게시하고 옛 버전 보관</li>
          <li><b>정류장을 노선에 못 넣어요</b> → 그 정류장에 승하차 지점이 없음</li>
          <li><b>운행 요일이 목록에 없어요</b> → 시간표와 같은 데이터 구분(테스트/실데이터)만 선택됨</li>
        </ul>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50"><tr><th className="p-2">표기</th><th className="p-2">뜻</th></tr></thead>
            <tbody className="[&_td]:border-t [&_td]:border-slate-100 [&_td]:p-2">
              <tr><td><b>GRS</b></td><td>Guam Red Shuttle (운영사 코드)</td></tr>
              <tr><td><b>VOD</b></td><td>Village of DONKI (운영사 코드)</td></tr>
              <tr><td><b>GRS-13</b></td><td>운영사 코드 − 공식 정류장 번호 (공식 13번 Guam Premier Outlets)</td></tr>
              <tr><td><b>MONSAT / SUN</b></td><td>운행 요일 묶음: 월~토 / 일</td></tr>
              <tr><td><b>TEST-…</b></td><td>연습용 데이터. 사용자에게 안 보임</td></tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
