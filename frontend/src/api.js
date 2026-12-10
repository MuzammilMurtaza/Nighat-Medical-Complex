import { useQuery } from '@tanstack/react-query';

export async function api(path, { method = 'GET', body, signal, headers = {} } = {}) {
  const multipart = body instanceof FormData;
  const response = await fetch('/api' + path, {
    method, signal, cache:'no-store', credentials:'same-origin',
    headers:{ 'X-NMC-Patient':'1', 'X-NMC-Admin':'1', ...(body && !multipart && {'Content-Type':'application/json'}), ...headers },
    body: body && (multipart ? body : JSON.stringify(body))
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success) {
    throw Object.assign(new Error(result?.message || (response.status === 429 ? 'Too many requests. Try again shortly.' : 'Clinic service is unavailable.')), {status:response.status});
  }
  return result.data;
}
export function useApi(path, query = {}) {
  return useQuery({ queryKey:[path], queryFn:({signal}) => api(path,{signal}), ...query });
}
export const post = (path,body,headers) => api(path,{method:'POST',body,headers});
export const patch = (path,body) => api(path,{method:'PATCH',body});
export const clinicDate = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const accessKey = () => Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
export function slotsPath(date,doctorId) {
  return '/appointments/slots?' + new URLSearchParams({date,doctorId:doctorId || ''});
}
export function invalidateBooking(client) {
  return client.invalidateQueries({predicate:({queryKey:[key]}) => ['/appointments','/patient-portal/records','/dashboard','/leads'].some(prefix=>key.startsWith(prefix))});
}

