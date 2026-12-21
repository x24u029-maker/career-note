import React from 'react';

const paths = {
  grid: <><rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/></>,
  building: <><path d="M4 21V5l10-2v18M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2M17 13h1M17 17h1"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/></>,
  inbox: <><path d="M3 13l3-8h12l3 8v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 13h5l2 3h4l2-3h5"/></>,
  settings: <><path d="M12 3l2 3 3-.3 1 3 3 2-2 3 .3 3-3 1-2 3-3-2-3 .3-1-3-3-2 2-3-.3-3 3-1z"/><circle cx="12" cy="12" r="3"/></>,
  brief: <><rect x="3" y="7" width="18" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18M10 13v2h4v-2"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  arrow: <><path d="M5 12h14M14 7l5 5-5 5"/></>,
  chevron: <path d="M9 6l6 6-6 6"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M4 7l8 6 8-6"/></>,
  check: <path d="M5 12l4 4L19 6"/>,
  file: <><path d="M6 3h8l5 5v13H6zM14 3v6h5M9 13h7M9 17h5"/></>,
  spark: <><path d="M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="M16 16l5 5"/></>,
  menu: <path d="M3 6h18M3 12h18M3 18h18"/>,
  close: <path d="M6 6l12 12M18 6L6 18"/>,
};
export function Icon({ name, size = 20 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
export function Logo() {
  return <div className="brand"><div className="brandmark"><svg viewBox="0 0 40 40" fill="none" aria-hidden="true"><path d="M10 11.5c4-1.8 7.3-1.4 10 1.2 2.7-2.6 6-3 10-1.2v15c-4-1.8-7.3-1.4-10 1.2-2.7-2.6-6-3-10-1.2z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round"/><path d="M20 13v14" stroke="currentColor" strokeWidth="2.2"/></svg></div><div><strong>就活ノート</strong><small>CAREER NOTE</small></div></div>;
}
export function CompanyBadge({ company }) { return <span className={`company-badge ${company.color}`}>{company.short}</span>; }
export function Tag({ children }) { return <span className="tag">{children}</span>; }
export function SectionTitle({ icon, title, action, onAction }) {
  return <div className="section-title"><div className="section-heading"><span className="section-icon"><Icon name={icon} size={19}/></span><h2>{title}</h2></div>{action && <button className="text-link" onClick={onAction}>{action}<Icon name="arrow" size={16}/></button>}</div>;
}
