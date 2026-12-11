import {ReportDownload} from './reports';
import React from 'react';
import {lazy,useState} from 'react';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {api,patch,post,useApi} from './api';
import {Button,Card,DataTable,Feedback,Modal} from './ui';
import {useToast} from './toast';
const Leads = lazy(()=>import('./leads'));

const lists={
 patients:{path:'/patients',columns:[['name','Patient'],['phone','Phone'],['email','Email'],['patientId','Patient ID']]},
 'off-days':{path:'/clinics/off-days',columns:[['date','Date'],['reason','Reason']],fields:[['date','Date','date'],['reason','Reason']],remove:true},
 'blocked-slots':{path:'/clinics/blocked-slots',columns:[['date','Date'],['time','Time'],['reason','Reason']],fields:[['date','Date','date'],['time','Time (e.g. 9:00 AM)'],['reason','Reason']],remove:true},
 'special-schedules':{path:'/clinics/special-schedules',columns:[['date','Date'],['openingTime','Opening'],['closingTime','Closing'],['reason','Reason']],fields:[['date','Date','date'],['openingTime','Opening','time'],['closingTime','Closing','time'],['slots','Allowed slots, comma separated'],['reason','Reason']]},
 reports:{path:'/reports',columns:[['patientName','Patient'],['appointmentId','Appointment'],['originalFileName','File'],['reportType','Type'],['status','Status']]},
 consultations:{path:'/consultations',columns:[['patientName','Patient'],['phone','Phone'],['preferredDate','Preferred date'],['preferredTime','Preferred time'],['reason','Reason'],['status','Status']]},
 emergencies:{path:'/staff/emergency',columns:[['patientName','Patient'],['phone','Phone'],['message','Message'],['status','Status']]},
 conversations:{path:'/staff/inbox',columns:[['patientName','Patient'],['phone','Phone'],['lastMessage','Latest message'],['mode','Mode'],['status','Status']]},
};
const knowledgeFields={
 doctors:['doctors'],schedules:['schedule'],clinics:['organization','location','contact'],
 services:['services','departments'],'knowledge-base':['faqs','consultationFees','bookingPolicies','assistantInstructions']
};
export default function StaffModules({page,title}){
 if(page==='leads')return <Leads/>;
 if(knowledgeFields[page])return <Knowledge title={title} fields={knowledgeFields[page]}/>;
 return <Collection title={title} config={lists[page]} page={page}/>;
}
function Collection({title,config,page}){
 const client=useQueryClient(),toast=useToast();
 const records=useApi(config.path,{refetchInterval:['conversations','reports','emergencies'].includes(page)?6000:false});
 const [search,setSearch]=useState(''),[index,setIndex]=useState(0),[conversation,setConversation]=useState(null),[remove,setRemove]=useState(null);
 const mutation=useMutation({mutationFn:({path,body,method})=>api(path,{body,method}),onSuccess:()=>{
   client.invalidateQueries({queryKey:[config.path]});client.invalidateQueries({queryKey:['/dashboard/stats']});setRemove(null);toast('Changes saved.');
 }});
 const update=(path,method,body)=>mutation.mutate({path,method,body});
 const rows=(Array.isArray(records.data)?records.data:records.data?.patients||[]).filter(item=>config.columns.some(([key])=>String(item[key]||'').toLowerCase().includes(search.trim().toLowerCase())));
 const actions=item=>{
   const target=config.path+'/'+encodeURIComponent(item._id||item.reportId);
   if(config.remove)return <Button onClick={()=>setRemove(target)}>Remove</Button>;
   if(page==='reports')return <div className="flex flex-wrap gap-2"><ReportDownload href={'/api'+target+'/download'} name={item.originalFileName} size={item.fileSize}>Download</ReportDownload>{item.status!=='reviewed'&&<Button onClick={()=>update(target+'/review','PATCH')}>Mark reviewed</Button>}</div>;
   if(page==='consultations')return <div className="flex gap-2">{['approved','cancelled','completed'].map(status=><Button key={status} onClick={()=>update(target+'/status','PATCH',{status})}>{status}</Button>)}</div>;
   if(page==='emergencies')return <Button onClick={()=>update(target,'PATCH',{status:'resolved'})}>Resolve</Button>;
   if(page==='conversations')return <Button onClick={()=>setConversation(target)}>Open conversation</Button>;
   return null;
 };
 return <Card title={title}>
 {config.fields&&<form className="mb-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-3" onSubmit={event=>{
  event.preventDefault();const body=Object.fromEntries(new FormData(event.currentTarget));
  if('slots' in body)body.slots=body.slots.split(',').map(v=>v.trim()).filter(Boolean);
  update(config.path,'POST',body);
 }}>{config.fields.map(([field,label,type])=><label key={field}>{label}<input name={field} type={type||'text'} required={field!=='slots'&&field!=='reason'}/></label>)}<Button primary type="submit" disabled={mutation.isPending}>Save</Button></form>}
 <label className="mb-3">Search records<input type="search" value={search} onChange={event=>{setSearch(event.target.value);setIndex(0);}}/></label>
 <Feedback error={records.error||mutation.error} loading={records.isLoading}/>
 <DataTable columns={config.columns} rows={rows.slice(index*20,index*20+20)} actions={page==='patients'||page==='special-schedules'?undefined:actions}/>
 {rows.length>20&&<div className="mt-3 flex gap-2"><Button disabled={!index} onClick={()=>setIndex(index-1)}>Previous</Button><Button disabled={(index+1)*20>=rows.length} onClick={()=>setIndex(index+1)}>Next</Button></div>}
 {remove&&<Modal title="Remove schedule entry" close={()=>setRemove(null)}><Feedback error={mutation.error}/><Button primary disabled={mutation.isPending} onClick={()=>update(remove,'DELETE')}>Confirm removal</Button></Modal>}
 {conversation&&<Conversation path={conversation} close={()=>setConversation(null)}/>}
 </Card>;
}
function Knowledge({title,fields}){
 const query=useApi('/knowledge/admin');
 const config=useApi('/knowledge/ai-status',{enabled:fields.includes('assistantInstructions')});
 return <Card title={title}><Feedback error={query.error} loading={query.isLoading}/>{config.data&&<p className="mb-3 text-sm">External AI · {config.data.reason}</p>}{query.data&&<KnowledgeEditor fields={fields} data={query.data}/>}</Card>;
}
function KnowledgeEditor({fields,data}){
 const client=useQueryClient(),toast=useToast();
 const initial=()=>Object.fromEntries(fields.map(key=>[key,key==='assistantInstructions'?(data[key]||''):JSON.stringify(data[key]??null,null,2)]));
 const [draft,setDraft]=useState(initial),[error,setError]=useState(null);
 const mutation=useMutation({mutationFn:body=>api('/knowledge/admin',{method:'PUT',body}),onSuccess:()=>{client.invalidateQueries({predicate:({queryKey:[key]})=>key.startsWith('/knowledge')||key.startsWith('/appointments/slots')||key.startsWith('/treatments')});toast('Clinic configuration saved.');}});
 return <form className="grid gap-3" onSubmit={event=>{event.preventDefault();setError(null);try{mutation.mutate(Object.fromEntries(fields.map(key=>[key,key==='assistantInstructions'?draft[key]:JSON.parse(draft[key])])));}catch{setError('Check the JSON in each field.');}}}>
 {fields.map(key=><label className="capitalize" key={key}>{key.replace(/([a-z])([A-Z])/g,'$1 $2')}<textarea className="font-mono text-sm" rows={key==='schedule'?16:7} spellCheck={false} value={draft[key]} onChange={event=>setDraft({...draft,[key]:event.target.value})}/></label>)}
 <Feedback error={error||mutation.error}/><Button primary type="submit" disabled={mutation.isPending}>Save configuration</Button></form>;
}
function Conversation({path,close}){
 const client=useQueryClient();
 const query=useApi(path,{refetchInterval:3000});
 const [message,setMessage]=useState('');
 const mutation=useMutation({mutationFn:({action,body})=>action==='status'?patch(path,body):post(path+'/'+action,body),onSuccess:(_,variables)=>{
   if(variables.action==='reply')setMessage('');
   client.invalidateQueries({queryKey:[path]});client.invalidateQueries({queryKey:['/staff/inbox']});
 }});
 const data=query.data;
 return <Modal title={data?.patientName||'Staff conversation'} close={close}><Feedback error={query.error||mutation.error} loading={query.isLoading}/>{data&&<>
 <div className="mb-3 flex flex-wrap gap-2"><Button disabled={mutation.isPending||data.mode==='MANUAL'} onClick={()=>mutation.mutate({action:'takeover'})}>Take over</Button><Button disabled={mutation.isPending||data.mode!=='MANUAL'} onClick={()=>mutation.mutate({action:'return-ai'})}>Return to AI</Button><Button onClick={()=>mutation.mutate({action:'status',body:{status:'completed'}})}>Mark complete</Button></div>
 <ol className="max-h-[40vh] space-y-2 overflow-auto rounded-lg bg-workspace p-3">{data.messages?.map((item,index)=><li key={item.messageId||index}><strong>{item.senderName||item.sender}</strong><p className="break-words whitespace-pre-wrap">{item.text}</p></li>)}</ol>
 <form className="mt-3 grid gap-2" onSubmit={event=>{event.preventDefault();mutation.mutate({action:'reply',body:{message}});}}><label>Staff reply<textarea required value={message} onChange={event=>setMessage(event.target.value)}/></label><Button primary type="submit" disabled={mutation.isPending||data.mode!=='MANUAL'}>Send reply</Button></form></>}</Modal>;
}

