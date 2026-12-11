import React from 'react';
import {useEffect,useState,lazy,Suspense} from 'react';
import {Link} from 'react-router-dom';
import {Bell,Menu,MessageCircle,Plus} from 'lucide-react';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {clinicDate,invalidateBooking,post,useApi} from './api';
import {AppointmentChange,BookingForm} from './booking';
import {Button,Card,Feedback,Modal} from './ui';
import {useToast} from './toast';
import {ReportForm,ReportDownload} from './reports';
import {patientTranslation} from './i18n';

const Chat=lazy(()=>import('./chat'));
const portal='/patient-portal';

const labels=['Upcoming','Confirmed','Completed','Cancelled','All Appointments'];
const instant=item=>{
 const time=item.time.replace(/^(\d+):(\d+) (AM|PM)$/i,(_,hour,minute,period)=>
   String(Number(hour)%12+(period.toUpperCase()==='PM'?12:0)).padStart(2,'0')+':'+minute);
 return Date.parse(item.date+'T'+time+':00+05:00');
};
const live=item=>['pending','confirmed','rescheduled'].includes(item.status.toLowerCase())&&instant(item)>Date.now();
const details=(item,t)=>[item.doctorName,item.patientName,item.appointmentId,t('Token')+' '+item.tokenNumber,item.date+' · '+item.time,t(item.appointmentType),item.clinic,item.city,t(item.status.toLowerCase()),item.createdAt&&new Date(item.createdAt).toLocaleString('en-PK',{timeZone:'Asia/Karachi'})].filter(Boolean);
function download(item,t){
 const url=URL.createObjectURL(new Blob([details(item,t).join('\n')],{type:'text/plain'}));
 const link=document.createElement('a');link.href=url;link.download=item.appointmentId+'.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function Patient(){
 const client=useQueryClient(),toast=useToast();
 const knowledge=useApi('/knowledge'),hours=useApi(portal+'/clinic-status',{refetchInterval:30000});
 const records=useApi(portal+'/records',{refetchInterval:12000});
 const treatments=useApi('/treatments');
 const [view,setView]=useState('Overview'),[mobile,setMobile]=useState(false),[modal,setModal]=useState(null),[chat,setChat]=useState(false),[filter,setFilter]=useState('Upcoming');
 const [ur,setUr]=useState(()=>localStorage.getItem('nmc-language')==='ur');
 const [clock,setClock]=useState(()=>new Date());
 const t=patientTranslation(ur);
 useEffect(()=>{const interval=setInterval(()=>setClock(new Date()),30000);return()=>clearInterval(interval);},[]);
 useEffect(()=>{document.documentElement.lang=ur?'ur':'en';document.documentElement.dir=ur?'rtl':'ltr';localStorage.setItem('nmc-language',ur?'ur':'en');return()=>{document.documentElement.lang='en';document.documentElement.dir='ltr';};},[ur]);
 const items=records.data?.appointments || [],reports=records.data?.reports || [];
 const upcoming=items.filter(live).sort((a,b)=>instant(a)-instant(b));
 const next=upcoming[0];
 const filtered=filter==='Upcoming'?upcoming:filter==='All Appointments'?items:items.filter(item=>item.status.toLowerCase()===filter.toLowerCase());
 const close=()=>setModal(null);
 const verified=records.data?.verified;
 const refresh=()=>invalidateBooking(client);
 function booked(data,key){setModal({kind:'key',key,data});setView('Overview');refresh();toast(t('Appointment confirmed.'));}
 const verify=useMutation({mutationFn:data=>post(portal+'/verify',data),onSuccess:()=>{close();refresh();toast(t('Appointment verified.'));}});
 const logout=useMutation({mutationFn:()=>post(portal+'/sign-out'),onSuccess:async()=>{await client.cancelQueries({queryKey:[portal+'/records']});client.setQueryData([portal+'/records'],{verified:false,appointments:[],reports:[]});client.getMutationCache().clear();close();refresh();}});
 const consult=useMutation({mutationFn:data=>post('/consultations',data),onSuccess:()=>{close();toast(t('Consultation request submitted.'));}});
 const handover=useMutation({mutationFn:data=>post('/staff/handover',data),onSuccess:()=>toast(t('Message sent to clinic staff.'))});
 const openVerify=()=>{verify.reset();logout.reset();setModal({kind:'verify'});};
 const doctors=knowledge.data?.doctors || [];
 function go(section){setView(section==='Book an appointment'||section==='My Appointments'?'Overview':section);setMobile(false);if(section==='Book an appointment'||section==='My Appointments')requestAnimationFrame(()=>document.querySelector(section==='Book an appointment'?'#booking':'#appointments')?.scrollIntoView({block:'start'}));}
 return <div className="min-h-screen lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
 <aside className="bg-navy p-4 text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto"><div className="flex items-center justify-between"><button className="flex items-center gap-2 text-start font-bold" onClick={()=>go('Overview')}><Plus className="rounded bg-teal p-1" size={30}/>Nighat Medical Complex</button><button className="lg:hidden" aria-label={t('Menu')} aria-expanded={mobile} onClick={()=>setMobile(!mobile)}><Menu/></button></div>
 <nav aria-label={t('Patient navigation')} className={`mt-5 gap-1 text-sm lg:grid ${mobile?'grid':'hidden'}`}>{['Overview','Book an appointment','My Appointments','Medical Reports','Doctor Profile','Medical Services','Contact Clinic'].map(section=><button key={section} className="rounded-lg px-3 py-2 text-start hover:bg-white/15" onClick={()=>go(section)}>{t(section)}</button>)}<button className="px-3 py-2 text-start" onClick={()=>setChat(true)}>Nighat AI</button><Link className="px-3 py-2" to="/admin/login">{t('Staff Portal')} ↗</Link></nav></aside>
 <main className="min-w-0 space-y-4 p-4 sm:p-6">
 <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">{t('Patient Dashboard')}</h1><p className="text-sm text-slate-600">{clock.toLocaleString(ur?'ur-PK':'en-PK',{timeZone:'Asia/Karachi',dateStyle:'medium',timeStyle:'short'})} PKT · {t(hours.data?.verified?(hours.data.open?'Clinic open':'Clinic closed'):'Hours unavailable')}</p></div><div className="flex flex-wrap gap-2"><Button aria-label={t('Notifications')} onClick={()=>setModal({kind:'notifications'})}><Bell size={18}/></Button><Button onClick={()=>setUr(!ur)}>{ur?'English':'اردو'}</Button><Button onClick={openVerify}>{t('Profile')}</Button><Button primary onClick={()=>setChat(true)}>Nighat AI</Button></div></header>
 {view==='Overview'&&<><Card className="bg-teal/5" title={t('Welcome to Nighat Medical Complex')}><div className="flex flex-wrap justify-between gap-3"><p>{next?[next.doctorName,next.date,next.time].join(' · '):t('Book or verify an appointment to get started.')}</p><Button onClick={()=>go('Book an appointment')}>{t('Book an appointment')}</Button></div></Card>
 <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">{[...labels.slice(0,4),'Next Appointment','Reports'].map((label,index)=><Card key={label}><p className="text-xs text-slate-600">{t(label)}</p><strong>{verified?[upcoming.length,...labels.slice(1,4).map(value=>items.filter(item=>item.status.toLowerCase()===value.toLowerCase()).length),next?.date||'—',reports.length][index]:'—'}</strong></Card>)}</div>
 <div className="grid items-start gap-4 xl:grid-cols-2"><div id="booking"><Feedback t={t} error={knowledge.error} loading={knowledge.isLoading}/><BookingForm key={knowledge.data?.schedule?.doctorId} knowledge={knowledge.data} onBooked={booked} t={t}/></div>
 <Card id="appointments" title={t('My Appointments')}><div className="mb-3 flex flex-wrap gap-2">{labels.map(label=><Button key={label} primary={label===filter} aria-pressed={label===filter} onClick={()=>setFilter(label)}>{t(label)}</Button>)}</div><Feedback t={t} error={records.error} loading={records.isLoading}/>{records.error&&<Button onClick={()=>records.refetch()}>{t('Refresh')}</Button>}
 {!verified&&<div className="space-y-2"><p>{t('Verify access to see your records.')}</p><Button onClick={openVerify}>{t('Verify appointment access')}</Button></div>}
 {verified&&!filtered.length&&<p>{t('No appointments in this view.')}</p>}
 <div className="space-y-3">{filtered.map(item=><article key={item.appointmentId} className="dash-appointment rounded-lg border border-slate-200 p-3"><h3 className="font-semibold">{item.doctorName}</h3><p className="text-sm">{details(item,t).slice(1).join(' · ')}</p><div className="mt-2 flex flex-wrap gap-2"><Button onClick={()=>setModal({kind:'details',item})}>{t('View details')}</Button>{live(item)&&['confirm','reschedule','cancel'].filter(action=>action!=='confirm'||item.status.toLowerCase()==='pending').map(action=><Button key={action} onClick={()=>setModal({kind:'change',item,action})}>{t(action[0].toUpperCase()+action.slice(1))}</Button>)}</div></article>)}</div></Card></div></>}
 {view==='Medical Reports'&&<Card title={t(view)}><Feedback t={t} error={records.error}/><ReportForm t={t} records={items} onDone={refresh}/><ul className="mt-3 space-y-2">{reports.map(report=><li key={report.reportId}><ReportDownload href={`/api${portal}/reports/${encodeURIComponent(report.reportId)}`} name={report.originalFileName} size={report.fileSize}/> · {t(report.status)}</li>)}</ul></Card>}
 {view==='Doctor Profile'&&<Card title={t(view)}><Feedback t={t} error={knowledge.error}/>{doctors.map(item=><article key={item.id} className="mb-3"><h3 className="font-semibold">{item.name}</h3><p>{item.specialty}</p><p>{item.qualifications?.join(' · ')}</p></article>)}<Hours t={t} knowledge={knowledge.data}/></Card>}
 {view==='Medical Services'&&<Card title={t(view)}><Feedback t={t} error={treatments.error}/>{(treatments.data||[]).filter(item=>item.active!==false).map(item=><article key={item._id||item.title} className="mb-3"><h3 className="font-semibold">{item.title}</h3><p>{item.description}</p></article>)}</Card>}
 {view==='Contact Clinic'&&<Card title={t(view)}><p>{knowledge.data?.location?.address}</p><a className="text-teal underline" href={knowledge.data?.contact?.phone?'tel:'+knowledge.data.contact.phone:undefined}>{knowledge.data?.contact?.phone}</a>{knowledge.data?.location?.mapsUrl&&<p><a href={knowledge.data.location.mapsUrl} rel="noreferrer" target="_blank">{t('Directions')}</a></p>}<Hours t={t} knowledge={knowledge.data}/><form className="mt-4 grid gap-3" onSubmit={event=>{event.preventDefault();handover.mutate(Object.fromEntries(new FormData(event.currentTarget)));}}><label>Full name<input name="patientName" required/></label><label>Phone number<input name="phone" required type="tel"/></label><label>{t('Message')}<textarea name="message" required maxLength="2000"/></label><Button primary type="submit" disabled={handover.isPending}>{t('Contact clinic staff')}</Button><Feedback t={t} error={handover.error}/></form></Card>}
 </main>
 <Button primary className="fixed bottom-5 end-5 z-20" onClick={()=>setChat(true)} aria-label={t('Open Nighat AI')}><MessageCircle size={20}/></Button>
 <Suspense fallback={null}>{chat&&<Chat t={t} close={()=>setChat(false)} onBooked={booked} onChange={refresh} language={ur?'urdu':'english'} records={items} requestConsultation={()=>setModal({kind:'consult'})}/>}</Suspense>
 {modal?.kind==='key'&&<Modal t={t} title={t('Appointment confirmed')} close={close}><p>{modal.data.appointmentId} · {t('Token')} {modal.data.tokenNumber}</p><label className="mt-3">{t('Save this private access key')}<input name="recovery" readOnly value={modal.key} onFocus={event=>event.target.select()}/></label><Button onClick={()=>navigator.clipboard.writeText(modal.key).then(()=>toast(t('Access key copied.')),()=>toast(t('Select and copy the key from the field.')))}>{t('Copy access key')}</Button></Modal>}
 {modal?.kind==='verify'&&<Modal t={t} title={t('Verify appointment access')} close={close}><p className="mb-3 text-sm">{t('Use your appointment reference and access key. Contact staff for a replacement key.')}</p><form className="grid gap-3" onSubmit={event=>{event.preventDefault();verify.mutate(Object.fromEntries(new FormData(event.currentTarget)));}}><label>{t('Appointment reference')}<input name="appointmentId" required maxLength="100"/></label><label>{t('Access key')}<input name="accessKey" required pattern="[a-f0-9]{64}" type="password" autoComplete="off"/></label><Button primary type="submit" disabled={verify.isPending}>{t('Verify')}</Button><Feedback t={t} error={verify.error||logout.error}/></form>{verified&&<Button className="mt-3" onClick={()=>logout.mutate()}>{t('Lock records')}</Button>}</Modal>}
 {modal?.kind==='details'&&<Modal t={t} title={t('Appointment details')} close={close}>{details(modal.item,t).map((value,index)=><p key={index}>{value}</p>)}<div className="mt-3 flex gap-2"><Button onClick={()=>download(modal.item,t)}>{t('Download slip')}</Button><Button onClick={()=>window.print()}>{t('Print slip')}</Button></div></Modal>}
 {modal?.kind==='change'&&<AppointmentChange t={t} {...modal} close={close} onSaved={()=>toast(t('Appointment updated.'))}/>}
 {modal?.kind==='consult'&&<Modal t={t} title={t('Virtual consultation request')} close={close}><form className="grid gap-3" onSubmit={event=>{event.preventDefault();consult.mutate(Object.fromEntries(new FormData(event.currentTarget)));}}><label>Full name<input name="patientName" required/></label><label>{t('Phone')}<input name="phone" required type="tel"/></label><label>{t('Preferred date')}<input type="date" name="preferredDate" required min={clinicDate()}/></label><label>{t('Preferred time')}<input type="time" name="preferredTime" required/></label><label>{t('Reason')}<textarea name="reason" maxLength="1000"/></label><Feedback t={t} error={consult.error}/><Button primary type="submit" disabled={consult.isPending}>{t('Send request')}</Button></form></Modal>}
 {modal?.kind==='notifications'&&<Modal t={t} title={t('Notifications')} close={close}><p>{next?t('Next appointment')+' · '+next.date+' · '+next.time:t('No upcoming appointments.')}</p></Modal>}
 </div>;
}
function Hours({knowledge,t}){
 return <ul className="mt-3 text-sm">{Object.entries(knowledge?.schedule?.weekly||{}).map(([day,entry])=><li className="capitalize" key={day}>{t(day[0].toUpperCase()+day.slice(1))} · {entry.active?entry.open+' – '+entry.close:t('Closed')}</li>)}</ul>;
}

