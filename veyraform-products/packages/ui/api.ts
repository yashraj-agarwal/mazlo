let csrf='';
export class ApiError extends Error { constructor(message:string,public fields:Record<string,string>={},public status=400){super(message);} }
export async function request<T=any>(path:string,init:RequestInit={}):Promise<T>{
  const headers=new Headers(init.headers);
  if(init.body && !(init.body instanceof FormData))headers.set('Content-Type','application/json');
  if(!['GET','HEAD'].includes(init.method||'GET'))headers.set('X-CSRF-Token',csrf);
  const response=await fetch(path,{...init,headers,credentials:'same-origin'});
  const data=await response.json().catch(()=>({error:{message:'The server returned an unexpected response.'}}));
  if(!response.ok)throw new ApiError(data.error?.message||'Request failed.',data.error?.fields,response.status);
  if(data.csrfToken)csrf=data.csrfToken;
  return data;
}
export function productApi(id:string){return <T=any>(path:string,init?:RequestInit)=>request<T>(`/api/${id}${path}`,init);}
