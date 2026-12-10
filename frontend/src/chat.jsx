import React from 'react';
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {accessKey,post,useApi} from './api';
import {Button,Feedback} from './ui';
import {ReportForm} from './reports';

const history='/staff/chat/messages';
const greetings=[
 ['Book Appointment','BOOK_APPOINTMENT'],['Manage Appointments','MANAGE_APPOINTMENT'],
 ['Clinic information','CLINIC_INFO'],['Doctor profile','DOCTORS_INFO'],['Medical services','TREATMENT_INFO'],
 ['Speak to clinic staff',''],['English','LANG_ENGLISH'],['اردو','LANG_URDU']
];
export default function Chat({t,close,onBooked,onChange,language,records,requestConsultation}){
 const client=useQueryClient();
 const query=useApi(history,{refetchInterval:4000});
 const [text,setText]=useState(''),[upload,setUpload]=useState(false);
 const last=useRef(),key=useRef(accessKey()),input=useRef(),feed=useRef();
 const mutation=useMutation({mutationFn:data=>post('/staff/chat/message',data,{'X-NMC-Booking-Key':key.current}),onSuccess:data=>{
   client.setQueryData([history],data);
   if(data.newAppointment){
     const booking=data.messages?.findLast(message=>message.metadata?.bookingData)?.metadata.bookingData;
     onBooked({appointmentId:data.newAppointment,tokenNumber:booking?.tokenNumber},key.current);
     key.current=accessKey();
   }else if(last.current?.payload?.startsWith('MANAGE')||last.current?.payload?.startsWith('CONFIRM')||data.workflowStep==='CONFIRMED')onChange();
 }});
 const messages=query.data?.messages || [];
 useEffect(()=>{input.current?.focus();},[]);
 useEffect(()=>{feed.current?.scrollTo({top:feed.current.scrollHeight});},[messages.length,mutation.isPending]);
 function send(message,payload,workflowAction){
   if(!message.trim()||mutation.isPending)return;
   last.current={message,payload,workflowAction,language,clientMessageId:accessKey()};
   setText('');mutation.mutate(last.current);
 }
 return createPortal(<aside aria-label="Nighat AI" onKeyDown={event=>{if(event.key==='Escape')close();}} className="fixed inset-0 z-30 flex flex-col border border-slate-200 bg-white shadow-xl sm:start-auto sm:end-5 sm:top-auto sm:bottom-20 sm:h-[min(42rem,80dvh)] sm:w-[27rem] sm:rounded-xl">
 <header className="flex items-center justify-between gap-2 rounded-t-xl bg-navy p-3 text-white"><div><h2 className="font-bold">{t('Nighat AI Assistant')}</h2><p className="text-sm">{t(query.data?.mode==='MANUAL'?'Clinic staff active':'AI assistant active')}</p></div><Button className="chat-close" onClick={close} aria-label={t('Close assistant')}>×</Button></header>
 <section ref={feed} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto bg-workspace p-3">
 <Feedback t={t} error={query.error} loading={query.isLoading}/>
 {!messages.length&&!query.isLoading&&<><p>{t('How can I help you today?')}</p><div className="flex flex-wrap gap-2"><Button onClick={requestConsultation}>{t('Virtual consultation')}</Button>{greetings.map(([label,payload])=><Button key={label} disabled={mutation.isPending} onClick={()=>send(label,payload)}>{t(label)}</Button>)}</div></>}
 {messages.map((item,index)=><article key={item.messageId||index} className={`rounded-lg p-3 text-sm ${item.sender==='PATIENT'?'ms-5 bg-teal/10':'me-5 bg-white'}`}><p className="whitespace-pre-wrap break-words">{String(item.text||'').split(/(\*\*[^*]+\*\*)/).map((part,i)=>part.startsWith('**')&&part.endsWith('**')?<strong key={i}>{part.slice(2,-2)}</strong>:part)}</p>{item.options?.length>0&&<div className="wa-options-wrap mt-2 flex flex-wrap gap-2">{item.options.map((option,i)=><Button key={i} disabled={mutation.isPending} onClick={()=>send(option.label,option.value,option.action)}>{option.label}</Button>)}</div>}</article>)}
 {mutation.isPending&&<p role="status">{t('Nighat AI is typing…')}</p>}{mutation.error&&<><Feedback t={t} error={mutation.error}/><Button onClick={()=>mutation.mutate(last.current)}>{t('Retry message')}</Button></>}
 {upload&&<div className="rounded-lg bg-white p-3"><ReportForm t={t} records={records} onDone={()=>{onChange();setUpload(false);}}/></div>}
 </section>
 <form id="messageForm" className="flex gap-2 p-3" onSubmit={event=>{event.preventDefault();send(text);}}><Button aria-label={t('Upload medical report')} onClick={()=>setUpload(!upload)}>{t('Attach')}</Button><input id="messageInput" ref={input} aria-label={t('Message')} value={text} onChange={event=>setText(event.target.value)} required maxLength="4000"/><Button id="sendButton" primary type="submit" disabled={mutation.isPending}>{t('Send')}</Button></form>
 </aside>,document.body);
}

