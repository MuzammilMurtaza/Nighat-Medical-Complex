import React from 'react';
import {useEffect,useState} from 'react';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {Bar,BarChart,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {api,clinicDate,slotsPath,useApi} from './api';
import {Button,Card,DataTable,Feedback,Modal} from './ui';
import {useToast} from './toast';

const stages=['New','Qualified','Interested','Booked','Converted','Lost'];
const sources=['manual_entry','facebook_lead_ad','facebook_messenger','instagram_dm','whatsapp','website'];
export default function Leads(){
 const [search,setSearch]=useState(''),[term,setTerm]=useState(''),[page,setPage]=useState(1),[mode,setMode]=useState(''),[status,setStatus]=useState(''),[source,setSource]=useState(''),[priority,setPriority]=useState(''),[modal,setModal]=useState(null);
 useEffect(()=>{const timeout=setTimeout(()=>{setTerm(search);setPage(1);},300);return()=>clearTimeout(timeout);},[search]);
 const query=useApi('/leads?'+new URLSearchParams({page,limit:20,search:term,status,source,mode,priority}),{refetchInterval:8000});
 const stats=useApi('/leads/stats',{refetchInterval:8000});
 const chart=Object.entries({totalLeads:'Total',newLeads:'New',appointmentsBooked:'Booked',convertedLeads:'Converted'}).map(([key,label])=>({label,count:stats.data?.[key]||0}));
 return <><Card title="Lead activity"><Feedback error={stats.error} loading={stats.isLoading}/>{stats.data&&<div className="h-48 min-w-0"><ResponsiveContainer><BarChart data={chart}><XAxis dataKey="label"/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="count" fill="#0e7280"/></BarChart></ResponsiveContainer></div>}</Card>
 <Card title="Lead management"><div className="grid items-end gap-2 sm:grid-cols-3 lg:grid-cols-6"><label>Find lead<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label>{[['Status',status,setStatus,stages],['Source',source,setSource,sources],['Mode',mode,setMode,['AI','MANUAL']],['Priority',priority,setPriority,['low','medium','high','urgent']]].map(([name,value,set,options])=><label key={name}>{name}<select value={value} onChange={event=>{set(event.target.value);setPage(1);}}><option value="">All</option>{options.map(option=><option key={option}>{option}</option>)}</select></label>)}<Button primary onClick={()=>setModal('new')}>New lead</Button><Button onClick={()=>setModal('simulation')}>Simulate incoming lead</Button></div>
 <Feedback error={query.error} loading={query.isLoading}/><DataTable columns={[[ 'patientName','Patient'],['phone','Phone'],['source','Source'],['leadStatus','Status'],['priority','Priority'],['conversationMode','Mode']]} rows={query.data?.leads||[]} actions={item=><Button onClick={()=>setModal(item._id)}>Open lead</Button>}/>
 <div className="mt-3 flex gap-2"><Button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</Button><Button disabled={page>=(query.data?.pagination?.totalPages||1)} onClick={()=>setPage(page+1)}>Next</Button></div></Card>
 {modal==='new'||modal==='simulation'?<CreateLead simulated={modal==='simulation'} close={()=>setModal(null)}/>:modal&&<LeadDetail id={modal} close={()=>setModal(null)}/>}
 </>;
}
function useLeadMutation(close){
 const client=useQueryClient(),toast=useToast();
 return useMutation({mutationFn:({path,method='POST',body})=>api(path,{method,body}),onSuccess:()=>{
  client.invalidateQueries({predicate:({queryKey:[key]})=>key.startsWith('/leads')||key.startsWith('/appointments')||key.startsWith('/dashboard')});toast('Lead updated.');close?.();
 }});
}
function CreateLead({close,simulated}){
 const mutation=useLeadMutation(close);
 return <Modal title={simulated?'Simulate incoming lead':'Create lead'} close={close}><LeadFields onSubmit={body=>mutation.mutate({path:simulated?'/leads/incoming-test':'/leads',body})} disabled={mutation.isPending} fields={[
 ['patientName','Patient name'],['phone','Phone','tel'],['email','Email','email'],['city','City'],['campaignName','Campaign'],['interestedTreatment','Interested service'],['message','Message'],['notes','Notes']
 ]} required={['patientName','phone']} submit={simulated?'Simulate':'Create lead'}/><Feedback error={mutation.error}/></Modal>;
}
function LeadFields({onSubmit,fields,required=[],submit='Save',disabled=false}){
 return <form className="grid gap-2 sm:grid-cols-2" onSubmit={event=>{event.preventDefault();const body=Object.fromEntries(new FormData(event.currentTarget));onSubmit(body);}}>
 {fields.map(([name,label,type,value])=><label key={name}>{label}<input name={name} type={type||'text'} defaultValue={value} required={required.includes(name)} maxLength="1500"/></label>)}
 <Button primary type="submit" disabled={disabled}>{submit}</Button></form>;
}
function LeadDetail({id,close}){
 const path='/leads/'+encodeURIComponent(id), lead=useApi(path,{refetchInterval:6000}),messages=useApi(path+'/messages',{refetchInterval:4000});
 const mutation=useLeadMutation(),remove=useLeadMutation(close);
 const [tab,setTab]=useState('Conversation'),[confirm,setConfirm]=useState(false),[message,setMessage]=useState('');
 const [date,setDate]=useState(''),[time,setTime]=useState('');
 const slots=useApi(slotsPath(date),{enabled:!!date&&tab==='Booking'});
 const data=lead.data;
 const run=(suffix,body,method)=>mutation.mutate({path:path+suffix,body,method});
 return <Modal title={data?.patientName||'Lead details'} close={close}><Feedback error={lead.error||messages.error||mutation.error||remove.error} loading={lead.isLoading}/>{data&&<>
 <p>{data.leadId} · {data.phone} · {data.leadStatus} · {data.conversationMode}</p><div className="my-3 flex flex-wrap gap-2">{['Conversation','Details','Booking'].map(value=><Button key={value} primary={tab===value} onClick={()=>setTab(value)}>{value}</Button>)}</div>
 {tab==='Conversation'&&<><div className="mb-3 flex gap-2"><Button onClick={()=>run('/mode',{mode:data.conversationMode==='AI'?'MANUAL':'AI'},'PATCH')}>{data.conversationMode==='AI'?'Take over':'Return to AI'}</Button></div>
 <ol className="max-h-56 space-y-2 overflow-auto rounded-lg bg-workspace p-3">{(messages.data?.messages||[]).map((item,index)=><li key={item._id||index}><strong>{item.sender}</strong><p className="whitespace-pre-wrap break-words">{item.messageText||item.message||item.text}</p></li>)}</ol>
 <form className="mt-3 grid gap-2" onSubmit={event=>{event.preventDefault();mutation.mutate({path:path+'/messages',body:{message,sender:'admin'}},{onSuccess:()=>setMessage('')});}}><label>Reply<textarea value={message} required onChange={event=>setMessage(event.target.value)}/></label><Button primary type="submit" disabled={mutation.isPending}>Send reply</Button></form></>}
 {tab==='Details'&&<div className="space-y-4"><LeadFields fields={[[ 'leadStatus','Status','text',data.leadStatus],['priority','Priority','text',data.priority],['assignedTo','Assigned to','text',data.assignedTo],['notes','Notes','text',data.notes]]} onSubmit={body=>run('',body,'PATCH')}/>
 <LeadFields fields={[[ 'followUpAt','Follow-up time','datetime-local'],['notes','Follow-up notes']]} required={['followUpAt']} submit="Schedule follow-up" onSubmit={body=>run('/follow-up',{...body,followUpAt:new Date(body.followUpAt).toISOString()})}/>
 <div className="flex flex-wrap gap-2"><Button onClick={()=>run('/convert',{})}>Mark converted</Button><Button onClick={()=>setConfirm(!confirm)}>Delete lead</Button>{confirm&&<Button onClick={()=>remove.mutate({path,method:'DELETE'})} disabled={remove.isPending}>Confirm deletion</Button>}</div></div>}
 {tab==='Booking'&&<form className="grid gap-2" onSubmit={event=>{event.preventDefault();run('/book-appointment',{date,time});}}><label>Appointment date<input type="date" required min={clinicDate()} value={date} onChange={event=>{setDate(event.target.value);setTime('');}}/></label><label>Available time<select value={time} required onChange={event=>setTime(event.target.value)}><option value="">Choose time</option>{slots.data?.slots?.map(value=><option key={value}>{value}</option>)}</select></label><Feedback error={slots.error} loading={slots.isFetching}/><Button primary type="submit" disabled={!time||mutation.isPending}>Book appointment</Button></form>}
 </>}</Modal>;
}

