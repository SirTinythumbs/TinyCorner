import {deviceKey,normalize} from '../../../lib.js'

const clean=s=>normalize(s.replaceAll('+',' plus '))
const addOns=/\b(?:accessor(?:y|ies)|case|bag|grip|screen protector|skin|shell|dock|charger|adapter|cable|parts|replacement|stand|sd card|box only|manual only|repair|for parts|broken)\b/i
function matches(title,device,catalog,exact=false){
  if(typeof title!=='string'||addOns.test(title))return false
  const name=clean(title),model=clean(device.brand+device.name)
  if(!model||!name.includes(model))return false
  if(exact)return [model,model+'system',model+'console',model+'handheld',model+'handheldconsole'].includes(name)
  const suffix=name.slice(name.indexOf(model)+model.length)
  if(/^(?:pro|plus|lite|mini|max|ultra|portal|flip|v\d)/.test(suffix))return false
  if(/^\d/.test(suffix)&&!/^\d+(?:gb|tb|inch|ram|bit)/.test(suffix))return false
  return !catalog.some(other=>{
    const key=clean(other.brand+other.name)
    return key.length>model.length&&key.startsWith(model)&&name.includes(key)
  })
}

export function ebayItems(result,device,catalog,sandbox=false){
  const items=[],seen=new Set()
  for(const row of result.itemSummaries||[]){
    if(!matches(row.title,device,catalog)||row.price?.currency!=='USD'||Date.parse(row.itemEndDate)<=Date.now())continue
    const price=Number(row.price.value)
    if(!(price>0&&Number.isFinite(price)))continue
    let url
    try{url=new URL(row.itemWebUrl)}catch{continue}
    const domain=sandbox?'sandbox.ebay.com':'ebay.com'
    if(url.protocol!=='https:'||url.port||url.username||url.password||
      ![domain,'www.'+domain].includes(url.hostname)||!url.pathname.startsWith('/itm/'))continue
    const key=row.itemId||url.pathname
    if(seen.has(key))continue
    seen.add(key)
    items.push({title:row.title,url:url.href,price,condition:row.condition||'See listing'})
    if(items.length===5)break
  }
  return items
}
export function chartItem(result,device){
  if(result.status!=='success')throw Error('Price guide unavailable')
  if(!/^\d+$/.test(result.id)||!matches(result['product-name'],device,[],true))return null
  const item={name:result['product-name'],url:'https://www.pricecharting.com/game/'+result.id}
  for(const [label,key] of Object.entries({loose:'loose',cib:'cib',new:'new',graded:'graded',box:'box-only',manual:'manual-only'})){
    const cents=Number(result[key+'-price'])
    if(Number.isSafeInteger(cents)&&cents>0)item[label]=cents/100
  }
  return item
}

export function marketClient(env,request=fetch,{sandbox=false}={}){
  const ebay=sandbox?'https://api.sandbox.ebay.com':'https://api.ebay.com'
  const credential=field=>env((sandbox?'EBAY_SANDBOX_':'EBAY_')+field)
  let authorization,expires=0
  const configured=source=>source==='ebay'?Boolean(credential('CLIENT_ID')&&credential('CLIENT_SECRET')):
    source==='pricecharting'&&env('PRICECHARTING_PUBLIC_DISPLAY')==='approved'&&Boolean(env('PRICECHARTING_TOKEN'))
  async function json(url,options={}){
    const response=await request(url,{...options,redirect:'error',signal:AbortSignal.timeout(6000)})
    if(!response.ok)throw Error('Market lookup failed')
    return response.json()
  }
  async function lookup(source,device,catalog){
    if(!configured(source))return {status:'unconfigured'}
    const q=device.brand+' '+device.name
    const out={status:'ok',model:deviceKey(device),checked:new Date().toISOString()}
    if(source==='pricecharting'){
      const params=new URLSearchParams({t:env('PRICECHARTING_TOKEN'),q})
      const result=await json('https://www.pricecharting.com/api/product?'+params)
      return {...out,item:chartItem(result,device)}
    }
    if(!authorization||expires<Date.now()){
      const token=await json(ebay+'/identity/v1/oauth2/token',{
        method:'POST',headers:{Authorization:'Basic '+btoa(credential('CLIENT_ID')+':'+credential('CLIENT_SECRET')),
          'Content-Type':'application/x-www-form-urlencoded'},
        body:new URLSearchParams({grant_type:'client_credentials',scope:'https://api.ebay.com/oauth/api_scope'})})
      if(!token.access_token)throw Error('No access')
      authorization='Bearer '+token.access_token
      expires=Date.now()+Math.max(0,(token.expires_in||0)-90)*1000
    }
    // The default order is Best Match. Filter accessories before truncating.
    const params=new URLSearchParams({q,category_ids:'139971',limit:'50'})
    const result=await json(ebay+'/buy/browse/v1/item_summary/search?'+params,
      {headers:{Authorization:authorization,'X-EBAY-C-MARKETPLACE-ID':'EBAY_US'}})
    return {...out,sandbox,items:ebayItems(result,device,catalog,sandbox)}
  }
  return {lookup,configured}
}
