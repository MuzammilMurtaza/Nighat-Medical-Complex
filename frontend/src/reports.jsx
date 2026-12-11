import React from 'react';
import {useState} from 'react';
import {Button,Feedback} from './ui';
import {useToast} from './toast';
import {accessKey,useApi} from './api';

const directLimit = 4 * 1024 * 1024;

export function ReportDownload({href,name,size,children}) {
 const toast=useToast();
 const [busy,setBusy]=useState(false);
 async function download(event) {
   if (!(size>directLimit)) return;
   event.preventDefault();
   if (busy) return;
   setBusy(true);
   try {
     const parts=[];
     for(let start=0;start<size;start+=directLimit) {
       const end=Math.min(size,start+directLimit)-1;
       const response=await fetch(href,{headers:{Range:'bytes='+start+'-'+end}});
       if (response.status!==206 || response.headers.get('Content-Range')!=='bytes '+start+'-'+end+'/'+size) throw new Error();
       parts.push(await response.blob());
     }
     const url=URL.createObjectURL(new Blob(parts));
     const link=document.createElement('a');
     link.href=url;
     link.download=name;
     link.click();
     setTimeout(()=>URL.revokeObjectURL(url),1000);
   } catch { toast('Report download could not be completed.'); }
   finally {setBusy(false);}
 }
 return <a className="text-teal underline" href={href} onClick={download} aria-busy={busy}>{children||name}</a>;
}

export function ReportForm({records,onDone,t=(v)=>v}) {
 const [progress,setProgress]=useState(null);
 const [error,setError]=useState(null);
 const [appointment,setAppointment]=useState('');
 const [file,setFile]=useState(null);
 const toast=useToast();
 const config=useApi('/report-config',{enabled:records.length>0});
 function send(path,data,onProgress) {
   return new Promise((resolve,reject)=>{
     const request=new XMLHttpRequest();
     request.open('POST',path);
     request.timeout=30000;
     request.setRequestHeader('X-NMC-Patient','1');
     request.setRequestHeader('X-NMC-Appointment',appointment);
     const fail=()=>reject(new Error('Upload could not be completed. Try again.'));
     request.onerror=request.ontimeout=fail;
     request.upload.onprogress=event=>{if(event.lengthComputable)onProgress(event.loaded/event.total);};
     request.onload=()=>{
       if(request.status===200||request.status===201) return resolve(request.status);
       let message='Upload failed.';
       try {message=JSON.parse(request.responseText).message || message;} catch { /* Non-JSON platform errors. */ }
       reject(new Error(message));
     };
     request.send(data);
   });
 }
 async function submit(event){
   event.preventDefault();setError(null);
   const { maxUploadBytes,directUploadBytes,chunkBytes }=config.data || {};
   if (!maxUploadBytes) return;
   if(!file || !/\.(pdf|jpe?g|png)$/i.test(file.name)) {
     setError('Choose a PDF, JPEG or PNG file.');return;
   }
   if(file.size>maxUploadBytes) {
     setError('The selected report exceeds the configured upload limit.');return;
   }
   const path='/api/patient-portal/reports';
   setProgress(0);
   try {
     if (file.size<=directUploadBytes) {
       const data=new FormData();
       data.append('reportFile',file);
       await send(path,data,fraction=>setProgress(Math.round(fraction*100)));
     } else {
       const uploadId=accessKey();
       for(let start=0;start<file.size;start+=chunkBytes){
         const data=new FormData();
         const chunk=file.slice(start,start+chunkBytes);
         data.append('uploadId',uploadId);
         data.append('part',String(start/chunkBytes));
         data.append('size',String(file.size));
         data.append('fileName',file.name);
         const extension=file.name.split('.').at(-1).toLowerCase();
         data.append('mimeType',file.type || (extension==='pdf'?'application/pdf':extension==='png'?'image/png':'image/jpeg'));
         data.append('chunk',chunk);
         const status=await send(path+'/parts',data,fraction=>setProgress(Math.round((start+chunk.size*fraction)/file.size*100)));
         if(status===201)break;
       }
     }
     setFile(null);toast(t('Medical report uploaded.'));onDone?.();
   } catch (failure) {setError(failure.message);}
   finally {setProgress(null);}
 }
 if(!records.length)return <p>{t('Verify an appointment before uploading medical reports.')}</p>;
 return <form className="grid gap-3" onSubmit={submit}><label>{t('Appointment')}<select aria-label={t('Appointment')} value={appointment} required onChange={event=>setAppointment(event.target.value)}><option value="">{t('Select appointment')}</option>{records.map(item=><option key={item.appointmentId}>{item.appointmentId}</option>)}</select></label><label>{t('Report file')}<input type="file" required accept=".pdf,.jpg,.jpeg,.png" onChange={event=>setFile(event.target.files[0])}/></label>{progress!==null&&<progress aria-label={t('Upload progress')} max="100" value={progress}/>}<Feedback t={t} error={error||config.error} loading={config.isLoading}/><Button primary type="submit" disabled={progress!==null||!file||!config.data}>{t('Upload report')}</Button></form>;
}
