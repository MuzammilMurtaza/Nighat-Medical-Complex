import React from 'react';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

export function Button({ children, primary, className='', type='button', ...props }) {
  return <button type={type} className={`min-h-10 rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50 ${primary?'border-teal bg-teal text-white':'border-slate-300 bg-white text-navy'} ${className}`} {...props}>{children}</button>;
}
export function Card({title, children, className='', ...props}) {
  return <section className={`min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${className}`} {...props}>{title&&<h2 className="mb-3 text-lg font-semibold">{title}</h2>}{children}</section>;
}
export function Feedback({error,loading,children,t=(v)=>v}) {
  if(error) return <p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-800">{t(error.message || error)}</p>;
  if(loading) return <p role="status" className="animate-pulse rounded-lg bg-slate-100 p-2 text-sm">{t('Loading…')}</p>;
  return children || null;
}
export function Modal({title,close,children,t=(v)=>v}) {
  const ref=useRef(null);
  useEffect(()=>{ref.current.showModal();},[]);
  return createPortal(<dialog ref={ref} onCancel={event=>{event.preventDefault();close();}} aria-labelledby="dialog-title" className="m-auto max-h-[90dvh] w-[min(94vw,38rem)] rounded-xl bg-white p-5 text-navy shadow-xl backdrop:bg-deep/60">
    <header className="mb-4 flex items-center justify-between gap-3"><h2 id="dialog-title" className="text-xl font-bold">{title}</h2><Button onClick={close} aria-label={t('Close')}>×</Button></header>{children}
  </dialog>,document.body);
}
export function DataTable({columns,rows,actions}) {
  return <div className="overflow-x-auto"><table className="w-full text-start text-sm"><thead><tr>{columns.map(([key,label])=><th key={key} scope="col" className="bg-slate-100 p-3 text-start">{label}</th>)}{actions&&<th scope="col" className="bg-slate-100 p-3 text-start">Actions</th>}</tr></thead>
  <tbody>{rows.map((item,index)=><tr className="border-b border-slate-200" key={item._id || item.id || index}>{columns.map(([key,,format])=><td key={key} className="p-3 align-top">{format ? format(item) : String(item[key] ?? '—')}</td>)}{actions&&<td className="p-3 align-top">{actions(item)}</td>}</tr>)}</tbody></table>{!rows.length&&<p className="p-3 text-sm text-slate-600">No records found.</p>}</div>;
}

