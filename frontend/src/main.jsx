import React, { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from './toast.jsx';
import './style.css';

const Patient = lazy(()=>import('./patient.jsx'));
const Staff = lazy(()=>import('./staff.jsx'));
const client = new QueryClient({ defaultOptions:{queries:{retry:false,staleTime:5000}} });
class Boundary extends React.Component {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<main className="p-8" role="alert">The dashboard could not load. <button onClick={()=>window.location.reload()}>Reload</button></main>:this.props.children;}
}
createRoot(document.getElementById('root')).render(<Boundary><QueryClientProvider client={client}><BrowserRouter><Toaster><Suspense fallback={<p role="status" className="p-8">Loading dashboard…</p>}><Routes>
  <Route path="/" element={<Patient/>}/><Route path="/patient" element={<Patient/>}/><Route path="/patient/index.html" element={<Patient/>}/>
  <Route path="/admin/*" element={<Staff/>}/><Route path="*" element={<Navigate to="/" replace/>}/>
</Routes></Suspense></Toaster></BrowserRouter></QueryClientProvider></Boundary>);

