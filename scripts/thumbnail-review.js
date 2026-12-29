import {readFileSync,writeFileSync,renameSync} from 'node:fs'

// Local preview only. Each request changes one known device, so two open
// tabs can't overwrite each other's lists with stale copies.
export function thumbnailReview(devices,file){
  const thumbnails=devices.map(({id,name,brand,image})=>({id,name,brand,image}))
  const ids=new Set(devices.map(d=>d.id))
  const temp=new URL(file.href+'.tmp')
  return (req,res,params)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json')
    const write=req.method==='PUT'
    if(req.headers['x-tinythumbs']!=='1'||(write
      ?req.headers.origin!=='http://'+req.headers.host
      :req.method!=='GET'))return res.writeHead(403).end()
    const id=params.get('id'),redo=params.get('redo')
    if(write&&(!ids.has(id)||!['0','1'].includes(redo)))return res.writeHead(400).end()
    try{
      let list=[]
      try{list=JSON.parse(readFileSync(file,'utf8'))}
      catch(e){if(e.code!=='ENOENT')throw e}
      if(!Array.isArray(list)||!list.every(key=>typeof key==='string'))throw Error('Invalid redo list')
      const marked=new Set(list)
      if(write){
        if(redo==='1')marked.add(id)
        else marked.delete(id)
        writeFileSync(temp,JSON.stringify([...marked].sort(),null,2)+'\n')
        renameSync(temp,file)
      }
      res.end(JSON.stringify({devices:write?undefined:thumbnails,marked:[...marked].filter(key=>ids.has(key))}))
    }catch{res.writeHead(500).end()}
  }
}
