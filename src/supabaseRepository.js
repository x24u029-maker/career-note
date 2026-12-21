// Maps the app's records to the companies and events tables in Supabase.
const companyColumns = 'id,name,url,info,status,is_excluded';
const eventColumns = 'id,company_id,event_type,title,starts_at,content,result,next_action,source,mail_url,gmail_message_id';
const prefix = 'career-note:v1:';

function unpack(text, fallback) {
  if (typeof text === 'string' && text.startsWith(prefix)) {
    try { return JSON.parse(text.slice(prefix.length)); } catch { /* Keep original text. */ }
  }
  return fallback(text || '');
}
function pack(value) { return prefix + JSON.stringify(value); }

function companyToRow(company) {
  return {
    id: company.id, name: company.name, url: company.website || '', is_excluded: company.isExcluded === true,
    info: pack({ industry: company.industry || '', memo: company.memo || '', color: company.color || '', short: company.short || '', recruitingUrl: company.recruitingUrl || '' }),
    status: company.stage === '応募前' ? '未応募' : company.stage,
  };
}
function companyFromRow(row) {
  const info = unpack(row.info, memo => ({ memo }));
  return {
    id: row.id, name: row.name, website: row.url || '', isExcluded: row.is_excluded === true,
    industry: info.industry || '', memo: info.memo || '', color: info.color || '', short: info.short || '',
    ...(info.recruitingUrl && { recruitingUrl: info.recruitingUrl }),
    stage: row.status === '未応募' ? '応募前' : row.status,
  };
}
function eventToRow(event) {
  const starts = event.date ? new Date(event.date + 'T' + (event.time || '12:00') + ':00') : null;
  if (starts && Number.isNaN(starts.getTime())) throw new Error('イベント日時が正しくありません。');
  const sources = { '手動入力': 'manual', 'メール手動取り込み': 'manual', Gmail: 'gmail', AI: 'ai' };
  return {
    id: event.id, company_id: event.companyId, event_type: event.type, title: event.title,
    starts_at: starts ? starts.toISOString() : null,
    content: pack({ memo: event.memo || '', hasTime: Boolean(event.time), actionDue: event.actionDue || '', actionStatus: event.actionStatus || '未対応' }),
    result: event.result || '', next_action: event.action || '', source: sources[event.source] || 'manual',
    mail_url: event.mailUrl || '', gmail_message_id: event.messageId || '',
  };
}
function eventFromRow(row) {
  const content = unpack(row.content, memo => ({ memo, hasTime: true }));
  const date = row.starts_at ? new Date(row.starts_at) : null;
  const pad = n => String(n).padStart(2, '0');
  const valid = date && !Number.isNaN(date.getTime());
  const sources = { manual: '手動入力', gmail: 'Gmail', ai: 'AI' };
  return {
    id: row.id, companyId: row.company_id, type: row.event_type, title: row.title || '',
    date: valid ? [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-') : '',
    time: valid && content.hasTime ? pad(date.getHours()) + ':' + pad(date.getMinutes()) : '',
    memo: content.memo || '', result: row.result || '', action: row.next_action || '',
    actionDue: content.actionDue || '', actionStatus: content.actionStatus || '未対応',
    source: sources[row.source] || row.source, mailUrl: row.mail_url || '', messageId: row.gmail_message_id || '',
  };
}
function unwrap(result) {
  if (result.error) throw new Error(result.error.message || 'データ操作に失敗しました。');
  return result.data;
}
export function createSupabaseRepository(client) {
  if (!client?.from) throw new Error('Supabase クライアントが必要です。');
  return {
    async load() {
      const [companies, events] = await Promise.all([
        client.from('companies').select(companyColumns),
        client.from('events').select(eventColumns),
      ]);
      return { companies: (unwrap(companies) || []).map(companyFromRow), events: (unwrap(events) || []).map(eventFromRow) };
    },
    async saveCompany(company) {
      unwrap(await client.from('companies').upsert(companyToRow(company), { onConflict: 'id' }));
    },
    async saveEvent(event) {
      unwrap(await client.from('events').upsert(eventToRow(event), { onConflict: 'id' }));
    },
  };
}
