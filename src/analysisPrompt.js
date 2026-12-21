// Build the text supplied to the analysis model. No network calls are made here.
export function buildAnalysisPrompt({ subject = '', body = '', companies = [] }) {
  const names = companies.map(({ id, name }) => ({ id, name }));
  const input = { companies: names, subject, body };
  return [
    '就職活動のメールをイベント候補に整理してください。',
    '企業一覧に一致する場合だけ companyId を選び、不明なら空文字にしてください。',
    'type、title、date、time、actionDue、result、action、stage を抽出してください。',
    '日付は YYYY-MM-DD、時刻は HH:mm とし、不明な項目は空文字にしてください。',
    'SPI、適性検査、性格診断、アンケートの回答依頼は type を その他 とし、action に依頼文をそのまま引用してください。',
    '対応期限は actionDue と evidence.actionDue に記録してください。期限を確定できない場合は空文字にしてください。',
    '結果と次の対応は本文の語句をそのまま使ってください。',
    'evidence には企業名、種別、日付、時刻、期限、選考段階の根拠を本文からそのまま引用してください。',
    '内容が曖昧なら uncertain を true にしてください。参加など本人の判断が必要なら needsDecision を true にしてください。',
    '以下が解析対象です。',
    JSON.stringify(input),
  ].join('\n');
}
