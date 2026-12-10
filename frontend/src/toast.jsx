import React from 'react';
import { createContext, useContext, useState } from 'react';

const Notification = createContext(()=>{});
export function Toaster({children}) {
  const [message,setMessage] = useState('');
  return <Notification.Provider value={setMessage}>{children}<aside aria-live="polite" className="fixed inset-x-4 bottom-4 z-40 mx-auto w-fit max-w-[90vw]">{message&&<div className="flex gap-4 rounded-lg bg-deep p-3 text-white shadow-lg">{message}<button onClick={()=>setMessage('')} aria-label="Dismiss notification">×</button></div>}</aside></Notification.Provider>;
}
export const useToast = () => useContext(Notification);

