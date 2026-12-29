import https from 'node:https'
import {lookup} from 'node:dns/promises'
import {safeUrl} from '../lib.js'

const blocked=/^(?:0|10|127|22[4-9]|23\d|24\d|25[0-5])\.|^(?:100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])|169\.254|172\.(?:1[6-9]|2\d|3[01])|192\.(?:0\.(?:0|2)|88|168)|198\.(?:1[89]|51\.100)|203\.0\.113)\./
export async function download(raw, redirects=3) {
  const url=new URL(safeUrl(raw))
  const {address}=await lookup(url.hostname,{family:4})
  if(blocked.test(address))throw Error('Public websites only.')
  const response=await new Promise((resolve,reject)=>{
    const req=https.get(url,{
      agent:false,family:4,lookup:(_host,_opts,done)=>done(null,address,4),
      headers:{'User-Agent':'Tinythumbs/1.0 (personal handheld catalog)','Accept-Encoding':'identity'},
      signal:AbortSignal.timeout(12000)
    },resolve)
    req.on('error',reject)
  })
  if(response.statusCode!==200){
    response.resume()
    if(redirects && [301,302,303,307,308].includes(response.statusCode)&&response.headers.location)
      return download(new URL(response.headers.location,url).href,redirects-1)
    throw Error('Website returned '+response.statusCode)
  }
  const chunks=[]
  let total=0
  for await(const chunk of response){
    total+=chunk.length
    if(total>8*1024*1024)throw Error('Response too large.')
    chunks.push(chunk)
  }
  return {body:Buffer.concat(chunks).toString('utf8'),url:url.href}
}
