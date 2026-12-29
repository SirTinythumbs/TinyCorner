import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {historyFile,recordPrices} from '../price-history.js'

export async function saveHistory(catalog,shopping,seed,root='.'){
  await mkdir(join(root,'history'),{recursive:true})
  for(const d of catalog){
    const path=join(root,historyFile(d))
    let previous
    try{previous=JSON.parse(await readFile(path,'utf8'))}
    catch(error){
      if(error.code!=='ENOENT')throw error
      previous=seed[d.id]
    }
    const record=recordPrices(previous,d,shopping)
    if(Object.keys(record.stores).length)await writeFile(path,JSON.stringify(record)+'\n')
  }
}
