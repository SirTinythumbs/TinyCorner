// Geekbench Browser v6 CPU run ID, reference device, single-core, multi-core.
// Use a consistent reference per chipset, even when several handhelds share it.
const results = new Map([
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

const key = s => s.toLowerCase().replace(/^(qualcomm|mediatek)\s+/,'').replace(/[\s-]/g,'')
const names = new Map([...results.keys()].map(name=>[key(name),name]))

export function benchmarks(chip){
  const parts = (chip || 'Unknown').split('/').map(s=>s.trim())
  const family = parts[0].match(/(?:Snapdragon|Dimensity|Helio|Rockchip)\s/i)?.[0]
  return parts.map(part=>{
    const name = names.get(key(part)) || (family && names.get(key(family+part))) ||
      (/^rk\d+$/i.test(part) && names.get(key('Rockchip '+part)))
    if(!name)return {name:part || 'Unknown'}
    const [id,device,single,multi,note] = results.get(name)
    const [gpuId,gpu,gpuName,gpuDevice=device] = vulkan.get(name) || []
    return {name,device,single,multi,note,cpu:Math.round(Math.sqrt(single*multi)),
      gpu,gpuName,gpuDevice:gpuId?gpuDevice:undefined,
      gpuUrl:gpuId?'https://browser.geekbench.com/v6/compute/'+gpuId:undefined,
      overall:chipsetScore(single,multi,gpu),
      url:'https://browser.geekbench.com/v6/cpu/'+id}
  })
}
