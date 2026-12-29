// Same-origin JSON requests to the FastAPI backend. Errors carry .status and, when the server gave one, .detail.
const base=(import.meta.env.VITE_API_BASE_URL||'').replace(/\/$/,'');
export async function request(path,body){
  const r=await fetch(base+path,{
    method:body===undefined?'GET':'POST',credentials:'same-origin',cache:'no-store',
    ...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),
  });
  if(!r.ok){
    const err=new Error('request');
    err.status=r.status;
    try{const d=(await r.json()).detail;if(typeof d==='string')err.detail=d}catch{/* no JSON body */}
    throw err;
  }
  return r.json();
}
