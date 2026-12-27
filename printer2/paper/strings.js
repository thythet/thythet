'use strict'
const languages={kh:'ខ្មែរ',en:'English',ko:'한국어'}
const locale={kh:'km-KH',en:'en-US',ko:'ko-KR'}
const dictionary=Object.fromEntries(`
app|Paper Stock|ស្តុកក្រដាស|용지 재고
printer|Printer Info|ព័ត៌មានម៉ាស៊ីនព្រីន|프린터 정보
home|Home|ដើម|홈
history|History|ប្រវត្តិ|기록
alerts|Stock alerts|ការជូនដំណឹងស្តុក|재고 알림
add|Add paper|បន្ថែមក្រដាស|용지 추가
addShort|Add|បន្ថែម|추가
report|Report|របាយការណ៍|보고서
settings|Settings|ការកំណត់|설정
lang|Language|ភាសា|언어
recovery|Recovery|ស្ដារទិន្នន័យ|휴지통
close|Close|បិទ|닫기
cancel|Cancel|បោះបង់|취소
save|Save|រក្សាទុក|저장
next|Next|បន្ត|다음
back|Back|ត្រឡប់|뒤로
edit|Edit|កែប្រែ|수정
delete|Delete|លុប|삭제
restore|Restore|ស្ដារឡើងវិញ|복원
editPaper|Edit paper|កែប្រែក្រដាស|용지 수정
deletePaper|Delete paper?|លុបក្រដាសនេះ?|용지를 삭제할까요?
deleteEntry|Delete this entry?|លុបកំណត់ត្រានេះ?|이 기록을 삭제할까요?
deleteNote|The paper and its history will move to Recovery.|ក្រដាស និងប្រវត្តិរបស់វានឹងផ្លាស់ទៅផ្នែកស្ដារទិន្នន័យ។|용지와 모든 기록을 휴지통으로 옮깁니다.
deleteLog|This entry will move to Recovery. Stock will be recalculated.|កំណត់ត្រានេះនឹងផ្លាស់ទៅផ្នែកស្ដារទិន្នន័យ ហើយស្តុកនឹងត្រូវគណនាឡើងវិញ។|기록을 휴지통으로 옮기고 재고를 다시 계산합니다.
restored|Restored|បានស្ដារឡើងវិញ|복원했습니다
deleted|Moved to Recovery|បានផ្លាស់ទៅផ្នែកស្ដារទិន្នន័យ|휴지통으로 옮겼습니다
saved|Saved|បានរក្សាទុក|저장했습니다
noTrash|No deleted items|គ្មានទិន្នន័យដែលបានលុប|삭제한 항목이 없습니다
noLogs|No stock history yet|មិនទាន់មានប្រវត្តិស្តុក|아직 재고 기록이 없습니다
noAlerts|No low stock alerts|គ្មានការជូនដំណឹងស្តុកតិច|재고 부족 알림이 없습니다
empty|No {0} paper yet|មិនទាន់មានក្រដាស {0}|등록된 {0} 용지가 없습니다
emptyNote|Add a paper type and enter how much you have.|បន្ថែមប្រភេទក្រដាស រួចបញ្ចូលចំនួនដែលមាន។|용지 종류와 현재 수량을 입력하세요.
type|Paper type|ប្រភេទក្រដាស|용지 종류
example|e.g. Art paper|ឧ. ក្រដាសអាត|예: 아트지
size|Paper size|ទំហំក្រដាស|용지 크기
other|Other size|ទំហំផ្សេង|기타 크기
custom|Custom size|ទំហំផ្ទាល់ខ្លួន|크기 직접 입력
weight|Weight (gsm)|ទម្ងន់ (gsm)|평량 (gsm)
color|Color|ពណ៌|색상
white|White|ស|흰색
details|Paper details|ព័ត៌មានក្រដាស|용지 정보
available|Available stock|ស្តុកដែលមាន|현재 재고
packaging|Packaging|ការវេចខ្ចប់|포장 단위
unit|Unit|ឯកតា|단위
how|How do you count this paper?|តើអ្នករាប់ក្រដាសនេះជាអ្វី?|어떤 단위로 세나요?
Sheet|Sheets|សន្លឹក|낱장
Pack|Packs|កញ្ចប់|팩
Ream|Reams|រ៉ាម|리임
Box|Boxes|ប្រអប់|상자
SheetOne|{0} sheet|{0} សន្លឹក|{0}장
SheetMany|{0} sheets|{0} សន្លឹក|{0}장
PackOne|{0} pack|{0} កញ្ចប់|{0}팩
PackMany|{0} packs|{0} កញ្ចប់|{0}팩
ReamOne|{0} ream|{0} រ៉ាម|{0}리임
ReamMany|{0} reams|{0} រ៉ាម|{0}리임
BoxOne|{0} box|{0} ប្រអប់|{0}상자
BoxMany|{0} boxes|{0} ប្រអប់|{0}상자
loose|{0} loose|{0} សន្លឹករាយ|낱장 {0}장
perPack|Sheets per pack|សន្លឹកក្នុងមួយកញ្ចប់|팩당 매수
perReam|Sheets per ream|សន្លឹកក្នុងមួយរ៉ាម|리임당 매수
perBox|Sheets per box|សន្លឹកក្នុងមួយប្រអប់|상자당 매수
fullSheet|Number of sheets|ចំនួនសន្លឹក|낱장 수
fullPack|Full packs|ចំនួនកញ្ចប់ពេញ|팩 수
fullReam|Full reams|ចំនួនរ៉ាមពេញ|리임 수
fullBox|Full boxes|ចំនួនប្រអប់ពេញ|상자 수
extra|Loose sheets|សន្លឹករាយ|낱장 수
inc|Increase {0}|បង្កើន {0}|{0} 늘리기
dec|Decrease {0}|បន្ថយ {0}|{0} 줄이기
balance|Total available|សរុបដែលមាន|총 수량
more|More options|ជម្រើសបន្ថែម|추가 설정
threshold|Low stock alert (sheets)|កម្រិតស្តុកតិច (សន្លឹក)|부족 알림 기준(장)
date|Date|កាលបរិច្ឆេទ|날짜
onDate|Stock date|កាលបរិច្ឆេទស្តុក|재고 기준일
addPhoto|Add photo|បន្ថែមរូបថត|사진 추가
changePhoto|Change photo|ប្ដូររូបថត|사진 변경
removePhoto|Remove photo|លុបរូបថត|사진 삭제
loadingPhoto|Loading photo…|កំពុងផ្ទុករូបថត…|사진 불러오는 중…
photo|Photo|រូបថត|사진
optional|Optional|មិនចាំបាច់|선택 사항
left|Sheets left|សន្លឹកនៅសល់|남은 매수
total|{0} sheets available|សន្លឹក {0} ដែលនៅសល់|{0} 잔여 매수
totalSize|Total {0} sheets|សន្លឹក {0} សរុប|{0} 총 매수
filter|Filter stock|ច្រោះស្តុក|재고 필터
all|All {0} paper|ក្រដាស {0} ទាំងអស់|전체 {0} 용지
none|No matches · Show all|រកមិនឃើញ · បង្ហាញទាំងអស់|결과 없음 · 전체 보기
in|In stock|មានស្តុក|재고 있음
low|Low stock|ស្តុកតិច|재고 부족
out|Out of stock|អស់ស្តុក|재고 없음
alertAt|Low at {0}|ស្តុកតិចត្រឹម {0}|{0} 이하 알림
stockHistory|Stock history|ប្រវត្តិស្តុក|재고 내역
paper|Paper|ក្រដាស|용지
avail|Available|នៅសល់|재고
reportTitle|{0} paper stock|ស្តុកក្រដាស {0}|{0} 용지 재고
types|Paper types · {0}|ប្រភេទក្រដាស · {0}|용지 종류 · {0}
print|Print / Save PDF|បោះពុម្ព / រក្សា PDF|인쇄 / PDF 저장
buy|Buy|ទិញ|구매
use|Use|ប្រើ|사용
count|Count|រាប់|실사
Buy|Buy paper|ទិញក្រដាស|용지 구매
Use|Use paper|ប្រើក្រដាស|용지 사용
Count|Count stock|រាប់ស្តុក|재고 실사
Add|Opening stock|ស្តុកដើម|초기 재고
editEntry|Edit entry|កែប្រែកំណត់ត្រា|기록 수정
supplier|Supplier|អ្នកផ្គត់ផ្គង់|공급업체
cost|Total cost (USD)|តម្លៃសរុប (USD)|총비용(USD)
note|Note|កំណត់ចំណាំ|메모
receipt|Photo or receipt|រូបថត ឬវិក្កយបត្រ|사진 또는 영수증
newBalance|New balance|ស្តុកថ្មី|변경 후 재고
countNote|Enter all sheets on hand. This resets the balance on that date.|បញ្ចូលចំនួនក្រដាសទាំងអស់ដែលមាន ដើម្បីកំណត់ស្តុកឡើងវិញនៅថ្ងៃនោះ។|해당 날짜에 실제로 보유한 전체 수량으로 재고를 맞춥니다.
editHint|Changing the unit keeps the same sheet total.|ការប្ដូរឯកតាមិនប្ដូរចំនួនសន្លឹកសរុបទេ។|단위를 바꿔도 총 매수는 유지됩니다.
top|Top menu|ម៉ឺនុយខាងលើ|상단 메뉴
bottom|Bottom navigation|ម៉ឺនុយខាងក្រោម|하단 메뉴
modern|Modern|ទំនើប|모던
classic|Classic|បុរាណ|클래식
showTop|Show top menu|បង្ហាញម៉ឺនុយខាងលើ|상단 메뉴 표시
showBottom|Show bottom navigation|បង្ហាញម៉ឺនុយខាងក្រោម|하단 메뉴 표시
labels|Show labels|បង្ហាញឈ្មោះប៊ូតុង|이름 표시
logo|Show logo|បង្ហាញនិមិត្តសញ្ញា|로고 표시
name|Show app name|បង្ហាញឈ្មោះកម្មវិធី|앱 이름 표시
auto|Hide while scrolling|លាក់ពេលរំកិល|스크롤 중 숨기기
autoHelp|Returns 2 seconds after scrolling stops.|បង្ហាញវិញ ២ វិនាទីក្រោយឈប់រំកិល។|스크롤을 멈추면 2초 뒤에 다시 표시됩니다.
idle|Hide after scrolling|លាក់ក្រោយរំកិល|스크롤 후 숨기기
idleHelp|Hides after 2 seconds. Tap or scroll to show.|លាក់ក្រោយ ២ វិនាទី។ ប៉ះ ឬរំកិលដើម្បីបង្ហាញ។|2초 후 숨겨집니다. 화면을 누르거나 스크롤하면 표시됩니다.
shortcuts|Edit shortcuts|កែប៊ូតុងរហ័ស|바로가기 편집
slot|Shortcut {0}|ប៊ូតុងទី {0}|바로가기 {0}
show|Show {0}|បង្ហាញ {0}|{0} 표시
reset|Restore defaults|កំណត់ដូចដើម|기본값 복원
data|Storage & backup|ការផ្ទុក និងការបម្រុងទុក|저장 및 백업
local|Saved on this device|រក្សាទុកលើឧបករណ៍នេះ|이 기기에 저장됨
backupHelp|Back up stock and photos before switching devices or clearing browser data.|បម្រុងទុកស្តុក និងរូបថត មុនប្ដូរឧបករណ៍ ឬសម្អាតទិន្នន័យកម្មវិធីរុករក។|기기를 바꾸거나 브라우저 데이터를 지우기 전에 재고와 사진을 백업하세요.
export|Download backup|ទាញយកទិន្នន័យបម្រុង|백업 다운로드
import|Restore backup|ស្ដារទិន្នន័យបម្រុង|백업 복원
importInfo|Add {0} paper types? {1} existing records will be skipped.|បន្ថែមក្រដាស {0} ប្រភេទ? រំលងកំណត់ត្រាចាស់ {1}។|용지 {0}종을 추가할까요? 기존 기록 {1}건은 건너뜁니다.
noNew|All records already exist.|មានកំណត់ត្រាទាំងអស់រួចហើយ។|모두 이미 등록된 항목입니다.
badFile|Choose a valid Paper Stock backup.|សូមជ្រើសឯកសារបម្រុងស្តុកក្រដាសត្រឹមត្រូវ។|올바른 용지 재고 백업 파일을 선택하세요.
badPhoto|Choose a smaller JPG or PNG image.|សូមជ្រើសរូបភាព JPG ឬ PNG តូចជាងនេះ។|더 작은 JPG 또는 PNG 이미지를 선택하세요.
invalid|Check the highlighted field.|សូមពិនិត្យប្រអប់ដែលបានសម្គាល់។|표시한 입력란을 확인하세요.
required|Please fill in this field.|សូមបំពេញប្រអប់នេះ។|이 항목을 입력하세요.
positive|Enter a quantity greater than zero.|សូមបញ្ចូលចំនួនលើសសូន្យ។|0보다 큰 수량을 입력하세요.
negative|This would make stock negative. Check the amounts and dates.|ស្តុកនឹងតិចជាងសូន្យ។ សូមពិនិត្យចំនួន និងកាលបរិច្ឆេទ។|재고가 음수가 됩니다. 수량과 날짜를 확인하세요.
duplicate|This paper already exists. Open it to add a purchase.|មានក្រដាសនេះរួចហើយ។ សូមបើកវាដើម្បីបន្ថែមការទិញ។|이미 등록된 용지입니다. 해당 용지에서 구매를 추가하세요.
tooLarge|Quantity too large.|ចំនួនច្រើនពេក។|수량이 너무 큽니다.
dbError|Storage unavailable. Check browser settings and try again.|មិនអាចផ្ទុកបាន។ សូមពិនិត្យការកំណត់កម្មវិធីរុករក។|저장할 수 없습니다. 브라우저 설정을 확인하세요.
conflict|Stock changed in another tab. Reload before editing.|ស្តុកបានផ្លាស់ប្ដូរនៅផ្ទាំងផ្សេង។ សូមផ្ទុកឡើងវិញមុនកែប្រែ។|다른 탭에서 재고가 변경됐습니다. 새로고침 후 수정하세요.
reload|Reload|ផ្ទុកឡើងវិញ|새로고침
quota|Storage is full. Free up space and retry.|អង្គផ្ទុកទិន្នន័យពេញ។ សូមសម្អាតកន្លែង រួចព្យាយាមម្ដងទៀត។|저장 공간이 부족합니다. 공간을 비우고 다시 시도하세요.
fullscreen|Full screen|ពេញអេក្រង់|전체 화면
exitfull|Exit full screen|ចាកចេញពីពេញអេក្រង់|전체 화면 종료
unavailable|This feature is unavailable on this device.|មុខងារនេះមិនអាចប្រើបានលើឧបករណ៍នេះទេ។|이 기기에서는 이 기능을 사용할 수 없습니다.
`.trim().split('\n').map(line=>{const [key,en,kh,ko]=line.split('|');return [key,{en,kh,ko}]}))
const readPref=k=>{try{return localStorage.getItem(k)}catch{return null}}
let lang=[readPref('paper2:lang'),readPref('printerInfo:lang'),'kh'].find(k=>Object.hasOwn(languages,k))
const T=(key,...args)=>dictionary[key][lang].replace(/\{(\d+)\}/g,(_,i)=>args[i])
const L=k=>({kh:'KH',en:'EN',ko:'KO'})[k]
const n=v=>Number(v).toLocaleString(locale[lang])
const units=(unit,a)=>T(unit+(a===1?'One':'Many'),n(a))
const sheets=a=>units('Sheet',a)
const fmt=d=>new Intl.DateTimeFormat(locale[lang],{day:'numeric',month:'short',year:'numeric'}).format(new Date(d+'T12:00'))
const money=c=>new Intl.NumberFormat(locale[lang],{style:'currency',currency:'USD'}).format(c/100)
