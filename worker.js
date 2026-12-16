// Voxel Commons AI 중계 서버 (Cloudflare Workers). 관리자 키는 서버 비밀값에만 두고 사용자에게 노출하지 않습니다.
// 설정(Variables and Secrets):  GROQ_API_KEY (Secret, 필수) / MODEL (선택) / ALLOW_ORIGIN (선택: 게임을 올린 사이트 주소, 기본 *)
const hits=new Map(); // IP별 요청 기록 (인스턴스 단위의 간이 제한)
const LIMIT=20, WINDOW=10*60*1000;
export default{async fetch(req,env){
 const allow=env.ALLOW_ORIGIN||'*',origin=req.headers.get('origin')||'';
 const cors={'access-control-allow-origin':allow==='*'?'*':allow,'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type',vary:'origin'};
 const out=(o,st=200)=>new Response(JSON.stringify(o),{status:st,headers:{...cors,'content-type':'application/json'}});
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return out({error:'POST만 지원합니다'},405);
 if(allow!=='*'&&origin!==allow)return out({error:'허용되지 않은 사이트입니다'},403);
 if(!env.GROQ_API_KEY)return out({error:'서버에 GROQ_API_KEY가 설정되지 않았습니다'},500);
 const ip=req.headers.get('cf-connecting-ip')||'x',now=Date.now(),h=(hits.get(ip)||[]).filter(t=>now-t<WINDOW);
 if(h.length>=LIMIT)return out({error:'요청이 너무 많아요. 잠시 후 다시 시도해 주세요.'},429);h.push(now);hits.set(ip,h);
 let b;try{b=await req.json()}catch(_){return out({error:'잘못된 요청'},400)}
 const system=String(b.system||'').slice(0,5000),user=String(b.user||'').slice(0,1500);if(!user)return out({error:'내용이 없어요'},400);
 const call=async js=>fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+env.GROQ_API_KEY},
  body:JSON.stringify(Object.assign({model:env.MODEL||'llama-3.3-70b-versatile',max_tokens:4000,temperature:.4,messages:[{role:'system',content:system},{role:'user',content:user}]},js?{response_format:{type:'json_object'}}:{}))});
 let r=await call(!!b.json);if(r.status==400&&b.json)r=await call(false);
 const j=await r.json().catch(()=>({}));if(!r.ok)return out({error:(j.error&&j.error.message)||('AI 서버 오류 '+r.status)},502);
 return out({text:j.choices[0].message.content});
}};
