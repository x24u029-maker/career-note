export const stages = ['応募前', '応募済み', '説明会', '書類選考', '一次面接', '二次面接', '最終面接', '結果待ち', '内定', '不合格', '辞退'];
export const eventTypes = ['説明会', '書類提出', '面接', '選考結果', 'その他'];
export const colors = ['mint', 'peach', 'lavender', 'blue', 'gold'];
export const isClosed = (stage) => ['内定', '不合格', '辞退'].includes(stage);

export function localDate(offset = 0, base = new Date()) {
  const date = new Date(base);
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export function displayDate(value, options = {}) {
  if (!value) return '日時未定';
  const date = new Date(value + 'T12:00:00');
  if (Number.isNaN(date.getTime())) return '日時未定';
  return new Intl.DateTimeFormat('ja-JP', { month: 'long', day: 'numeric', weekday: 'short', ...options }).format(date);
}
export function relativeDay(value, today = localDate()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '') || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return '';
  const day = Date.parse(value + 'T00:00:00Z');
  const base = Date.parse(today + 'T00:00:00Z');
  if (!Number.isFinite(day) || !Number.isFinite(base)) return '';
  const difference = (day - base) / 86400000;
  if (difference === 0) return '今日';
  if (difference === 1) return '明日';
  if (difference === -1) return '昨日';
  return difference > 0 ? `${difference}日後` : `${-difference}日前`;
}
export function emptyWorkspace() { return { companies: [], events: [], notes: [], reviews: [] }; }
export function demoWorkspace() {
  const rows = [
    ['株式会社アトラス', 'IT・ソフトウェア', '二次面接', 'A'],
    ['ネクストデザイン株式会社', 'デザイン', '書類選考', 'N'],
    ['株式会社リーフテック', '情報通信', '一次面接', 'L'],
    ['グローバルリンク株式会社', '商社', '結果待ち', 'G'],
    ['株式会社ノーススター', 'コンサルティング', '説明会', 'N'],
    ['株式会社オリーブ', 'メーカー', '一次面接', 'O'],
  ];
  const companies = rows.map(([name, industry, stage, short], i) => ({
    id: 'demo-c' + i, name, industry, stage, short, color: colors[i % colors.length], website: '', memo: '',
  }));
  const events = [
    [0, '面接', '二次面接', 1], [1, '書類提出', '書類提出期限', 3],
    [2, '面接', '一次面接', 5], [4, '説明会', '会社説明会', 7],
    [3, '選考結果', '選考結果待ち', -2],
  ].map(([company, type, title, offset], i) => ({
    id: 'demo-e' + i, companyId: companies[company].id, type, title, date: localDate(offset),
    time: '', result: '', action: '', memo: '', source: '手動入力',
  }));
  return { companies, events, notes: [], reviews: [{
    id: 'demo-review', companyId: companies[2].id, type: '説明会', title: '会社説明会のご案内',
    date: '', time: '', result: '', action: '', memo: '', status: 'pending', mailUrl: '', messageId: '',
  }] };
}
export function loadWorkspace(storage, mode) {
  const raw = storage.getItem('career-note-v1-' + mode);
  if (!raw) return mode === 'demo' ? demoWorkspace() : emptyWorkspace();
  const data = JSON.parse(raw);
  if (!Array.isArray(data.companies) || !Array.isArray(data.events)) throw new Error('保存データを読み込めませんでした。');
  return { ...data, notes: Array.isArray(data.notes) ? data.notes : [],
    reviews: Array.isArray(data.reviews) ? data.reviews : mode === 'demo' ? demoWorkspace().reviews : [] };
}
export function saveWorkspace(storage, mode, data) {
  storage.setItem('career-note-v1-' + mode, JSON.stringify(data));
}
export function upcomingEvents(events, today = localDate()) {
  return events.filter(e => e.date >= today).sort((a,b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
}

export const actionStatuses = ['未対応', '完了'];
// Events saved before this field existed count as not done.
export function pendingActions(events) {
  return events.filter(e => (e.action?.trim() || e.actionDue) && e.actionStatus !== '完了')
    .sort((a, b) => (a.actionDue || '9999').localeCompare(b.actionDue || '9999'));
}
export function dueState(due, today = localDate()) {
  if (!due) return 'none';
  return due < today ? 'overdue' : due === today ? 'today' : 'upcoming';
}
export function waitingCompanies(companies) {
  return companies.filter(c => c.stage === '結果待ち');
}

// Exclusion keeps the company and its history available for later review.
export const isExcluded = company => company?.isExcluded === true;
export function filterCompanies(companies, scope = 'regular') {
  return companies.filter(c => scope === 'all' || (scope === 'excluded' ? isExcluded(c) : !isExcluded(c)));
}
