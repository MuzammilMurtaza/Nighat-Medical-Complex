import React from 'react';
import {useState} from 'react';
import {Button,Feedback} from './ui';
import {useToast} from './toast';

export function ReportForm({records,onDone,t=(v)=>v}) {
 const [progress,setProgress]=useState(null);
 const [error,setError]=useState(null);
 const [appointment,setAppointment]=useState('');
 const [file,setFile]=useState(null);
 const toast=useToast();
 function submit(event){
   event.preventDefault();setError(null);
   if(!file || file.size>10*1024*1024 || !/\.(pdf|jpe?g|png)$/i.test(file.name)){
     setError('Choose a PDF, JPEG or PNG file up to 10 MB.');return;
   }
   const data=new FormData();data.append('reportFile',file);
   const request=new XMLHttpRequest();
   request.open('POST','/api/patient-portal/reports');
   request.timeout=30000;
   request.setRequestHeader('X-NMC-Patient','1');
   request.setRequestHeader('X-NMC-Appointment',appointment);
   const fail=()=>{setProgress(null);setError('Upload could not be completed. Try again.');};
   request.onerror=request.ontimeout=fail;
   request.upload.onprogress=event=>{if(event.lengthComputable)setProgress(Math.round(event.loaded/event.total*100));};
   request.onload=()=>{
     setProgress(null);
     if(request.status!==201){try{setError(JSON.parse(request.responseText).message);}catch{setError('Upload failed.');}return;}
     setFile(null);toast(t('Medical report uploaded.'));onDone?.();
   };
   setProgress(0);
   request.send(data);
 }
 if(!records.length)return <p>{t('Verify an appointment before uploading medical reports.')}</p>;
 return <form className="grid gap-3" onSubmit={submit}><label>{t('Appointment')}<select aria-label={t('Appointment')} value={appointment} required onChange={event=>setAppointment(event.target.value)}><option value="">{t('Select appointment')}</option>{records.map(item=><option key={item.appointmentId}>{item.appointmentId}</option>)}</select></label><label>{t('Report file')}<input type="file" required accept=".pdf,.jpg,.jpeg,.png" onChange={event=>setFile(event.target.files[0])}/></label>{progress!==null&&<progress aria-label={t('Upload progress')} max="100" value={progress}/>}<Feedback t={t} error={error}/><Button primary type="submit" disabled={progress!==null||!file}>{t('Upload report')}</Button></form>;
}
