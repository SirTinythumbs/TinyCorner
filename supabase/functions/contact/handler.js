const origins=['https://tinythumbs.blog','https://admin.tinythumbs.blog']
const topics=['Bug report','Catalog correction','Feature request','General message']
const signatures={
  'image/png':['png','\x89PNG\r\n\x1a\n'],
  'image/jpeg':['jpg','\xff\xd8\xff'],
  'image/webp':['webp','RIFF']
}

async function attachment(file,index){
  if(!file.size||!Object.hasOwn(signatures,file.type))return null
  const [extension,magic]=signatures[file.type]
  const bytes=new Uint8Array(await file.arrayBuffer())
  const header=String.fromCharCode(...bytes.subarray(0,12))
  if(!header.startsWith(magic)||(extension==='webp'&&header.slice(8)!=='WEBP'))return null
  const chunks=[]
  for(let i=0;i<bytes.length;i+=24576){
    chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))))
  }
  return {filename:'screenshot-'+(index+1)+'.'+extension,content:chunks.join('')}
}

export function contactHandler(key,send=fetch){
  // Best-effort throttling within a warm worker. No message data is logged.
  const attempts=new Map()
  return async req=>{
    const origin=req.headers.get('origin')
    if(!origins.includes(origin))return new Response(null,{status:403})
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'content-type, apikey',
      'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store',Vary:'Origin'}
    const reply=(status,id)=>Response.json({id},{status,headers})
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
    if(req.method!=='POST')return reply(405)
    if(!key)return reply(503)
    if(!req.headers.get('content-type')?.startsWith('multipart/form-data;'))return reply(415)
    const length=Number(req.headers.get('content-length'))
    if(!length)return reply(411)
    if(length>10100000)return reply(413)
    const now=Date.now()
    for(const [ip,a] of attempts)if(now>=a.until)attempts.delete(ip)
    const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]||'unknown'
    const limit=attempts.get(ip)||{count:0,until:now+60000}
    if(++limit.count>5||attempts.size>=1000)return reply(429)
    attempts.set(ip,limit)
    const data=await req.formData().catch(()=>null)
    if(!data||data.get('website'))return reply(400)
    const [topic,subject,message,email,ref]=['topic','subject','message','email','ref'].map(k=>data.get(k)??'')
    if(!topics.includes(topic)||typeof subject!=='string'||typeof message!=='string'||typeof email!=='string'||
      !subject.trim()||subject.length>120||!message.trim()||message.length>5000||
      /[\x00-\x1f\x7f]/.test(subject+email)||email.length>254||
      (email&&!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email))||
      !/^[a-f0-9-]{36}$/.test(ref))return reply(400)
    const files=data.getAll('screenshot')
    if(files.length>5||files.some(f=>typeof f==='string')||(files.length&&topic!=='Bug report'))return reply(400)
    if(files.reduce((sum,f)=>sum+f.size,0)>10000000)return reply(413)
    const attachments=await Promise.all(files.map(attachment))
    if(attachments.includes(null))return reply(415)
    const mail={from:'Tinythumbs <contact@tinythumbs.blog>',to:['reg@sirtinythumbs.com'],
      subject:'[Tinythumbs · '+topic+'] '+subject.trim(),text:message.trim(),
      ...(email&&{reply_to:email}),...(files.length&&{attachments})}
    try{
      const response=await send('https://api.resend.com/emails',{
        method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
        headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'contact/'+ref},
        body:JSON.stringify(mail)
      })
      const result=await response.json().catch(()=>null)
      if(response.ok&&typeof result?.id==='string'&&result.id)return reply(202,result.id)
      console.warn('Contact submission failed',response.status)
      return reply(response.status===429?429:502)
    }catch{return reply(504)}
  }
}
