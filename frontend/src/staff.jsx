import React from 'react';
import {useState,lazy,Suspense} from 'react';
import {Link,NavLink,Navigate,Route,Routes,useNavigate} from 'react-router-dom';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {useForm} from 'react-hook-form';
import {CalendarDays,Menu,Plus} from 'lucide-react';
import {clinicDate,post,slotsPath,useApi} from './api';
import {AppointmentChange,BookingForm} from './booking';
import {Button,Card,Feedback,Modal} from './ui';
import {useToast} from './toast';

const Modules=lazy(()=>import('./staffModules'));
const pages=[['','Overview'],['appointments','Appointments'],['calendar','Calendar'],['patients','Patients'],['doctors','Doctors'],['schedules','Weekly hours'],['clinics','Clinic settings'],['off-days','Off-days'],['special-schedules','Special schedules'],['blocked-slots','Blocked slots'],['reports','Medical reports'],['services','Medical services'],['knowledge-base','Knowledge base'],['conversations','Staff inbox'],['leads','Lead management'],['consultations','Virtual consultations'],['emergencies','Emergency alerts']];
export default function Staff(){
 return <Routes><Route path="login" element={<StaffLogin/>}/><Route path="login.html" element={<StaffLogin/>}/><Route path="*" element={<ProtectedStaff/>}/></Routes>;
}
function StaffLogin(){
 const client=useQueryClient(),nav=useNavigate();
 const {register,handleSubmit}=useForm();
 const current=useApi('/auth/me');
 const login=useMutation({mutationFn:values=>post('/auth/login',values),onSuccess:data=>{
   client.removeQueries({predicate:({queryKey:[key]})=>key!=='/knowledge'});
   client.setQueryData(['/auth/me'],data);nav('/admin',{replace:true});
 }});
 if(current.data)return <Navigate to="/admin" replace/>;
 return <main className="grid min-h-screen place-items-center bg-navy p-4"><Card title="Nighat Medical Complex · Staff sign-in" className="w-full max-w-md"><form className="grid gap-3" onSubmit={handleSubmit(values=>login.mutate(values))}><label>Username or email<input id="email" autoComplete="username" required {...register('username')}/></label><label>Password<input id="password" type="password" autoComplete="current-password" required {...register('password')}/></label><Feedback error={login.error}/><Button primary id="signInButton" type="submit" disabled={login.isPending}>Sign in</Button><Link to="/" className="text-sm text-teal underline">Patient Dashboard</Link></form></Card></main>;
}
function ProtectedStaff(){
 const user=useApi('/auth/me',{staleTime:0,retry:false});
 if(user.isLoading)return <main className="p-6"><Feedback loading/></main>;
 if(user.error?.status===401)return <Navigate to="/admin/login" replace/>;
 if(!user.data)return <main className="p-6"><Feedback error={user.error}/><Button onClick={()=>user.refetch()}>Retry</Button></main>;
 return <StaffLayout/>;
}
function StaffLayout(){
 const [mobile,setMobile]=useState(false);
 const client=useQueryClient(),nav=useNavigate(),toast=useToast();
 const logout=useMutation({mutationFn:()=>post('/auth/logout'),onSuccess:async()=>{
   await client.cancelQueries();client.clear();nav('/admin/login',{replace:true});
 },onError:error=>toast(error.message)});
 return <div className="min-h-screen lg:grid lg:grid-cols-[14rem_minmax(0,1fr)]">
 <aside className="bg-navy p-4 text-white lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto"><div className="flex items-center justify-between"><Link to="/admin" className="flex items-center gap-2 font-bold"><Plus className="rounded bg-teal p-1" size={30}/>Nighat Medical Complex</Link><button className="lg:hidden" aria-label="Staff menu" aria-expanded={mobile} onClick={()=>setMobile(!mobile)}><Menu/></button></div>
 <nav aria-label="Staff navigation" className={`mt-5 gap-1 lg:grid ${mobile?'grid':'hidden'}`}>{pages.map(([path,label])=><NavLink key={label} end={!path} to={'/admin'+(path?'/'+path:'')} onClick={()=>setMobile(false)} className={({isActive})=>'rounded-lg px-3 py-2 text-sm '+(isActive?'bg-teal':'hover:bg-white/15')}>{label}</NavLink>)}</nav></aside>
 <main className="min-w-0 space-y-4 p-4 sm:p-6"><header className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">Clinic operations</h1><Button onClick={()=>logout.mutate()} disabled={logout.isPending}>Sign out</Button></header>
 <Suspense fallback={<Feedback loading/>}><Routes><Route index element={<Operations overview/>}/><Route path="admin.html" element={<Navigate to="/admin" replace/>}/><Route path="appointments" element={<Operations/>}/><Route path="calendar" element={<Operations calendar/>}/>{pages.slice(3).map(([path,label])=><Route key={path} path={path} element={<Modules key={path} page={path} title={label}/>}/>)}
 <Route path="*" element={<Navigate to="/admin" replace/>}/></Routes></Suspense>
 </main></div>;
}
function Operations({overview,calendar}){
 const knowledge=useApi('/knowledge'),stats=useApi('/dashboard/stats',{enabled:!!overview,refetchInterval:5000});
 const appointments=useApi('/appointments',{refetchInterval:3000}),toast=useToast();
 const [search,setSearch]=useState(''),[date,setDate]=useState(''),[page,setPage]=useState(0),[modal,setModal]=useState(null);
 const availability=useApi(slotsPath(date||clinicDate(),knowledge.data?.schedule?.doctorId),{enabled:!!calendar,refetchInterval:10000});
 const recent=appointments.data || [];
 const rows=recent.filter(item=>(!date||item.date===date)&&(!calendar||date||item.date>=clinicDate())&&[item.patientName,item.phone,item.appointmentId].some(value=>String(value||'').toLowerCase().includes(search.trim().toLowerCase())));
 const week=Array.from({length:7},(_,index)=>{const day=new Date(clinicDate()+'T00:00:00Z');day.setUTCDate(day.getUTCDate()+index);return day.toISOString().slice(0,10);});
 const recovery=useMutation({mutationFn:item=>post('/appointments/'+encodeURIComponent(item.appointmentId)+'/recovery'),onSuccess:data=>setModal({kind:'key',key:data.accessKey})});
 const close=()=>{recovery.reset();setModal(null);};
 return <>
 {overview&&<><Feedback error={stats.error} loading={stats.isLoading}/><div className="grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-6">{Object.entries({todayAppointments:'Today',confirmed:'Confirmed',completed:'Completed',cancelled:'Cancelled',availableSlotsToday:'Available slots',pendingReportsReview:'Reports to review',humanHandovers:'Staff handovers',pendingEmergencyAlerts:'Emergency alerts'}).map(([key,label])=><Card key={key}><p className="text-xs text-slate-600">{label}</p><strong>{stats.data?.[key]??'—'}</strong></Card>)}</div></>}
 <div className={overview?'grid items-start gap-4 xl:grid-cols-[minmax(16rem,0.8fr)_minmax(0,1.4fr)]':'space-y-4'}>
 {(overview||!calendar)&&<BookingForm key={knowledge.data?.schedule?.doctorId} knowledge={knowledge.data} staff onBooked={data=>toast('Booked '+data.appointmentId+' · Token '+data.tokenNumber)}/>}
 <Card title={calendar?'Slot calendar':'Appointment operations'}><div className="mb-3 grid gap-2 sm:grid-cols-2"><label>Find a patient or appointment<input type="search" value={search} onChange={event=>{setSearch(event.target.value);setPage(0);}}/></label><label>Calendar date<input type="date" value={date} onChange={event=>{setDate(event.target.value);setPage(0);}}/></label></div>
 {(overview||calendar)&&<div className="mb-3 flex flex-wrap gap-1">{week.map(day=><Button key={day} aria-pressed={date===day} primary={date===day} onClick={()=>{setPage(0);setDate(date===day?'':day);}}><CalendarDays size={12} className="inline"/> {day.slice(5)} · {recent.filter(item=>item.date===day&&item.status.toLowerCase()!=='cancelled').length}</Button>)}</div>}
 {calendar&&<div className="mb-3 rounded-lg bg-workspace p-3"><h3 className="font-semibold">Availability on {date||clinicDate()}</h3><Feedback error={availability.error} loading={availability.isLoading}/><p className="text-sm">{availability.data?.slots?.length?availability.data.slots.join(' · '):availability.data?.reason}</p></div>}
 <Feedback error={appointments.error} loading={appointments.isLoading}/>
 <div id="operationsAppointments" className="space-y-2">{rows.slice(page*15,page*15+15).map(item=><article key={item._id} className="rounded-lg border border-slate-200 p-3"><strong>{item.patientName} · {item.appointmentId}</strong><p className="text-sm">{[item.doctorName,item.date,item.time,item.status,'Token '+item.tokenNumber].filter(Boolean).join(' · ')}</p><div className="mt-2 flex flex-wrap gap-1">{['confirm','reschedule','cancel','complete','no-show'].map(action=><Button key={action} onClick={()=>setModal({kind:'change',item,action})}>{action[0].toUpperCase()+action.slice(1)}</Button>)}<Button onClick={()=>setModal({kind:'recovery',item})}>Issue access key</Button></div></article>)}</div>
 {!appointments.isLoading&&!rows.length&&<p>No matching appointments.</p>}{rows.length>15&&<div className="mt-3 flex gap-2"><Button disabled={!page} onClick={()=>setPage(page-1)}>Previous</Button><Button disabled={(page+1)*15>=rows.length} onClick={()=>setPage(page+1)}>Next</Button></div>}</Card></div>
 {modal?.kind==='change'&&<AppointmentChange {...modal} staff close={close} onSaved={()=>toast('Appointment updated.')}/>}
 {modal?.kind==='recovery'&&<Modal title="Issue appointment access key" close={close}><p>Verify the patient’s identity before issuing a replacement. The previous key will expire immediately.</p><Feedback error={recovery.error}/><Button primary disabled={recovery.isPending} onClick={()=>recovery.mutate(modal.item)}>Issue replacement</Button></Modal>}
 {modal?.kind==='key'&&<Modal title="Replacement access key" close={close}><label>Share only with the verified patient<input value={modal.key} readOnly onFocus={event=>event.target.select()}/></label></Modal>}
 </>;
}

