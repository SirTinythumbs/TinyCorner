// GitHub enforces repository access. The site has no built-in write credentials.
const owner=20562923, repo='/repos/SirTinythumbs/TinyCorner', file=repo+'/contents/data/overrides.json'
async function request(token,path,body){
  const response=await fetch('https://api.github.com'+path,{
    method:body?'PUT':'GET',cache:'no-store',redirect:'error',credentials:'omit',
    signal:AbortSignal.timeout(25000),referrerPolicy:'no-referrer',
    headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json',...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{})
  }).catch(()=>{throw Error('GitHub did not respond. Check your connection and reload before retrying.')})
  if(response.status===409||response.status===422)throw Error('The shared file changed or GitHub rejected this update. Reload and check the latest version before editing.')
  if(response.status===401)throw Error('GitHub sign-in expired or was rejected. Sign in again.')
  if(!response.ok)throw Error('GitHub refused access. Check TinyCorner contents permissions and branch rules.')
  return response.json()
}
function encode(data){
  const bytes=new TextEncoder().encode(JSON.stringify(data,null,2)+'\n')
  if(bytes.length>950000)throw Error('The shared file is too large. Reduce the import size.')
  let raw=''
  for(const byte of bytes)raw+=String.fromCharCode(byte)
  return btoa(raw)
}
export async function connect(token){
  const identity=await request(token,'/user')
  if(identity.id!==owner)throw Error('Only the TinyCorner owner can publish changes.')
  const repository=await request(token,repo)
  if(repository.id!==1515779035||repository.owner?.id!==owner||!repository.permissions?.push)
    throw Error('The owner needs write access to TinyCorner.')
  const remote=await request(token,file+'?ref=main')
  const state=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(remote.content),c=>c.charCodeAt(0))))
  let sha=remote.sha,busy=false
  return {state,async publish(next,message){
    if(busy)throw Error('Another save is in progress.')
    busy=true
    try{
      const user=await request(token,'/user')
      if(user.id!==owner)throw Error('Please sign in as the TinyCorner owner.')
      const result=await request(token,file,{content:encode(next),message,sha,branch:'main'})
      sha=result.content.sha
    }finally{busy=false}
  }}
}
