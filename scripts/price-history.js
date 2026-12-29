import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {historyFile,recordPrices,annotatePrices} from '../price-history.js'

// The first two updates snapshots with accessory data predate the recorder.
// Merge only into archives that haven't been migrated yet.
const initial=JSON.parse(await readFile(new URL('../data/accessory-seed.json',import.meta.url),'utf8'))
// Actual option checks from updates commits 71008aa through 6c16348.
const variantSeed=JSON.parse(await readFile(new URL('../data/variant-seed.json',import.meta.url),'utf8'))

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
    const seedItem=initial[d.id]
    if(seedItem&&!previous?.accessories&&(!previous||previous.model===seedItem.model)){
      previous={...seedItem,...previous}
    }
    const baseline=variantSeed[d.id]
    if(baseline&&!previous?.variants&&(!previous||previous.model===baseline.model)){
      previous={...baseline,...previous}
    }
    annotatePrices(previous,d,shopping)
    const record=recordPrices(previous,d,shopping)
    if(Object.keys(record.stores).length||Object.keys(record.accessories).length||Object.keys(record.variants).length)await writeFile(path,JSON.stringify(record)+'\n')
  }
}
