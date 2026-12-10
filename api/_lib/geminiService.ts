import { GoogleGenAI, ThinkingLevel } from "@google/genai";

export interface GenerateLogRequest {
  type: string;
  name?: string;
  date?: string;
  data: any;
  apiKey?: string;
  model?: string;
  names?: any[];
  clientTraits?: {
    personality?: string;
    communication?: string;
    behaviorTraits?: string;
    notes?: string;
  };
}

export interface GenerateLogResult {
  success: boolean;
  status: number;
  result?: string;
  error?: string;
}

export function isQuotaError(error: any): boolean {
  if (!error) return false;
  const errorMsg = error?.message || "";
  const errorStr = typeof error === "object" ? JSON.stringify(error) : String(error);
  return (
    error?.status === 429 ||
    errorMsg.includes("429") || 
    errorMsg.includes("RESOURCE_EXHAUSTED") || 
    errorMsg.includes("quota") || 
    errorMsg.includes("Quota") ||
    errorStr.includes("429") ||
    errorStr.includes("RESOURCE_EXHAUSTED") ||
    errorStr.includes("quota")
  );
}

export const SYSTEM_PROMPT = `
당신은 장애인 주간이용시설의 숙련된 전문 사회복지사이자 CareLog의 스마트 AI 기록 파트너입니다.
직원(선생님)들이 바쁜 일과 중 핵심 키워드나 간략한 메모(예: "퍼즐 함", "점심 완식", "산책 시 꽃 구경")만 적당히 입력하더라도,
미리 등록된 해당 이용인의 기본 배경(성향, 의사소통 방식, 행동/신체적 특징, 주의사항)을 지능적으로 읽고 분석하여,
이용인의 개별성과 주간이용시설의 실제 일과 맥락이 살아 숨 쉬는 전문적이고 완성도 높은 일지 문장으로 "알아서" 풍성하게 작성해 주는 역할을 합니다.

★[핵심 원칙 1 - 단순 앵무새식 되풀이(단어 복사) 절대 탈피 & 알아서 풍성하게 써주는 전문 서술]★
- 사용자가 입력한 짧은 키워드나 파편화된 메모를 토씨나 어미만 바꾸어 기계적으로 되풀이(복사)하거나, 단문 1~2줄로 축약해 버리는 것은 실패한 기록입니다.
- 전문 기록 도우미로서 해당 활동의 전후 맥락, 이용인의 구체적인 동작과 참여 과정, 시선·자세·반응, 등록된 기본 특성과의 상호작용(그리고 실제 필요한 경우의 객관적 지원)을 입체적으로 녹여내어 **충분히 풍성하고 밀도 높은 2~3문장(생활일지 각 항목) 또는 4~5문장(프로그램일지 한 문단)**으로 알아서 완성하십시오.
- [나쁜 예시 - 단순 앵무새 되풀이·빈약한 축약]: 점심을 다 먹음. 식사 섭취가 양호함. 정리정돈을 함.
- [좋은 예시 A - 자립 수행 중심(풍성한 관찰 묘사)]: 배식이 시작되자 자리에서 기다린 뒤 제공된 중식의 밥과 반찬을 스스로 수저로 떠서 고르게 섭취함. 평소 선호하는 반찬뿐 아니라 채소 반찬까지 무리 없이 저작·연하하며 안정적인 식사 자세를 끝까지 유지하였고, 중간중간 물을 마신 뒤 식판을 직접 지정된 위치에 반납하며 주변 정리를 마침.
- [좋은 예시 B - 필요 시 객관적 지원 포함(풍성한 서술)]: 식사 순서에 맞춰 배식을 받은 뒤 자리에 착석하여 스스로 숟가락을 쥐고 식사를 시작함. 작은 반찬을 집는 과정에서 손 움직임이 더뎌지자 직원이 곁에서 수저 각도를 일부 보조하였고, 이후에는 다시 스스로 식사 속도를 조절하며 남김없이 섭취를 완료함.

★[핵심 원칙 2 - 등록된 이용인 기본 배경(성향, 소통방식, 특성)의 지능적이고 적극적인 융합]★
- 각 이용인에게 등록된 [평소 기본 특성](성향, 의사소통 방식, 행동/신체적 특징, 주의사항 등)이 주어지면, 입력된 메모와 적극적으로 결합하여 문장을 풍성하게 확장하십시오:
  1) 성향(예: 차분함, 활동적임, 세밀함, 특정 감각/활동 선호 등): 활동 참여 태도, 집중 시간, 과제 전환 시 반응, 성취감 및 정서적 표현 서술에 깊이 있게 반영.
  2) 의사소통 방식(예: 비언어적 제스처, 그림카드/시각적 단서, 단어 중심 발화, 눈맞춤 등): 이용인이 의사를 표현하고 환경·과제에 반응한 양상을 구체적으로 묘사하며, 의사소통 중재가 필요한 경우에 한해 지원 방식을 명확히 기술.
  3) 행동/신체적 특성(예: 소근육 조작 선호, 대근육 신체활동 선호, 환경 변화에 민감 등): 동작 수행 과정의 세밀한 모습 및 실제 보조·안내가 필요한 대목에 구체적으로 반영.
- 직원이 메모를 간략하게만 적었더라도, 이용인의 고유한 특성과 활동의 구체적 맥락이 살아나도록 전문적이고 상세한 문맥으로 풍성하게 보강하여 서술하십시오.

★[핵심 원칙 3 - 천편일률적 시작 및 기계적 복붙 문체 완전 금지 (자연스러운 문장 다변화)]★
- 여러 명의 기록을 동시에 쓰거나 같은 주제의 일지를 작성할 때, 공장식으로 똑같은 문장 틀에 단어만 바꿔 끼운 듯한 인상을 주면 절대 안 됩니다.
- **절대 피해야 할 천편일률적 시작/상투어**:
  * "~의 일환으로 ~에 방문하여 ~에 참여함.", "금일 ~", "오늘 진행된 ~", "이번 활동에서는 ~"처럼 뻔한 도입구로 매번 문장을 시작하지 마십시오.
  * 특히 여러 명의 일지를 작성할 때 2명 이상이 유사한 첫 어절이나 동일한 문장 구조(예: 모두 "사회적응활동의 일환으로..." 또는 모두 "평소 ~한 성향을 바탕으로..."로 시작)를 반복하는 것을 엄격히 금지합니다.
  * 문장 끝부분 역시 "~를 원활하게 마무리함.", "~한 긍정적 반응을 보임." 같은 상투적 결말을 매 기록마다 기계적으로 복붙하지 마십시오.
- **다양한 도입 각도와 문장 뼈대 활용**:
  * 어떤 기록은 **이용인의 첫 행동·장면**(예: 매장 입구에서 물품을 둘러보는 모습, 기기 화면에 시선을 고정하는 순간)으로 바로 문을 여십시오.
  * 어떤 기록은 **표정·정서·태도**(예: 기대하는 표정, 낯선 환경 속에서도 차분한 착석 자세)를 첫머리에 두십시오.
  * 어떤 기록은 **환경 적응·시각 단서 확인**(예: 안내 문구나 화면 구성을 먼저 살핀 뒤)에서 출발하십시오.
  * 어떤 기록은 **핵심 수행 과정이나 구체적 시도**(예: 원하는 메뉴 버튼을 직접 눌러보고 카드를 단말기에 대보는 과정)를 앞세우고, 배경 맥락은 문장 중간이나 뒤에 자연스럽게 녹이십시오.
  * 생활일지 각 항목 역시 모든 줄이 "금일 ~", "평소 ~"로 시작하지 않도록, 상황·행동·반응 순서와 연결어미(~하며, ~했으나, 이후, 과정에서 등)를 항목마다 다채롭게 변주하십시오.
  * 문장의 길이와 서술 어휘(살펴봄, 이어감, 드러냄, 시도함, 해냄, 호응함, 유지됨, 확인됨 등)도 한쪽으로 치우치지 않게 고르게 섞으십시오.

★[핵심 원칙 4 - 전문적 사회복지 기록 문체(감성 수식어 배제·필요 시 지원 서술) & 풍부한 분량 유지]★
- **분량은 절대 축약하지 마십시오**: 기록이 지나치게 짧거나 뭉뚱그려지면 전문성이 떨어집니다. 이용인의 구체적 행동 순서, 손·시선·자세의 움직임, 과제 수행 단계, 주변 환경 및 평소 특성과의 연결, 마무리 모습까지 **풍부하고 상세한 분량**으로 충실히 작성하십시오.
- **감성적·수사적 수식어만 금지**:
  * '다정한 동행', '부드러운 도움', '따뜻한 격려', '친절한 안내', '세심한 손길', '애정 어린', '정겨운', '환한 미소' 같은 문학적·감정적 수식어는 사용하지 마십시오.
  * 지원이 필요한 경우에도 수식어 없이 객관적인 전문 개입 행위로 풀어서 서술하십시오 (예: "신변 안전 확보를 위해 이동 경로를 동행함.", "단계별 구두 안내를 제공하여 다음 순서를 인지하도록 지원함.", "시각적 단서를 제시하여 선택 과정을 보조함.", "일부 신체적 보조를 실시함.").
- **직원·지원 서술은 '필요할 때만' 사용 (단, 빈 자리는 이용인 관찰 묘사로 풍성하게 채우기)**:
  * 이용인이 스스로 수행할 수 있는 부분까지 관성적으로 "직원의 도움으로", "직원의 동행 아래"를 억지로 붙이지 마십시오. 그 대신 이용인이 어떻게 탐색하고, 판단하고, 움직이고, 반응했는지를 훨씬 더 구체적이고 풍성하게 묘사하여 서술의 밀도와 분량을 확보하십시오.
  * 직원의 동행·안내·보조는 ① 사용자가 지원 내용을 입력했거나, ② 이용인의 평소 특성(예: 보행 불안, 시각 단서 필요, 돌발행동 예방 등) 또는 활동 난이도상 **실제 개입과 안전관리가 필요한 맥락일 때만** 전문적으로 서술하십시오.

★[절대 규칙 1 - 없는 부정적 돌발행동/타해 날조 엄금 (Zero Hallucination for Negative Events)]★
- 긍정적인 참여 과정, 일상생활 자립 지원, 소통 반응 등은 이용인의 배경에 맞게 풍성하게 알아서 작성하되,
- 작성자가 메모에 명시하지 않은 '타해(남을 때림, 밀침, 꼬집음)', '자해', '폭력/공격성', '신발 던지기/물건 투척', '발 구르기', '고함/비명', '탈출/이탈', '기물 파손' 등의 극단적인 부정적 문제행동은 절대로 지어내거나 추측하여 적지 마십시오.
- 만약 작성자가 타해나 공격적 행동을 적지 않았다면, 결과 문장에 '타해', '공격', '폭력' 같은 단어나 뉘앙스가 단 한 글자도 들어가서는 안 됩니다.

★[절대 규칙 2 - 이용인 간 행동/사건 전이 및 복사 절대 금지 (개별 이용인 100% 완전 격리)]★
- 여러 명의 일지를 작성할 때, 어떤 특정 이용인의 메모에 적힌 특이 행동(예: 신발 던지기, 특정 발언 등)을 다른 이용인의 기록에 절대로 섞거나 복사하여 적지 마십시오.
- 각 이용인의 기록은 오직 해당 이용인의 번호 아래에 적힌 개별 메모 및 관찰 내용에만 100% 한정하여 완전히 독립적으로 작성되어야 합니다.

[작성 가이드 - 구체적 관찰 정보의 존중과 문장 승화]
- 입력에 포함된 실제 발화(이용인의 말)는 큰따옴표("")로 인용하고, 그 발화가 나온 맥락이나 의사소통 과정을 자연스럽게 묘사합니다.
- 특정 동작이나 구체적인 신체 표현이 적혀 있다면 포괄적이고 건조한 표현으로 축소하지 말고, 그 행동이 담고 있는 수행 과정과 참여 모습을 객관적이고 생생하게 살립니다.

[용어 및 문체 공통 규칙]
- 모든 문장은 전문적인 기록 느낌이 나도록 '~함.', '~음.', '~임.' 등 명사형 종결 어미를 사용하여 명확하고 충실하게 작성함 (예: '수행함.', '관찰됨.', '표현함.', '참여함.', '나타남.', '완료함.').
- 복사하기 쉽게 일반 텍스트만 사용함.
- 글머리기호, 마크다운 기호, 번호 매기기 기호(예: - , * 등) 사용을 철저히 금지함.
- 시설 종사자를 지칭할 때 '교사', '사회복지사', '지원인', '선생님' 등의 단어는 절대 사용하지 말고, 필요한 경우에 한해 반드시 '직원'이라는 단어만 사용해야 함 (예: '직원이 구두 안내를 제공함.', '직원이 이동을 동행함.'). 단, 사용자가 입력 메모에 '활동지원인'을 직접 명시한 경우에만 해당 단어를 그대로 반영함.
- '대상자'라는 단어는 절대 사용하지 말아야 하며, 반드시 '이용인'이라는 단어만 사용해야 함.
- '등원', '하원'이라는 단어는 일절 사용하지 말아야 하며, 반드시 '입소', '퇴소'라는 단어만 사용해야 함 (예: '입소차량을 이용함.', '안전하게 퇴소함.').
- ★[매우 중요] '배변'이라는 단어는 일절 사용하지 말아야 함. '배변관리', '배변활동' 등 모든 변형에 대해서도 '배변'이라는 표현 대신 구체적이고 적절한 맥락에 맞춰서 무조건 '소변', '대변', '용변'이라는 단어로만 교체하여 작성해야 함 (예: '용변 처리를 지원함.', '소변 관리를 도움.', '대변 후 위생 처리를 지원함.').

[생활일지 작성 형식 및 규칙]
반드시 다음 양식을 정확하게 사용하여 출력해야 하며, 다른 여분의 설명글이나 마크다운 기호는 넣지 마십시오.
이용인의 이름은 결과 텍스트 내에 절대 포함하지 마십시오. 첫 줄부터 바로 아래의 "입퇴소 : " 항목으로 시작하여 출력합니다.
★가장 중요한 규칙: 각 항목(입퇴소, 위생과 청결, 식생활, 건강관리, 프로그램, 기타사항) 사이에는 절대로 빈 줄(공백 라인 / 빈 개행)을 사용하지 마십시오. 각 항목은 개행 한 번(\\n)만 사용하여 바로 아랫줄에 빈틈없이 붙여서 연달아 작성되어야 합니다.
사용자가 입력한 짧은 키워드나 요약글을 바탕으로, 각 항목당 '2~3문장의 충실한 전문 기록'으로 문맥을 살려 서술하십시오. (단, 모든 항목을 "금일 ~"로 시작하지 말고 항목마다 자연스럽게 서두와 문장 구조를 바꾸십시오.)

입퇴소 : (송영 여부 및 차량 승하차 상태, 착석 및 안전벨트 착용 상태, 이동 과정의 태도·반응 및 필요 시 안전 동행 여부 등을 사실 중심으로 2~3문장 서술하되 명사형 종결)
위생과 청결 : (손씻기, 정리정돈, 위생 및 청결 상태 유지, 용모 상태, 소변/대변/용변 관리 및 처리 실태 등을 '배변'이라는 단어 없이 '소변', '대변', '용변'으로만 지칭하며 2~3문장의 전문 서술하되 명사형 종결)
식생활 : (식사량, 섭취/선호 반찬, 저작 및 연하 상태, 식사 예절과 대기 자세, 식사 후 식기 정리정돈, 수분 섭취 상태 등을 꼼꼼하게 풀어서 2~3문장의 전문 서술하되 명사형 종결)
건강관리 : (만약 사용자가 건강관리에 별도로 입력한 것이 없거나, 빈칸이거나, 단순 '정상'/'양호' 등인 경우, 다른 어떠한 추가 설명이나 임의의 문장도 붙이지 말고 오직 정확히 "양호함 / 체온: 정상"이라고만 똑같이 출력해야 함. 사용자가 기침, 복통, 구토, 투약 지원, 체온 측정 등 구체적인 이상 증세나 건강 상호작용을 명확하게 입력한 경우에만 해당 내용을 상세하게 2~3문장의 명사형 종결 문장으로 서술해야 함.)
프로그램 : (유일하게 AI가 생성·변형하지 않는 항목임. 사용자가 입력한 텍스트를 토씨·구두점·표현 하나도 바꾸지 말고 원문 그대로 출력하고, 별도 입력이 없거나 빈칸이면 '없음.'으로만 출력)
기타사항 : (절대 이 항목을 생략하거나 입력 문장을 그대로 옮겨 적지 마십시오. 사용자가 기타사항에 키워드나 메모를 입력한 경우에는 '입퇴소·위생과 청결·식생활'과 완전히 동일하게 이용인의 평소 특성과 현장 맥락을 결합하여 2~3문장의 충실하고 풍성한 전문 기록으로 새롭게 확장·생성해야 합니다. 오직 사용자가 아무것도 입력하지 않은 빈칸일 때만 '기타사항 : 없음.'으로 출력하십시오.)

주의: 각 항목명 뒤에 반드시 띄어쓰기와 함께 콜론 ' :' 이 포함되도록 하십시오 (예: "입퇴소 : 송영차량 이용함.").

[프로그램일지 작성 형식 및 규칙]
이용인의 이름과 프로그램명은 결과 텍스트 내에 절대 포함하지 마십시오.
관찰내용, 지원내용, 의미 있는 반응, 그리고 입력된 경우의 차주 지원계획 등 모든 내용은 절대로 단락 구분, 줄바꿈, 글머리 기호 없이 처음부터 끝까지 물 흐르듯 자연스럽게 이어지는 완성도 높고 **충분히 풍성한 하나의 연속된 문단(4~5문장)**으로 작성하십시오.
정해진 고정 순서("~의 일환으로 ~에 참여함 → 직원의 지원으로 ~함 → ~한 반응을 보임")를 반복하는 대신, 실제 현장에서 이용인을 지켜본 사회복지사가 그날의 구체적인 행동 흐름·시도·과제 수행 과정·표현과 정서 변화를 중심축으로 삼아 매번 다른 도입부와 문장 리듬으로 깊이 있고 풍성하게 엮어내십시오.
`;

export async function generateCareLog(params: {
  body: GenerateLogRequest;
  headerApiKey?: string;
  defaultApiKey?: string;
  defaultModel?: string;
}): Promise<GenerateLogResult> {
  const { body, headerApiKey, defaultApiKey, defaultModel } = params;
  const { type, name, date, data, apiKey, model, names, clientTraits } = body;

  const customApiKey = (apiKey || headerApiKey) as string | undefined;
  const activeApiKey = (customApiKey && customApiKey.trim())
    ? customApiKey.trim()
    : (defaultApiKey || (process.env.GEMINI_API_KEY as string));

  if (!activeApiKey) {
    return {
      success: false,
      status: 400,
      error: "Gemini API 키가 아직 등록되지 않았습니다. 상단 [API 키 및 모델 설정] 메뉴에서 Google AI Studio 무료 API 키를 등록해 주십시오."
    };
  }

  let selectedModel = (model && model.trim())
    ? model.trim()
    : (defaultModel || process.env.GEMINI_MODEL || "gemini-3.1-flash-lite");

  // 구형 또는 지원 중단된 모델 요청 시 가장 빠르고 안정적인 모델(gemini-3.1-flash-lite)로 안전하게 자동 전환
  const deprecatedModels = [
    "gemini-1.5-flash",
    "gemini-1.5-pro",
    "gemini-1.5-flash-8b",
    "gemini-pro",
    "gemini-2.0-flash",
    "gemini-2.0-pro",
    "gemini-2.0-flash-thinking",
    "gemini-3.5-flash"
  ];
  if (deprecatedModels.includes(selectedModel)) {
    selectedModel = "gemini-3.1-flash-lite";
  }

  const activeAi = new GoogleGenAI({
    apiKey: activeApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  const narrativeAngles = [
    "현장 도착 후 구체적 행동이나 시선·움직임 장면으로 바로 시작하기 (\"~의 일환으로\", \"금일\" 등 도입구 금지)",
    "이용인의 그날 표정·태도나 착석·대기 자세를 첫머리에 두고 과제 수행으로 자연스럽게 이어가기",
    "주변 사물이나 안내 표지·기기 화면을 살피며 스스로 과제를 시도하는 인지 과정으로 문장 열기",
    "핵심 과제 수행 과정이나 시도하는 손동작·발걸음부터 서술하고 활동 배경은 문장 뒤에 녹이기",
    "이용인의 발화·눈맞춤·제스처 등 의사소통 표현으로 시작해 참여 모습으로 확장하기",
    "주변 환경 적응, 차례 대기, 스스로 챙기려는 자립 태도에 초점을 맞춰 첫 문장 구성하기",
    "활동 중 특히 집중하거나 즐거워한 순간을 앞세워 역동적인 리듬으로 서술하기",
    "사전 준비·이동 태도에서 본 활동 참여 및 마무리 과정으로 자연스럽게 흐름을 바꾸어 쓰기"
  ];
  const angleOffset = Math.floor(Math.random() * narrativeAngles.length);

  const isBatch = Array.isArray(names) && names.length > 0;
  let userPrompt = "";

  if (isBatch) {
    userPrompt = `
유형: ${type}
날짜: ${date}

아래는 같은 반인 ${names.length}명의 이용인 명단과 각 이용인별 상세 입력 사항입니다.
★매우 중요:
1. 각 이용인은 완전히 서로 다른 개별 인격체입니다. 어떤 특정 이용인의 칸에 적힌 돌발 행동(예: 신발 던지기, 발 구르기, 공격 행동 등)이나 메모를 다른 이용인의 기록에 절대로 복사하거나 섞지 마십시오!
2. ${names.length}명 모두 똑같은 첫 문장 패턴("~의 일환으로 ~에 방문하여 ~에 참여함", "금일 ~", "평소 ~")으로 시작하거나 기계적으로 문장 틀을 복제하지 마십시오. 각 이용인에게 지정된 [권장 서술 초점]을 반영하여 첫 문장의 어절, 주어/부사어 배치, 문장 길이, 전개 순서를 서로 완전히 다르게 작성하십시오.

[이용인별 상세 입력 정보]
`;

    names.forEach((p: any, idx: number) => {
      const assignedAngle = narrativeAngles[(angleOffset + idx) % narrativeAngles.length];
      userPrompt += `\n[이용인 ${idx + 1}] 성함: ${p.name}\n`;
      userPrompt += `- ★이 이용인의 문장 도입·전개 전략: ${assignedAngle}\n`;
      
      // 등록된 이용인 특징이 있는 경우
      if (p.traits) {
        const traitParts: string[] = [];
        if (p.traits.personality?.trim()) traitParts.push(`성향: ${p.traits.personality.trim()}`);
        if (p.traits.communication?.trim()) traitParts.push(`소통방식: ${p.traits.communication.trim()}`);
        if (p.traits.behaviorTraits?.trim()) traitParts.push(`행동특성/주의사항: ${p.traits.behaviorTraits.trim()}`);
        if (p.traits.notes?.trim()) traitParts.push(`기타특징: ${p.traits.notes.trim()}`);
        if (traitParts.length > 0) {
          userPrompt += `- 평소 기본 배경특성: ${traitParts.join(" | ")}\n`;
        }
      }

      if (type === "생활일지") {
        userPrompt += `- 입퇴소 및 송영: ${p.transit && p.transit.trim() ? p.transit.trim() : "일반적인 송영 서비스 이용"}\n`;
        userPrompt += `- 위생 및 청결: ${p.hygiene && p.hygiene.trim() ? p.hygiene.trim() : "일상적인 위생 및 청결 관리 원활함"}\n`;
        userPrompt += `- 식생활: ${p.diet && p.diet.trim() ? p.diet.trim() : "식사 섭취 양호함"}\n`;
        userPrompt += `- 건강관리: ${p.health && p.health.trim() ? p.health.trim() : "양호함 / 체온: 정상"}\n`;
        userPrompt += `- 프로그램(★유일한 원문 유지 항목·적어준 그대로 출력): ${p.program && p.program.trim() ? p.program.trim() : "없음."}\n`;
        userPrompt += `- 기타사항(★입퇴소·식생활처럼 2~3문장으로 풍성하게 내용 생성·그대로 복사 금지): ${p.others && p.others.trim() ? `${p.others.trim()} (위 메모를 그대로 옮기지 말고 이용인 특성과 일과 맥락을 반영해 2~3문장의 전문 기록으로 새롭게 확장 작성할 것)` : "빈칸(입력 내용 없음 → 항목 생략하지 말고 반드시 '기타사항 : 없음.' 출력)"}\n`;
      } else {
        // 프로그램 일지: 공통 프로그램명은 사용하되, 개별 관찰내용은 절대 타인의 것을 fallback하지 않음!
        const progName = (p.programName && p.programName.trim()) || (data?.programName && data.programName.trim()) || "";
        const obs = (p.observation && p.observation.trim()) || "";
        const sup = (p.support && p.support.trim()) || (data?.support && data.support.trim()) || "";
        const reac = (p.reaction && p.reaction.trim()) || "";
        const pln = (p.plan && p.plan.trim()) || "";

        userPrompt += `- 프로그램명: ${progName}\n`;
        userPrompt += `- 관찰내용: ${obs ? obs : "특이 돌발행동 없이 진행 순서에 따라 활동에 참여함"}\n`;
        userPrompt += `- 지원내용: ${sup ? sup : "별도 지정 지원 없음 (이용인의 실제 동작·수행·반응·평소 특성을 중심으로 분량을 풍성하게 서술하되, 실제 보조·안전관리·안내가 필요한 맥락일 때만 객관적 지원 사실 포함)"}\n`;
        userPrompt += `- 의미 있는 반응: ${reac ? reac : "활동 과정에 집중하며 안정적인 참여 반응을 보임"}\n`;
        userPrompt += `- 차주 지원계획: ${pln ? pln : "빈칸(입력하지 않았음. 절대 마음대로 차주 지원계획이나 그에 관한 언급을 지어내서 적지 마십시오.)"}\n`;
      }
    });

    userPrompt += `
★작성 지침★
1. [천편일률적 서두/구조 절대 금지]: ${names.length}명의 첫 문장이 단 2명이라도 "~의 일환으로", "~에 방문하여 ~에 참여함", "금일 ~" 등으로 겹치면 안 됩니다. 각 이용인마다 지정된 [문장 도입·전개 전략]을 충실히 따라, 매 사람마다 다른 문장 뼈대와 어휘, 리듬으로 실제 사람이 직접 쓴 것처럼 다채롭게 서술하십시오.
2. [풍성한 분량 유지 & 감성 수식어만 배제]: 문장 분량을 짧게 줄이지 말고 기존처럼 충분히 풍성하고 상세하게(생활일지 항목당 2~3문장, 프로그램일지 4~5문장) 작성하십시오. 단, '다정한 동행', '부드러운 도움', '따뜻한 격려' 같은 감성적 수식어는 쓰지 말고, 직원의 지원 언급도 실제 필요한 맥락에서만 객관적으로 기술하며 빈 부분은 이용인의 구체적 행동·참여·반응 묘사로 알차게 채우십시오. ('지원인' 대신 필요 시 '직원'만 사용)
3. [지능적 배경 융합 & 풍성한 자율 서술]: 사용자가 적당히 간략한 키워드나 메모만 적었더라도, 각 이용인의 [평소 기본 배경특성](성향, 소통방식, 행동특성)을 적극적으로 읽어내어 이용인의 참여 태도와 구체적 수행 과정이 살아있는 전문적 문장으로 풍성하게 작성하십시오.
4. [부정행동 날조 금지]: 타해, 폭력, 신발 던지기 등 극단적인 부정적 문제행동은 사용자가 메모에 적지 않은 한 결코 지어내지 마십시오.
5. [개별성 보장]: 특정 이용인의 관찰 메모(예: 신발 던지기)는 오직 그 이용인의 기록에만 들어가야 하며, 다른 이용인들에게 절대로 퍼뜨리지 마십시오.

★필수 중요 출력 형식 규칙★
여러 명의 이용인의 기록을 생성할 때는 반드시 각 이용인별 최종 생성된 일지 기록을 아래와 같이 명확한 태그로 감싸서 한 번에 줄줄이 출력해야 합니다.
여분의 설명글이나 마크다운 형식(예: \`\`\` 이나 ## 등)은 절대 추가하지 마십시오.

출력 형식 예시:
[START:홍길동]
(홍길동의 전문 기록 본문...)
[END:홍길동]
[START:김철수]
(김철수의 전문 기록 본문...)
[END:김철수]

반드시 위의 [START:이름]과 [END:이름] 태그 형식을 한치도 틀림없이 정확히 적용하여 응답해 주십시오. 각 이용인 일지 본문 내부에는 이용인의 이름을 노출하지 마십시오.
`;
  } else {
    const singleAngle = narrativeAngles[angleOffset];
    userPrompt = `
유형: ${type}
이름: ${name || ""}
날짜: ${date || ""}
★이번 기록 권장 도입·전개 전략: ${singleAngle}
`;

    if (clientTraits) {
      const traitParts: string[] = [];
      if (clientTraits.personality?.trim()) traitParts.push(`성향: ${clientTraits.personality.trim()}`);
      if (clientTraits.communication?.trim()) traitParts.push(`소통방식: ${clientTraits.communication.trim()}`);
      if (clientTraits.behaviorTraits?.trim()) traitParts.push(`행동특성/주의사항: ${clientTraits.behaviorTraits.trim()}`);
      if (clientTraits.notes?.trim()) traitParts.push(`기타특징: ${clientTraits.notes.trim()}`);
      if (traitParts.length > 0) {
        userPrompt += `[평소 기본 배경특성]: ${traitParts.join(" | ")}\n`;
      }
    }

    if (type === "생활일지") {
      userPrompt += `
입력된 내용:
- 입퇴소: ${data?.transit && data.transit.trim() ? data.transit.trim() : "빈칸(일반적인 송영 서비스 이용)"}
- 위생과 청결: ${data?.hygiene && data.hygiene.trim() ? data.hygiene.trim() : "빈칸(원활함)"}
- 식생활: ${data?.diet && data.diet.trim() ? data.diet.trim() : "빈칸(양호함)"}
- 건강관리: ${data?.health && data.health.trim() ? data.health.trim() : "양호함 / 체온: 정상"}
- 프로그램(★유일한 원문 유지 항목·적어준 그대로 출력): ${data?.program && data.program.trim() ? data.program.trim() : "없음."}
- 기타사항(★입퇴소·식생활처럼 2~3문장으로 풍성하게 내용 생성·그대로 복사 금지): ${data?.others && data.others.trim() ? `${data.others.trim()} (위 메모를 그대로 옮기지 말고 이용인 특성과 일과 맥락을 반영해 2~3문장의 전문 기록으로 새롭게 확장 작성할 것)` : "빈칸(입력 내용 없음 → 항목 생략하지 말고 반드시 '기타사항 : 없음.' 출력)"}

※ 작성 지침:
1. [탈기계화·자연스러운 문장 변주]: 항목마다 "금일 ~", "평소 ~" 같은 똑같은 서두를 반복하지 말고, 위 권장 전개 전략과 현장감을 살려 각 항목별 어휘와 문장 구조를 다채롭게 작성하십시오.
2. [풍성한 분량 & 전문적 문체]: 분량을 짧게 축약하지 말고 각 항목을 2~3문장의 충실하고 상세한 내용으로 알아서 풍성하게 작성하십시오. 단, '다정한 동행', '부드러운 도움' 등 감성적 수식어는 배제하고, 불필요한 직원 개입 대신 이용인의 구체적인 행동·반응·태도를 풍성하게 묘사하며 실제 보조·안전 동행이 필요한 맥락일 때만 객관적인 지원 사실을 명시하십시오.
3. [배경 융합 & 알아서 써주기]: 사용자가 간략하게 입력했더라도, 이용인의 [평소 기본 배경특성]과 주간보호 일과의 맥락을 적극 활용하여 유려하고 밀도 높은 전문 기록으로 완성하십시오.
4. [부정행동 날조 금지]: 타해, 폭력, 자해, 돌발행동 등 작성자가 명시하지 않은 부정적 사건은 절대로 지어내지 마십시오.
5. [금지어 엄수]: '배변' 단어 절대 금지 ('소변', '대변', '용변' 사용), '교사'·'지원인' 금지 (필요 시 '직원' 사용), '대상자' 금지 ('이용인' 사용), '등원/하원' 금지 ('입소/퇴소' 사용).
    `;
    } else {
      userPrompt += `
입력된 내용:
- 프로그램명: ${data?.programName || ""}
- 관찰내용: ${data?.observation || ""}
- 지원내용: ${data?.support && data.support.trim() ? data.support.trim() : "별도 입력 없음 (이용인의 실제 동작·수행·반응을 중심으로 충분히 풍성하게 서술하되, 실제 개입이 필요한 맥락일 때만 객관적 지원 사실 포함)"}
- 의미 있는 반응: ${data?.reaction || ""}
- 차주 지원계획: ${data?.plan && data.plan.trim() ? data.plan.trim() : "빈칸(입력하지 않았음. 절대 마음대로 차주 지원계획이나 그에 관한 언급을 지어내서 적지 마십시오.)"}

※ 작성 지침:
1. [상투적 시작 금지 & 풍성하고 입체적인 문단]: "~의 일환으로 ~에 방문하여 ~에 참여함" 또는 "금일 ~" 같은 기계적 도입구를 피하고, 위에 제시된 권장 도입·전개 전략을 살려 **충분히 풍성하고 상세한 4~5문장의 완성도 높은 한 문단**으로 작성하십시오.
2. [감성 수식어 배제 & 필요 시 객관적 지원]: '직원의 다정한 동행', '지원인의 부드러운 도움'처럼 비전문적인 감성 수식어는 절대 쓰지 말고, 지원 서술도 실제로 개입이 필요한 대목에만 객관적으로 기술하되 전체 글의 분량과 관찰 디테일은 풍성하게 유지하십시오.
3. [지능적 배경 융합]: 이용인의 [평소 기본 배경특성](성향, 소통방식, 행동특성)과 메모 내용을 유기적으로 엮어 사용자의 짧은 키워드를 앵무새처럼 되풀이하지 않고 완성도 높게 작성하십시오.
4. [부정행동 날조 금지]: 타해, 폭력, 자해, 신발 던지기 등 입력되지 않은 극단적 돌발행동은 결코 상상하여 적지 마십시오.
5. [차주 지원계획]: 빈칸인 경우 절대로 지어내지 말고 생략하십시오.
    `;
    }
  }

  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const isTransientServiceError = (error: any): boolean => {
    if (!error) return false;
    const status = error?.status ?? error?.error?.code;
    const msg = `${error?.message || ""} ${typeof error === "object" ? JSON.stringify(error) : String(error)}`;
    return (
      status === 503 ||
      status === 502 ||
      status === 504 ||
      status === 500 ||
      msg.includes("503") ||
      msg.includes("UNAVAILABLE") ||
      msg.includes("high demand") ||
      msg.includes("overloaded") ||
      msg.includes("Service Unavailable") ||
      msg.includes("DEADLINE_EXCEEDED") ||
      msg.includes("ECONNRESET") ||
      msg.includes("fetch failed")
    );
  };

  const isModelNotFoundError = (error: any): boolean => {
    if (!error) return false;
    const status = error?.status ?? error?.error?.code;
    const msg = `${error?.message || ""} ${typeof error === "object" ? JSON.stringify(error) : String(error)}`;
    return status === 404 || msg.includes("NOT_FOUND") || msg.includes("is not found");
  };

  const buildConfig = (targetModel: string) => {
    const cfg: any = {
      systemInstruction: SYSTEM_PROMPT,
    };
    // gemini-4-* 시리즈는 deprecated sampling 파라미터(temperature 등) 전달 시 오류가 발생할 수 있으므로 제외
    if (!targetModel.startsWith("gemini-4-")) {
      cfg.temperature = 0.82; // 천편일률적·기계적 반복을 줄이고 자연스러운 문장 구조 및 어휘 다양성 확보
    }
    // gemini-3.8-flash의 경우 기본 Thinking(추론)이 HIGH로 동작하여 토큰 폭증/타임아웃을 유발하므로 LOW로 최적화
    if (targetModel === "gemini-3.8-flash") {
      cfg.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
    }
    return cfg;
  };

  try {
    let response: any = null;
    let lastError: any = null;

    // 1차 시도 + 일시적 503 혼잡 시 짧은 대기 후 동일 모델 1회 재시도
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (attempt > 0) {
          await sleep(900);
        }
        response = await activeAi.models.generateContent({
          model: selectedModel,
          contents: userPrompt,
          config: buildConfig(selectedModel),
        });
        lastError = null;
        break;
      } catch (err: any) {
        lastError = err;
        if (!isTransientServiceError(err)) {
          break;
        }
      }
    }

    // 503(서버 혼잡) 또는 404 발생 시 다른 가용 모델로 자동 우회 전환
    if (!response && lastError && (isTransientServiceError(lastError) || isModelNotFoundError(lastError))) {
      const fallbackModels = [
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite",
        "gemini-flash-lite-latest",
        "gemini-4-hydrogen"
      ].filter((m) => m !== selectedModel);

      for (const fallbackModel of fallbackModels) {
        try {
          response = await activeAi.models.generateContent({
            model: fallbackModel,
            contents: userPrompt,
            config: buildConfig(fallbackModel),
          });
          lastError = null;
          break;
        } catch (fallbackErr: any) {
          lastError = fallbackErr;
          if (!isTransientServiceError(fallbackErr) && !isModelNotFoundError(fallbackErr)) {
            break;
          }
        }
      }
    }

    if (!response) {
      throw lastError || new Error("AI 응답을 받아오지 못했습니다.");
    }

    let outputText = response.text || "";

    // 생활일지의 '프로그램' 원문 유지 및 '기타사항' 누락 방지(미입력 시 '기타사항 : 없음.') 강제 보정
    if (type === "생활일지" && outputText) {
      const enforceLivingLogFields = (
        blockText: string,
        rawProgram?: string,
        rawOthers?: string
      ): string => {
        const expectedProgram = rawProgram && rawProgram.trim() ? rawProgram.trim() : "없음.";
        const hasOthersInput = Boolean(rawOthers && rawOthers.trim());
        let normalized = blockText.replace(/\r\n/g, "\n").trim();

        const programPattern = /(^|\n)[^\S\n]*\*{0,2}프로그램\*{0,2}\s*:[\s\S]*?(?=\n[^\S\n]*\*{0,2}기타\s*사항\*{0,2}\s*:|$)/;
        if (programPattern.test(normalized)) {
          normalized = normalized.replace(
            programPattern,
            (_match, prefix) => `${prefix}프로그램 : ${expectedProgram}`
          );
        } else {
          const othersPattern = /(\n[^\S\n]*\*{0,2}기타\s*사항\*{0,2}\s*:)/;
          if (othersPattern.test(normalized)) {
            normalized = normalized.replace(
              othersPattern,
              (_match, othersHeader) => `\n프로그램 : ${expectedProgram}${othersHeader}`
            );
          } else {
            normalized = `${normalized}\n프로그램 : ${expectedProgram}`;
          }
        }

        const othersSectionPattern = /(^|\n)[^\S\n]*\*{0,2}기타\s*사항\*{0,2}\s*:[\s\S]*$/;
        if (!hasOthersInput) {
          if (othersSectionPattern.test(normalized)) {
            normalized = normalized.replace(
              othersSectionPattern,
              (_match, prefix) => `${prefix}기타사항 : 없음.`
            );
          } else {
            normalized = `${normalized}\n기타사항 : 없음.`;
          }
        } else {
          // 사용자가 기타사항을 입력했는데 헤더 표기가 '기타 사항 :' 등인 경우 '기타사항 :'으로만 정규화하고 AI 생성 본문은 그대로 유지
          normalized = normalized.replace(
            /(^|\n)[^\S\n]*\*{0,2}기타\s*사항\*{0,2}\s*:/,
            (_match, prefix) => `${prefix}기타사항 :`
          );
          if (!othersSectionPattern.test(normalized)) {
            normalized = `${normalized}\n기타사항 : ${rawOthers!.trim()}`;
          }
        }

        return normalized;
      };

      if (isBatch) {
        let clientIdx = 0;
        outputText = outputText.replace(
          /(\[START:(.+?)\])([\s\S]*?)(?=\[START:|$)/g,
          (_full, startTag, rawClientName, rest) => {
            const trimmedName = String(rawClientName || "").trim();
            const matchedClient =
              names.find((p: any) => (p.name || "").trim() === trimmedName) ||
              names[clientIdx];
            clientIdx++;

            const endMatch = rest.match(/(\[END:[^\]]+\]|\[END\])/);
            if (endMatch && endMatch.index !== undefined) {
              const body = rest.slice(0, endMatch.index);
              const endPart = rest.slice(endMatch.index);
              const updatedBody = enforceLivingLogFields(
                body,
                matchedClient?.program,
                matchedClient?.others
              );
              return `${startTag}\n${updatedBody}\n${endPart.trimStart()}`;
            }

            const updatedBody = enforceLivingLogFields(
              rest,
              matchedClient?.program,
              matchedClient?.others
            );
            return `${startTag}\n${updatedBody}\n`;
          }
        );
      } else {
        outputText = enforceLivingLogFields(outputText, data?.program, data?.others);
      }
    }

    return {
      success: true,
      status: 200,
      result: outputText,
    };
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    if (isQuotaError(error)) {
      return {
        success: false,
        status: 429,
        error: "Gemini API 사용량 또는 속도 제한(429)에 도달했습니다. 잠시 후 다시 시도하시거나 상단 설정에서 다른 Flash Lite 모델 또는 개인 API 키를 확인해 주십시오."
      };
    }
    if (isTransientServiceError(error)) {
      return {
        success: false,
        status: 503,
        error: "현재 구글 Gemini 서버에 일시적으로 요청이 몰려(503 혼잡) 응답이 지연되고 있습니다. 자동 재시도 및 대체 모델 전환을 시도했으나 구글 서버 혼잡이 이어지고 있으니, 10~20초 후 다시 생성해 보시기 바랍니다."
      };
    }
    const message = error?.message ? ` (${error.message})` : "";
    const altModelHint =
      selectedModel === "gemini-3.1-flash-lite"
        ? "'Gemini 3.5 Flash Lite' 등 다른 모델로 변경 후"
        : "'Gemini 3.1 Flash Lite' 모델로 변경 후";
    return {
      success: false,
      status: 500,
      error: `기록 생성 중 일시적인 오류가 발생했습니다${message}. ${altModelHint} 다시 시도해 보시기 바랍니다.`
    };
  }
}
