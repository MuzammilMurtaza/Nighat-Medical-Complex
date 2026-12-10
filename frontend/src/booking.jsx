import React from 'react';
import {useRef,useState} from 'react';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {useMutation,useQueryClient} from '@tanstack/react-query';
import {accessKey,clinicDate,invalidateBooking,patch,post,slotsPath,useApi} from './api';
import {Button,Card,Feedback,Modal} from './ui';

const bookingSchema=z.object({patientName:z.string().trim().min(2).max(160),phone:z.string().trim().regex(/^[+\d\s()-]{8,24}$/),doctorId:z.string().min(1),date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),notes:z.string().max(500)});
export function BookingForm({knowledge,staff=false,onBooked,t=(v)=>v}) {
  const client=useQueryClient(), credential=useRef();
  const {register,watch,handleSubmit,reset,setError,formState:{errors}}=useForm({defaultValues:{patientName:'',phone:'',doctorId:knowledge?.schedule?.doctorId || '',date:'',notes:''}});
  const doctor=watch('doctorId'),date=watch('date');
  const chosen=doctor || knowledge?.schedule?.doctorId || '';
  const [selection,setSelection]=useState(null);
  const slotQuery=useApi(slotsPath(date,chosen),{enabled:!!date&&!!chosen,refetchInterval:15000});
  const time=selection?.date===date&&selection?.doctor===chosen&&slotQuery.data?.slots?.includes(selection.time)?selection.time:'';
  const mutation=useMutation({mutationFn:data=>post(staff?'/appointments':'/patient-portal/bookings',data),onSuccess:(data,variables)=>{
    onBooked(data,variables.accessKey);
    credential.current=null;
    setSelection(null);
    reset({patientName:'',phone:'',doctorId:chosen,date,notes:''});
    invalidateBooking(client);
  },onError:()=>slotQuery.refetch()});
  const submit=handleSubmit(values=>{
    const validated=bookingSchema.safeParse({...values,doctorId:chosen});
    if(!validated.success){
      const messages={patientName:'Enter a valid name between 2 and 160 characters.',phone:'Enter a valid phone number.',doctorId:'Select a doctor',date:'Select a valid date.',notes:'Keep the reason to 500 characters or fewer.'};
      for(const issue of validated.error.issues)setError(issue.path[0],{message:messages[issue.path[0]]});
      return;
    }
    const payload={...validated.data,time};
    if(!time)return;
    const signature=JSON.stringify(payload);
    if(!staff&&credential.current?.signature!==signature)credential.current={signature,key:accessKey()};
    mutation.mutate(staff?payload:{...payload,accessKey:credential.current.key});
  });
  return <Card title={t(staff?'Quick appointment booking':'Book an appointment')}><form className="grid gap-3" onSubmit={submit}>
    <label>{t('Doctor')}<select {...register('doctorId')}><option value="">{knowledge?.doctors?.find(item=>item.id===chosen)?.name || t('Select a doctor')}</option>{knowledge?.doctors?.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label>{t('Appointment date')}<input type="date" min={clinicDate()} required {...register('date')}/></label>
    <fieldset><legend className="text-sm font-medium">{t('Available times')}</legend><Feedback t={t} error={slotQuery.error} loading={slotQuery.isFetching&&!slotQuery.data}/><div id="bookingSlots" className="mt-2 flex flex-wrap gap-2">
    {slotQuery.data?.slots?.map(value=><Button key={value} primary={time===value} aria-pressed={time===value} onClick={()=>setSelection({date,doctor:chosen,time:value})}>{value}</Button>)}
    </div>{!slotQuery.data?.slots?.length&&<p className="text-sm text-slate-600">{t(slotQuery.data?.reason) || t('Select a date to check availability.')}</p>}</fieldset>
    <div className="grid gap-3 sm:grid-cols-2"><label>{t('Full name')}<input required autoComplete="name" {...register('patientName')}/></label><label>{t('Phone number')}<input type="tel" required autoComplete="tel" {...register('phone')}/></label></div>
    <label>{t('Reason for visit (optional)')}<textarea rows="2" maxLength="500" {...register('notes')}/></label>
    {Object.entries(errors).map(([field,item])=><Feedback t={t} key={field} error={item.message}/>)}
    <Feedback t={t} error={mutation.error}/>
    {time&&<p className="rounded-lg bg-workspace p-2 text-sm">{date} · {time} · {t('In-Person Appointment')}</p>}
    <Button primary type="submit" disabled={!time||mutation.isPending}>{t(staff?'Book appointment':'Confirm Appointment')}</Button>
  </form></Card>;
}
export function AppointmentChange({item,action,staff=false,close,onSaved,t=(v)=>v}) {
  const client=useQueryClient();
  const [date,setDate]=useState(''),[time,setTime]=useState(''),[reason,setReason]=useState('');
  const slotQuery=useApi(slotsPath(date,item.doctorId),{enabled:action==='reschedule'&&!!date});
  const mutation=useMutation({mutationFn:()=>{
    if(!staff)return patch('/patient-portal/bookings/'+encodeURIComponent(item.appointmentId),{action,date,time,reason});
    if(action==='reschedule')return patch('/appointments/'+item._id+'/reschedule',{date,time});
    return patch('/appointments/'+item._id+'/status',{status:({cancel:'cancelled',confirm:'confirmed',complete:'completed','no-show':'no-show'})[action]});
  },onSuccess:()=>{invalidateBooking(client);onSaved?.();close();}});
  return <Modal t={t} title={t(action[0].toUpperCase()+action.slice(1)+' appointment')} close={close}><p className="mb-3">{item.appointmentId} · {item.date} · {item.time}</p>
  <form className="grid gap-3" onSubmit={event=>{event.preventDefault();mutation.mutate();}}>
    {action==='reschedule'&&<><label>{t('New date')}<input type="date" min={clinicDate()} required value={date} onChange={event=>{setDate(event.target.value);setTime('');}}/></label><label>{t('New time')}<select required value={time} onChange={event=>setTime(event.target.value)}><option value="">{t('Select available time')}</option>{slotQuery.data?.slots?.map(value=><option key={value}>{value}</option>)}</select></label><Feedback t={t} error={slotQuery.error} loading={slotQuery.isFetching}/></>}
    {action==='cancel'&&!staff&&<label>{t('Reason (optional)')}<textarea maxLength="500" value={reason} onChange={event=>setReason(event.target.value)}/></label>}
    <Feedback t={t} error={mutation.error}/><Button primary type="submit" disabled={mutation.isPending||(action==='reschedule'&&!time)}>{t(action==='reschedule'?'Save new date and time':action[0].toUpperCase()+action.slice(1))}</Button>
  </form></Modal>;
}

