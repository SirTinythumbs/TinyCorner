// Geekbench Browser v6 CPU run ID, reference device, single-core, multi-core.
// Use a consistent reference per chipset, even when several handhelds share it.
const results = new Map([
  ['Snapdragon 8 Elite', [19428417, 'AYANEO Pocket FIT Elite', 3034, 8448]],
  ['Snapdragon 8 Gen 2', [19640910, 'AYN Thor', 2028, 5488]],
  ['Snapdragon 865', [19546029, 'Retroid Pocket 5', 1210, 3525]],
  ['Snapdragon 662', [18500122, 'Xiaomi Poco M3', 337, 1155]],
  ['Snapdragon 8+ Gen 1', [18569609, 'Nothing Phone (2)', 1676, 4425]],
  ['Snapdragon G1 Gen 2', [13146380, 'Retroid Pocket Classic', 999, 2298]],
  ['Snapdragon G2 Gen 2', [19615408, 'Anbernic RG DDS', 1869, 5022]],
  ['Snapdragon G3x Gen 2', [17147295, 'AYANEO Pocket DS', 1983, 5221]],
  ['Snapdragon G3 Gen 3', [15780039, 'AYANEO Pocket FIT', 2234, 6988]],
  ['Dragonwing Q-7790', [19557646, 'Retroid Pocket Duo', 1326, 3544]],
  ['Dragonwing Q8', [18803777, 'AYN Odin 3', 3062, 9351]],
  ['QCS8550', [19473364, 'Retroid Pocket 6', 2039, 5568]],
  ['Dimensity 8300', [16056063, 'Anbernic RG477M', 1460, 4447]],
  ['Dimensity 1100', [10695235, 'Retroid Pocket 4 Pro', 984, 3407]],
  ['Dimensity 900', [7280207, 'AYN Odin Lite', 909, 2254]],
  ['Unisoc T618', [12419776, 'Anbernic RG405M', 455, 1617]],
  ['Unisoc T820', [13493572, 'Anbernic RG406V', 851, 2471]],
  ['Helio G85', [19484202, 'KONKR Pocket Block', 444, 1354]],
  ['Helio G99', [19420450, 'Xiaomi 2312FPCA6G', 720, 2031]],
  ['Helio G90T', [17170924, 'AYANEO Pocket Air Mini', 679, 1824]],
  ['Rockchip RK3399', [16572700, 'ROCK PI 4A', 288, 758]],
  ['Rockchip RK3562', [18099197, 'incar CP20 Pro', 175, 442]],
  ['Rockchip RK3566', [12636262, 'Orange Pi 3B', 210, 529]],
  ['Rockchip RK3568', [19281128, 'Anbernic RG DS', 204, 505]],
  ['Rockchip RK3576', [19541700, 'Quectel PI M2', 375, 1401]],
  ['Allwinner A523', [18870712, 'PRITOM L8', 229, 852]],
  ['Allwinner H700', [13458362, 'Anbernic RG35XX H', 116, 101, 'Linux preview • unusually low multi-core result']],
  ['Amlogic A311D', [16785368, 'Libre Computer AML-A311D-CC', 366, 841, 'Linux preview']]
])

// Geekbench 6 Vulkan run ID, points, reported GPU and device if different
// from the CPU test. Keep results from other APIs out of this scale.
const vulkan = new Map([
  ['Snapdragon 8 Elite', [6961151, 25275, 'Adreno 830']],
  ['Snapdragon 8 Gen 2', [7009145, 9993, 'Adreno 740']],
  ['Snapdragon 865', [5528147, 3455, 'Adreno 650']],
  ['Snapdragon 662', [4870798, 478, 'Adreno 610']],
  ['Snapdragon 8+ Gen 1', [6878014, 6766, 'Adreno 730']],
  ['Snapdragon G2 Gen 2', [7021261, 9331, 'Adreno 22']],
  ['Snapdragon G3x Gen 2', [6042739, 12889, 'Adreno 740']],
  ['Snapdragon G3 Gen 3', [5473637, 18539, 'Adreno 750']],
  ['Dragonwing Q-7790', [7002733, 6701, 'Adreno 722']],
  ['Dragonwing Q8', [6611174, 25316, 'Adreno 830']],
  ['QCS8550', [6571415, 9853, 'Adreno 740']],
  ['Dimensity 8300', [6991500, 9634, 'Mali-G615 MC6']],
  ['Dimensity 1100', [3375554, 4852, 'Mali-G77 MC9']],
  ['Dimensity 900', [4395305, 2295, 'Mali-G68 MC4', 'OPPO CPH2251']],
  ['Unisoc T618', [2321593, 1058, 'Mali-G52']],
  ['Unisoc T820', [4654658, 2262, 'Mali-G57']],
  ['Helio G85', [6976485, 1015, 'Mali-G52 MC2']],
  ['Helio G99', [6803586, 971, 'Mali-G57 MC2', 'Samsung Galaxy A15']],
  ['Helio G90T', [4164337, 1865, 'Mali-G76 MC4', 'Xiaomi Redmi Note 8 Pro']],
  ['Rockchip RK3566', [4899917, 453, 'Mali-G52', 'Anbernic RK3566']],
  ['Rockchip RK3568', [6921103, 448, 'Mali-G52']],
  ['Rockchip RK3576', [6271526, 1802, 'Mali-G52', 'RK3576 · GammaOS Next Lite']],
  ['Allwinner A523', [6500024, 476, 'Mali-G57', 'HISORL TB02']]
])

// Fixed Snapdragon 865 reference (Pocket 5). The index is independent of
// the compared devices and never mixes raw GPU and CPU point scales.
const referenceCPU = Math.sqrt(1210 * 3525)
const referenceGPU = 3455
export function chipsetScore(single,multi,gpu){
  if(![single,multi,gpu].every(x=>Number.isFinite(x)&&x>0))return
  const cpuRatio = Math.sqrt(single*multi)/referenceCPU
  return Math.round(1000*Math.sqrt(cpuRatio*(gpu/referenceGPU)))
}

export const benchmarkKey = s => s.trim().toLowerCase().replace(/^(qualcomm|mediatek)\s+/,'')
  .replace(/^unisoc tiger /,'unisoc ').replace(/[\s®™-]/g,'')
const key = benchmarkKey
const names = new Map([...results.keys()].map(name=>[key(name),name]))

// Only infer unambiguous chip names. A different configuration must not
// inherit the base model's results, even when its name begins identically.
export function inferChip(text){
  const value=String(text||'').replace(/[®™]/g,' ').replace(/\s+/g,' ')
  if(/\b(?:versus|vs\.?|compared|comparison|faster than|rumou?r|upgrade from)\b|\d\s*\/\s*\d/i.test(value))return
  const found=new Set()
  const chips=/\b(?:Snapdragon\s*(?:[0-9]s?\+?\s*Gen\s*\d+|8\s*Elite(?:\s*Gen\s*\d+)?|\d{3}G?\+?)|(?:Snapdragon\s*)?G[123]x?\s*Gen\s*\d+|(?:Dimensity|Helio|Unisoc(?: Tiger)?)\s*[A-Z]?\d{2,5}[A-Z]?|(?:Rockchip\s*)?RK\d{4}[A-Z]?|Allwinner\s*[A-Z]\d{2,4}[A-Z]?|(?:Dragonwing\s*)?QCS\d{4})\b(?!\s*(?:\+|Plus\b|Ultra\b|Extreme\b|Pro\b|for Galaxy\b|Gen\s*\d))/ig
  for(let [match] of value.matchAll(chips)){
    if(/^G[123]/i.test(match))match='Snapdragon '+match
    if(/^RK/i.test(match))match='Rockchip '+match
    found.add(names.get(key(match))||match)
  }
  if(/^KONKR Pocket FIT 8 Elite$/i.test(value.trim()))found.add('Snapdragon 8 Elite')
  if(found.size===1)return [...found][0]
}

export function withChip(d,hints={}){
  if(d.chip&&d.chip!=='Unknown')return d
  const hint=hints[d.id]
  const chip=(hint?.url===d.url&&hint?.model===d.brand+' '+d.name&&hint.chip)||inferChip(d.brand+' '+d.name)
  return chip?{...d,chip}:d
}

const valid=n=>Number.isSafeInteger(n)&&n>0
export function benchmarks(chip,imports={}){
  const parts = (chip || 'Unknown').split('/').map(s=>s.trim())
  const family = parts[0].match(/(?:Snapdragon|Dimensity|Helio|Rockchip)\s/i)?.[0]
  return parts.map(part=>{
    const full=/^rk\d+$/i.test(part)?'Rockchip '+part:
      family&&/^\d/.test(part)?family+part:part
    const name=names.get(key(full))||full||'Unknown'
    const row=Object.hasOwn(imports,key(name))?imports[key(name)]:null
    const run={name}
    const [id,device,single,multi,note]=results.get(name)||[]
    const [gpuId,gpu,gpuName,gpuDevice=device]=vulkan.get(name)||[]
    const cpuRef=id?{id,device,single,multi}:row?.cpu
    const gpuRef=gpuId?{id:gpuId,score:gpu,name:gpuName,device:gpuDevice}:row?.gpu
    const open=row?.open
    if(open&&/^[a-z0-9-]+$/.test(open.slug)&&/^\d{4}-\d{2}-\d{2}$/.test(open.date)){
      run.openUrl='https://innoreviews.com/soc/'+open.slug
      run.openDate=open.date
      if(valid(open.wild))run.wild=open.wild
      if(valid(open.single)&&valid(open.multi))
        Object.assign(run,{single:open.single,multi:open.multi,device:'InnoReviews',url:run.openUrl})
    }
    if(cpuRef&&[cpuRef.id,cpuRef.single,cpuRef.multi].every(valid))
      Object.assign(run,{single:cpuRef.single,multi:cpuRef.multi,device:cpuRef.device,note,
        url:'https://browser.geekbench.com/v6/cpu/'+cpuRef.id})
    if(gpuRef&&[gpuRef.id,gpuRef.score].every(valid))
      Object.assign(run,{gpu:gpuRef.score,gpuName:gpuRef.name,gpuDevice:gpuRef.device,
        gpuUrl:'https://browser.geekbench.com/v6/compute/'+gpuRef.id})
    if(run.url)run.cpu=Math.round(Math.sqrt(run.single*run.multi))
    if(run.cpu&&run.gpu)run.overall=chipsetScore(run.single,run.multi,run.gpu)
    return run
  })
}
