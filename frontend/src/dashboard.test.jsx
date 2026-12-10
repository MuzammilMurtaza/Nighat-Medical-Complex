// @vitest-environment jsdom
import React from 'react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {MemoryRouter,Route,Routes} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import Patient from './patient';
import Staff from './staff';
import {Toaster} from './toast';

const doctor={id:'fixture-doctor',name:'Fixture Doctor'};
const appointment={appointmentId:'NMC-FIXTURE',tokenNumber:'001',doctorName:doctor.name,patientName:'Test Patient',date:'2099-01-01',time:'9:00 AM',status:'confirmed'};
let requests;
let handlers;
function renderRoute(Component,url='/'){
 const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
 const result=render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}><Toaster><Component/></Toaster></MemoryRouter></QueryClientProvider>);
 return {...result,client};
}
beforeEach(()=>{
 requests=[];
 handlers={};
 localStorage.clear();
 HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
 vi.stubGlobal('fetch',vi.fn(async (url,options)=>{
   requests.push([url,options]);
   let value=handlers[url];
   if(typeof value==='function')value=value(options);
   if(url==='/api/auth/me'&&value===undefined)return new Response(JSON.stringify({success:false,message:'Staff sign-in required'}),{status:401});
   if(value instanceof Error)return new Response(JSON.stringify({success:false,message:value.message}),{status:503});
   const defaults={'/api/knowledge':{doctors:[doctor],schedule:{doctorId:doctor.id}},'/api/patient-portal/records':{verified:false,appointments:[],reports:[]},'/api/treatments':[]};
   return new Response(JSON.stringify({success:true,data:value??defaults[url]??{}}));
 }));
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('opens the unified patient workspace and changes language direction',async()=>{
 renderRoute(Patient);
 await screen.findByText('Verify access to see your records.');
 expect(screen.getByRole('heading',{name:'My Appointments'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'اردو',exact:true}));
 expect(document.documentElement.dir).toBe('rtl');
 expect(screen.getByRole('heading',{name:'مریض ڈیش بورڈ'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'English',exact:true}));
 expect(document.documentElement.dir).toBe('ltr');
});
it('keeps report upload locked for a guest and supports in-dashboard navigation',async()=>{
 renderRoute(Patient);
 fireEvent.click(screen.getByRole('button',{name:'Medical Reports',exact:true}));
 await screen.findByText('Verify an appointment before uploading medical reports.');
 expect(screen.queryByRole('button',{name:'Upload report'})).toBeNull();
});
it('submits a scoped appointment access request without persisting the key',async()=>{
 renderRoute(Patient);
 fireEvent.click(await screen.findByRole('button',{name:'Verify appointment access'}));
 const dialog=screen.getByRole('dialog');
 fireEvent.change(within(dialog).getByLabelText('Appointment reference'),{target:{value:appointment.appointmentId}});
 fireEvent.change(within(dialog).getByLabelText('Access key'),{target:{value:'a'.repeat(64)}});
 fireEvent.click(within(dialog).getByRole('button',{name:'Verify',exact:true}));
 await waitFor(()=>expect(requests.some(([url,options])=>url.endsWith('/verify')&&options.method==='POST')).toBe(true));
 expect(JSON.stringify(localStorage)).not.toContain('a'.repeat(64));
});
it('renders an authorized appointment and submits its cancellation',async()=>{
 handlers['/api/patient-portal/records']={verified:true,appointments:[appointment],reports:[]};
 renderRoute(Patient);
 await screen.findByText(/NMC-FIXTURE/);
 fireEvent.click(screen.getByRole('button',{name:'Cancel',exact:true}));
 fireEvent.click(within(screen.getByRole('dialog')).getByRole('button',{name:'Cancel',exact:true}));
 await waitFor(()=>expect(requests.some(([url,options])=>url.endsWith('/bookings/NMC-FIXTURE')&&JSON.parse(options.body).action==='cancel')).toBe(true));
});
it('shows the API error and permits retrying patient records',async()=>{
 handlers['/api/patient-portal/records']=new Error('Test connection failure');
 renderRoute(Patient);
 await screen.findByRole('alert');
 expect(screen.getByText('Test connection failure')).toBeTruthy();
 expect(screen.getByRole('button',{name:'Refresh',exact:true})).toBeTruthy();
});
it('redirects unauthenticated staff deep links to sign-in',async()=>{
 const StaffRoutes=()=> <Routes><Route path="/admin/*" element={<Staff/>}/></Routes>;
 renderRoute(StaffRoutes,'/admin/appointments');
 await screen.findByRole('heading',{name:/Staff sign-in/});
 expect(screen.queryByRole('heading',{name:'Clinic operations'})).toBeNull();
});

