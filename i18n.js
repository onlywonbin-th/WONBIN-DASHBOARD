/* =========================================================
   ข้อความทั้งเว็บ 3 ภาษา: [ไทย, อังกฤษ, เกาหลี]
   แก้คำได้ที่ไฟล์นี้ที่เดียว ส่วน {n} คือที่ใส่ตัวเลข
   ========================================================= */
const LANGS = ["th", "en", "ko"];
const LANG_KEY = "wonbin_lang";
const LANG_LOCALES = { th: "th-TH", en: "en-GB", ko: "ko-KR" };

const TEXT = {
  // แถบบน
  contact: ["ช่องทางติดต่อ", "Contact", "연락처"],
  updated: ["อัปเดต", "Updated", "업데이트"],
  refresh: ["รีเฟรชข้อมูล", "Refresh data", "새로고침"],
  loading: ["กำลังโหลด…", "Loading…", "불러오는 중…"],
  updating: ["กำลังอัปเดต…", "Updating…", "업데이트 중…"],
  upToDate: ["ล่าสุดแล้ว", "Up to date", "최신 상태"],
  updatedToast: ["อัปเดตแล้ว ✓", "Updated ✓", "업데이트 완료 ✓"],
  slowServer: ["เซิร์ฟเวอร์ตอบช้า", "Server is slow", "서버 응답 지연"],
  loadFailed: ["โหลดไม่สำเร็จ", "Couldn't load", "불러오기 실패"],
  oldData: ["ข้อมูลเดิม", "showing old data", "이전 데이터"],
  tryAgainToast: ["ลองใหม่นะ", "Please try again", "다시 시도해 주세요"],
  tryAgain: ["ลองใหม่", "Try again", "다시 시도"],

  // เมนู
  mainMenu: ["เมนูหลัก", "Main menu", "메인 메뉴"],
  navHome: ["หน้าแรก", "Home", "홈"],
  navPosts: ["โพสต์", "Posts", "게시물"],
  navInsights: ["Insights", "Insights", "인사이트"],
  navGuide: ["คู่มือ", "Guide", "가이드"],

  // หน้าแรก
  tracking: ["ติดตามอยู่", "Tracking", "트래킹 중"],
  chooseAccount: ["เลือกบัญชี", "Choose account", "계정 선택"],
  allAccounts: ["ทุกบัญชี", "All accounts", "모든 계정"],
  pushFirst: ["ดันก่อน", "Boost first", "먼저 응원하기"],
  hidePosts: ["ซ่อนโพสต์", "Hide posts", "게시물 숨기기"],
  showPosts: ["แสดงโพสต์", "Show posts", "게시물 보기"],
  seeAll: ["ดูทั้งหมด ({n}) →", "See all ({n}) →", "전체 보기 ({n}) →"],
  seeMore: ["ดูเพิ่ม (เหลือ {n})", "Show more ({n} left)", "더 보기 ({n}개 남음)"],
  xComments: ["คอมเมนต์ 𝕏", "𝕏 comments", "𝕏 댓글"],
  tapShuffle: ["กด “สุ่มใหม่”", "Tap “Shuffle”", "“다시 뽑기”를 눌러 주세요"],
  tipsTitle: ["คอมเมนต์ยังไงดี", "What should I comment?", "댓글, 어떻게 쓸까요?"],
  tipsText: [
    "ไทยหรืออังกฤษก็ได้ พูดถึง <strong>วอนบิน + ชื่อแบรนด์หรืองานในโพสต์นั้น</strong> แบบเป็นธรรมชาติ ไม่ spam",
    "Any language is fine. Mention <strong>Wonbin + the brand or event in that post</strong> naturally, and don't spam.",
    "어떤 언어든 좋아요. <strong>원빈 + 해당 게시물의 브랜드나 행사</strong>를 자연스럽게 언급하고, 도배는 하지 말아 주세요.",
  ],
  tipsList: [
    "<li>วอนบินกับแบรนด์นี้เข้ากันมาก ลุคนี้ดีสุด ๆ</li><li>วอนบินลุคนี้หล่อมาก ดูแพงสุด ๆ</li><li>Wonbin looks effortlessly chic in this one.</li><li>Such a perfect match for Wonbin!</li>",
    "<li>Wonbin and this brand go so well together. Love this look!</li><li>Wonbin looks so handsome here.</li><li>Wonbin looks effortlessly chic in this one.</li><li>Such a perfect match for Wonbin!</li>",
    "<li>원빈이랑 이 브랜드 너무 잘 어울려요. 이번 룩 최고예요!</li><li>이번 룩 원빈 정말 잘생겼어요.</li><li>Wonbin looks effortlessly chic in this one.</li><li>Such a perfect match for Wonbin!</li>",
  ],

  // การ์ดโพสต์
  focus: ["★ เน้น", "★ Focus", "★ 집중"],
  high: ["ต้องดัน", "Needs boost", "응원 필요"],
  medium: ["กำลังไป", "On the way", "진행 중"],
  complete: ["ใกล้เป้า", "Near goal", "목표 임박"],
  unavailable: ["ไม่มีข้อมูล", "No data", "데이터 없음"],
  comments: ["คอมเมนต์", "Comments", "댓글"],
  left: ["ขาดอีก", "To go", "남은 수"],
  ofGoal: ["{n} ของเป้า", "{n} of goal", "목표의 {n}"],
  waitingData: ["รอข้อมูล", "Waiting for data", "데이터 대기 중"],
  noGoal: ["ไม่มีเป้า", "No goal", "목표 없음"],
  commentButton: ["✎ เมนต์", "✎ Comment", "✎ 댓글"],
  openIg: ["เปิด IG ↗", "Open IG ↗", "IG 열기 ↗"],
  open: ["เปิด ↗", "Open ↗", "열기 ↗"],
  noLink: ["ไม่มีลิงก์", "No link", "링크 없음"],
  originalPost: ["โพสต์ต้นฉบับ", "Original post", "원본 게시물"],
  noPostsYet: ["ยังไม่มีโพสต์", "No posts yet", "아직 게시물이 없어요"],
  noPostsFound: ["ไม่พบโพสต์", "No posts found", "게시물을 찾을 수 없어요"],
  done: ["✓ เมนต์แล้ว", "✓ Done", "✓ 완료"],
  doneToday: ["วันนี้ {n}/{total}", "Today {n}/{total}", "오늘 {n}/{total}"],
  noXPosts: ["ยังไม่มีโพสต์ 𝕏", "No 𝕏 posts yet", "아직 𝕏 게시물이 없어요"],

  // หน้าโพสต์
  allPosts: ["โพสต์ทั้งหมด", "All posts", "전체 게시물"],
  filterStatus: ["กรองตามสถานะ", "Filter by status", "상태별 필터"],
  all: ["ทั้งหมด", "All", "전체"],
  account: ["บัญชี", "Account", "계정"],
  contentType: ["ประเภทคอนเทนต์", "Content type", "콘텐츠 유형"],
  allTypes: ["ทุกประเภท", "All types", "모든 유형"],
  statPosts: ["โพสต์", "Posts", "게시물"],
  statLeft: ["ขาดคอมเมนต์", "Comments to go", "남은 댓글"],
  statAverage: ["ถึงเป้าเฉลี่ย", "Avg. of goal", "평균 달성률"],

  // Insights
  totalAll: ["ยอดรวมทุกโพสต์", "Total, all posts", "전체 게시물 합계"],
  chooseMetric: ["เลือกตัวเลข", "Choose metric", "지표 선택"],
  chartLabel: ["กราฟยอดรวมทุกโพสต์ตามเวลา", "Chart of the total for all posts over time", "시간별 전체 게시물 합계 그래프"],
  latestResults: ["ผลล่าสุด", "Latest results", "최신 결과"],
  dashNote: ["<b>—</b> = ไม่มีข้อมูล (ไม่ใช่ 0)", "<b>—</b> = no data (not 0)", "<b>—</b> = 데이터 없음 (0이 아님)"],
  noData: ["ยังไม่มีข้อมูล", "No data yet", "아직 데이터가 없어요"],
  chartFailed: ["โหลดกราฟไม่สำเร็จ", "Couldn't load the chart", "그래프를 불러오지 못했어요"],
  likes: ["ไลก์", "Likes", "좋아요"],
  views: ["วิว", "Views", "조회"],
  shares: ["แชร์", "Shares", "공유"],
  saves: ["รีโพสต์", "Reposts", "리포스트"],
  since: ["{n} ตั้งแต่ {date}", "{n} since {date}", "{date}부터 {n}"],

  // คู่มือ
  guideTitle: ["คู่มือ Metric", "Metrics guide", "지표 가이드"],
  guideHint: ["แตะการ์ดเพื่ออ่าน", "Tap a card to read", "카드를 눌러 읽어 보세요"],
  glossary: ["ศัพท์สั้น ๆ", "Quick glossary", "간단 용어"],
  gEngagement: ["ไลก์ คอมเมนต์ แชร์ รีโพสต์", "Likes, comments, shares, reposts", "좋아요, 댓글, 공유, 리포스트"],
  gViews: ["จำนวนครั้งที่ถูกดู", "How many times it was viewed", "조회된 횟수"],
  gReach: ["จำนวนบัญชีที่เห็น (ไม่นับซ้ำ)", "How many unique accounts saw it", "게시물을 본 계정 수 (중복 제외)"],
  gTarget: ["ทำได้กี่ % ของเป้า", "How much of the goal is done, in %", "목표 대비 달성률(%)"],
  gSources: ["วิธีคำนวณต่างกันตามผู้ให้บริการ", "Each provider calculates differently", "제공 업체마다 계산 방식이 달라요"],

  // หน้าต่างคอมเมนต์
  modalTitle: ["สุ่มเมนต์", "Random comment", "랜덤 댓글"],
  tryThis: ["ลองอันนี้", "Try this one", "이건 어때요?"],
  shuffle: ["✦ สุ่มใหม่", "✦ Shuffle", "✦ 다시 뽑기"],
  copy: ["คัดลอก", "Copy", "복사"],
  copyOpen: ["คัดลอก + เปิด IG ↗", "Copy + open IG ↗", "복사 + IG 열기 ↗"],
  markDone: ["ติ๊กว่าเมนต์แล้ว", "Mark as done", "완료 표시"],
  nextPost: ["โพสต์ถัดไป →", "Next post →", "다음 게시물 →"],
  allDone: ["ครบทุกโพสต์แล้ว", "All posts done", "모두 완료했어요"],
  topic: ["หัวข้อ", "Topic", "주제"],
  language: ["ภาษา", "Language", "언어"],
  close: ["ปิด", "Close", "닫기"],
  choices: ["{n} แบบ", "{n} options", "{n}개"],
  noChoices: ["ไม่มีข้อความ", "No comments", "댓글 없음"],
  noTopics: ["ยังไม่มีหัวข้อ", "No topics yet", "아직 주제가 없어요"],
  noMatch: ["ยังไม่มี ลองเปลี่ยนหัวข้อหรือภาษา", "None here. Try another topic or language.", "아직 없어요. 다른 주제나 언어를 골라 보세요."],
  noComments: ["ยังไม่มีคอมเมนต์", "No comments yet", "아직 댓글이 없어요"],
  copied: ["คัดลอกแล้ว ✓", "Copied ✓", "복사 완료 ✓"],
  copiedPaste: ["คัดลอกแล้ว วางได้เลย ✓", "Copied, ready to paste ✓", "복사 완료, 바로 붙여넣으세요 ✓"],
  copyFailed: ["คัดลอกไม่ได้ กดค้างที่ข้อความแทน", "Couldn't copy. Press and hold the text instead.", "복사하지 못했어요. 텍스트를 길게 눌러 주세요."],

  // เนื้อหาคู่มือ
  emv: [
    `<p>มูลค่าสื่อที่แบรนด์ได้จากการถูกเห็นและ engagement ไม่ได้ดูแค่ยอดไลก์หรือคอมเมนต์</p>
      <div class="knowledge-block"><strong>จำง่าย ๆ</strong>โพสต์ของ <strong>วอนบิน</strong> ยิ่งมีคนเห็นและมีส่วนร่วมมาก มูลค่ายิ่งสูง</div>
      <div class="formula">Exposure / Engagement × Assigned Value = Estimated EMV</div>
      <div class="knowledge-warning"><b>ที่ต้องทำ</b><strong>ไลก์ คอมเมนต์ รีโพสต์บน Instagram</strong> แบบมีส่วนร่วมจริง ไม่ spam ไม่ปั๊มตัวเลข</div>`,
    `<p>The media value a brand earns from exposure and engagement, not just likes or comments.</p>
      <div class="knowledge-block"><strong>In short</strong>The more people see and engage with posts about <strong>Wonbin</strong>, the higher the value.</div>
      <div class="formula">Exposure / Engagement × Assigned Value = Estimated EMV</div>
      <div class="knowledge-warning"><b>What to do</b><strong>Like, comment and repost on Instagram</strong> with genuine engagement. No spam, no fake numbers.</div>`,
    `<p>노출과 참여를 통해 브랜드가 얻는 미디어 가치예요. 좋아요나 댓글 수만 보는 것이 아니에요.</p>
      <div class="knowledge-block"><strong>쉽게 말하면</strong><strong>원빈</strong> 게시물을 더 많은 사람이 보고 참여할수록 가치가 높아져요.</div>
      <div class="formula">Exposure / Engagement × Assigned Value = Estimated EMV</div>
      <div class="knowledge-warning"><b>할 일</b><strong>Instagram에서 좋아요, 댓글, 리포스트</strong>로 진심을 담아 참여해 주세요. 도배나 수치 조작은 안 돼요.</div>`,
  ],
  miv: [
    `<p>มูลค่าที่โพสต์หนึ่งสร้างได้จากการถูกเห็นและพูดถึง</p>
      <div class="knowledge-block"><strong>ไม่ใช่แค่ Likes + Comments</strong>ดูทั้งปริมาณและคุณภาพ ว่าสื่อพูดถึง <strong>วอนบิน</strong> แล้วได้ผลแค่ไหน</div>
      <div class="knowledge-warning"><b>ที่ต้องทำ</b>มีส่วนร่วมกับโพสต์ของสื่อ เริ่มจากสื่อใหญ่ไปเล็ก พูดถึงศิลปิน แบรนด์ หรืองานให้ตรงกับโพสต์ ไม่ spam</div>`,
    `<p>The value a single post creates by being seen and talked about.</p>
      <div class="knowledge-block"><strong>Not just Likes + Comments</strong>It looks at both quantity and quality: how much impact media coverage of <strong>Wonbin</strong> really has.</div>
      <div class="knowledge-warning"><b>What to do</b>Engage with media posts, starting with the biggest outlets. Stay on topic: the artist, brand or event in the post. No spam.</div>`,
    `<p>게시물 하나가 노출되고 언급되면서 만들어 내는 가치예요.</p>
      <div class="knowledge-block"><strong>Likes + Comments만이 아니에요</strong>양과 질을 함께 봐요. 매체가 <strong>원빈</strong>을 다뤘을 때 효과가 얼마나 큰지를 측정해요.</div>
      <div class="knowledge-warning"><b>할 일</b>큰 매체부터 작은 매체 순으로 게시물에 참여해 주세요. 아티스트, 브랜드, 행사 등 게시물 주제에 맞게 언급하고 도배는 하지 말아 주세요.</div>`,
  ],
  sov: [
    `<p><strong>วอนบิน</strong> ถูกพูดถึงเป็นสัดส่วนเท่าไร เทียบกับศิลปินหรือ Ambassador คนอื่นในงานหรือช่วงเวลาเดียวกัน</p>
      <div class="knowledge-block"><strong>จำง่าย ๆ</strong>ยิ่งชื่อ <strong>Wonbin / 원빈 / วอนบิน</strong> ถูกพูดถึงคู่กับแบรนด์และงานมาก SOV ยิ่งมีโอกาสสูง</div>
      <div class="knowledge-warning"><b>ที่ต้องทำ</b>พูดถึง <strong>วอนบิน + แบรนด์ + ชื่องาน</strong> แชร์โพสต์จาก Official / Media คุยเรื่องลุค, Performance หรือ Airport Look แบบเป็นธรรมชาติ ไม่ spam</div>`,
    `<p>How much of the conversation is about <strong>Wonbin</strong>, compared with other artists or ambassadors at the same event or time.</p>
      <div class="knowledge-block"><strong>In short</strong>The more <strong>Wonbin / 원빈 / วอนบิน</strong> is mentioned together with the brand and event, the higher SOV is likely to be.</div>
      <div class="knowledge-warning"><b>What to do</b>Mention <strong>Wonbin + brand + event name</strong>, share official and media posts, and chat naturally about the look, performance or airport look. No spam.</div>`,
    `<p>같은 행사나 기간에 다른 아티스트나 앰배서더와 비교해 <strong>원빈</strong>이 언급되는 비율이에요.</p>
      <div class="knowledge-block"><strong>쉽게 말하면</strong><strong>Wonbin / 원빈 / วอนบิน</strong>이 브랜드, 행사와 함께 많이 언급될수록 SOV가 높아질 가능성이 커요.</div>
      <div class="knowledge-warning"><b>할 일</b><strong>원빈 + 브랜드 + 행사명</strong>을 언급하고 공식 계정과 매체 게시물을 공유해 주세요. 룩, 퍼포먼스, 공항 패션 이야기를 자연스럽게 나누고 도배는 하지 말아 주세요.</div>`,
  ],
  aiv: [
    `<p>วัดว่า <strong>AI พูดถึงและนำเสนอแบรนด์อย่างไร</strong> ในคำตอบ</p>
      <div class="knowledge-block"><strong>สำหรับวอนบิน</strong>เวลา AI พูดถึงแบรนด์หรืองานที่วอนบินร่วม มี<strong>ชื่อวอนบิน</strong>อยู่ในนั้นไหม และพูดถึงอย่างไร</div>
      <div class="knowledge-block"><strong>ต่างจาก MIV® ยังไง?</strong>MIV® วัดผลจากสื่อ<br>AIV วัดจากคำตอบของ AI</div>
      <div class="knowledge-warning"><b>ที่ต้องทำ</b>โพสต์ข้อมูลที่ <strong>ถูกต้อง ครบ และตรงกัน</strong> เช่น วอนบิน + ชื่อแบรนด์ + ชื่องาน และช่วยดันบทความจากสื่อ เพราะ AI ใช้อ้างอิง</div>`,
    `<p>Measures <strong>how AI mentions and presents a brand</strong> in its answers.</p>
      <div class="knowledge-block"><strong>For Wonbin</strong>When AI talks about a brand or event Wonbin is part of, is <strong>Wonbin's name</strong> mentioned, and how?</div>
      <div class="knowledge-block"><strong>How is it different from MIV®?</strong>MIV® measures media impact<br>AIV measures AI answers</div>
      <div class="knowledge-warning"><b>What to do</b>Post information that is <strong>accurate, complete and consistent</strong>, such as Wonbin + brand + event name, and support media articles, because AI uses them as sources.</div>`,
    `<p><strong>AI가 답변에서 브랜드를 어떻게 언급하고 보여 주는지</strong> 측정해요.</p>
      <div class="knowledge-block"><strong>원빈의 경우</strong>원빈이 함께한 브랜드나 행사를 AI가 이야기할 때 <strong>원빈의 이름</strong>이 언급되는지, 어떻게 언급되는지를 봐요.</div>
      <div class="knowledge-block"><strong>MIV®와 뭐가 달라요?</strong>MIV®는 미디어 효과를 측정하고<br>AIV는 AI의 답변을 측정해요</div>
      <div class="knowledge-warning"><b>할 일</b>원빈 + 브랜드명 + 행사명처럼 <strong>정확하고 완전하며 일관된</strong> 정보를 올려 주세요. AI가 참고하는 매체 기사도 함께 응원해 주세요.</div>`,
  ],
};

let currentLang = readLang();

function readLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (LANGS.includes(saved)) return saved;
  } catch (error) {
    // อ่านค่าไม่ได้ ใช้ภาษาไทย
  }
  return "th";
}

function t(key, values) {
  const text = TEXT[key][LANGS.indexOf(currentLang)];
  return values ? text.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match) : text;
}

// ใส่ข้อความในหน้าเว็บตาม data-i18n (ข้อความ), -html, -label (aria-label), -title
function translatePage() {
  document.documentElement.lang = currentLang;
  document.getElementById("langCode").textContent = currentLang.toUpperCase();
  document.getElementById("langSelect").value = currentLang;

  document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll("[data-i18n-html]").forEach((el) => (el.innerHTML = t(el.dataset.i18nHtml)));
  document.querySelectorAll("[data-i18n-label]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nLabel)));
  document.querySelectorAll("[data-i18n-title]").forEach((el) => (el.title = t(el.dataset.i18nTitle)));
}
