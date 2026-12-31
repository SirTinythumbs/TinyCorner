/*
 * Pixel Icon Pack by PIXX, CC BY 4.0
 * https://www.figma.com/community/file/1014923690342423320/pixel-icon-pack
 * https://creativecommons.org/licenses/by/4.0/
 * Converted from the public Figma preview. Each hex word describes one
 * horizontal row of pixels with the outer padding removed. The star and
 * saved bookmark fill the outlines. The last group adapts the pack for
 * controls without an exact match. Colors inherit from the interface.
 */
const sheet={
  BarChart:'7 7 7 e7 e7 e7 1ce7 1ce7 1ce7 1ce7 1ce7 0 7fff',
  // PIXX split controllers, with the two buttons on opposite ends.
  SplitControllers:'e1c 1122 2121 2129 2121 2121 2121 2121 2121 2121 2121 2921 2121 1122 e1c',
  DualScreen:'3fff 2001 2001 2001 2001 2001 3fff 0 0 3fff 2001 2001 2001 2001 2001 3fff',
  Gamepad2:'f03c 10fc2 20001 24009 2a015 24009 20001 20781 20841 21021 11022 e01c',
  Radio:'3ffc 4002 8001 8001 8001 8001 8001 8001 8001 8002 9ffc a000 4000',
  Rows2:'3fe 401 401 401 401 401 3c01 4401 4401 4401 43fe 4040 4040 4040 3f80',
  Library:'7f8 0 ffc 0 1ffe 2001 2001 2001 2001 2001 1002 1002 ffc',
  Bookmark:'1fe 201 201 201 201 201 201 201 201 201 201 231 249 186',
  BookmarkFilled:'1fe 3ff 3ff 3ff 3ff 3ff 3ff 3ff 3ff 3ff 3ff 3ff 3cf 186',
  Cart:'3800 800 ffe 1001 1001 1001 1001 1001 1001 ffe 1000 fff 402 402',
  Clock3:'7fe 801 801 402 204 108 90 90 108 204 402 801 801 7fe',
  CalendarDays:'210 1ffe 2211 2001 3fff 2001 2aa1 2001 2001 2001 2001 2001 2001 1ffe',
  Bell:'60 1f8 204 402 402 402 402 402 402 402 801 801 7fe 108 f0',
  CircleHelp:'78 84 102 231 249 189 11 22 44 48 30 0 30 48 48 30',
  Search:'7c0 820 1010 2008 2008 2008 2008 2008 1010 830 7c8 4 2 1',
  LayoutGrid:'f1e 10a1 10a1 10a1 10a1 f1e 0 f1e 10a1 10a1 10a1 10a1 f1e',
  SlidersHorizontal:'1c00 2200 2200 e3ff 2200 2200 1c38 44 44 ffc7 44 44 38',
  Monitor:'1ffe 3003 2001 2001 2001 2001 2001 3003 1ffe c0 3f0',
  Star:'100 380 380 7c0 7c0 fffe 1ffff fffe 3ff8 1ff0 1ff0 3ff8 3ff8 7c7c 783c 600c',
  Plus:'ffe 1001 1001 1001 1041 1041 11f1 1041 1041 1001 1001 1001 ffe',
  X:'ffe 1001 1001 1209 1111 10a1 1041 10a1 1111 1209 1001 1001 ffe',
  Globe:'7f0 194c 2222 2222 4411 4411 4411 7fff 4411 4411 4411 2222 2222 194c 7f0',
  Moon:'70 78 3c 3e 3e 1f 1f 1f 3f c03f f8fe fffe 7ffc 3ff8 1ff0 7e0',
  Sun:'420 240 2004 13c8 420 8811 500a 1008 1008 500a 8811 420 13c8 2004 240 420',
  Trash2:'70 7ff 0 3fe 401 401 401 401 401 401 401 401 401 202 1fc',
  BookOpen:'1ff0 2008 2804 2804 19e4 804 804 984 804 804 9fe 801 401 3fe',
  Newspaper:'7f0 818 814 812 81f 801 801 801 801 801 801 801 801 7fe',
  Cpu:'180 240 1c38 2004 2004 23c4 4422 8421 8421 4422 23c4 2004 2004 1c38 240 180',
  Download:'80 80 80 3ffe 4081 4081 4081 42a1 4141 4081 4001 4001 4001 2002 1ffc',
  ArrowUpRight:'ffe 1001 1001 1039 1009 1029 1041 1281 1201 1381 1001 1001 ffe',
  // Single directions from the transport buttons, rotated for menus.
  ChevronDown:'2004 1008 0810 0420 0240 0180',
  ArrowRight:'0100 0080 0040 0020 0010 0008 0004 0008 0010 0020 0040 0080 0100',
  // Adaptations of the pack's panel, plus button, sliders and file.
  Mail:'3fff 2001 3003 2c0d 2331 20c1 2331 2409 2805 3003 2001 3fff',
  Smartphone:'0ff0 1008 1008 1008 1008 1008 1008 1008 1008 1008 1008 1188 1008 0ff0',
  Check:'1ff8 2004 2004 2004 2014 2024 2844 2484 2304 2004 2004 2004 1ff8',
  List:'3000 33fe 0000 0000 3000 33fe 0000 0000 3000 33fe 0000',
  ArrowUpDown:'0800 1400 2200 4900 0800 0810 0810 0810 0092 0044 0028 0010',
  Pencil:'0018 0024 0042 0082 0144 0228 0410 0820 1040 2080 2100 2200 3c00',
  RefreshCw:'07c0 1834 200c 403c 4000 4000 0002 0002 3c02 3004 2c18 03e0'
}
sheet.ChevronUp=sheet.ChevronDown.split(' ').reverse().join(' ')
sheet.Upload=sheet.Download.split(' ').reverse().join(' ')
sheet.Laptop=sheet.Monitor
sheet.StockUnavailable=sheet.X
// Window controls use the frame and marks from the PIXX close button.
sheet.Close=sheet.X.split(' ').slice(3,10).map(row=>(parseInt(row,16)&0xff8).toString(16)).join(' ')
sheet.Maximize=sheet.X.split(' ').map((row,i)=>i<2||i===12?'1fff':'1001').join(' ')
sheet.Restore='3ff 3ff 201 201 1ff9 1ff9 1009 1009 100f 1008 1008 1008 1ff8'
sheet.Minimize='0 0 0 0 0 0 0 0 0 0 0 1ff8 1ff8'
// Separate the PIXX window frame into four corners, reversed for restore.
sheet.Expand='3e1f 3e1f 3003 3003 3003 0 0 0 0 3003 3003 3003 3e1f 3e1f'
sheet.Shrink='618 618 618 3e1f 3e1f 0 0 0 0 3e1f 3e1f 618 618 618'
sheet.Info='3c0 c30 1008 2184 2184 2004 2384 2184 2184 2184 23c4 1008 c30 3c0'
// Closed right-facing transport arrow for the Start button.
sheet.Play='c00 b00 8c0 830 80c 803 803 80c 830 8c0 b00 c00'

// Combine adjacent filled pixels into horizontal runs once, not per card.
function bitmap(pattern){
  const rows=pattern.split(' ').map(row=>parseInt(row,16).toString(2))
  const width=Math.max(...rows.map(row=>row.length))
  const top=Math.floor((18-rows.length)/2)
  const left=Math.floor((18-width)/2)
  const pixels=Array.from({length:18},()=>Array(18).fill(0))
  rows.forEach((row,i)=>row.padStart(width,'0').split('').forEach((bit,x)=>{
    pixels[i+top][x+left]=Number(bit)
  }))
  return pixels
}
function outline(rows,layer=1){
  return rows.map((row,i)=>{
    const bits=row.map(value=>Number(value===layer)).join('')
    return Array.from(bits.matchAll(/1+/g),({index,0:run})=>
      'M'+index+' '+i+'h'+run.length+'v1h-'+run.length+'z'
    ).join('')
  }).join('')
}
const paths=new Map(Object.entries(sheet).map(([key,pattern])=>[key,outline(bitmap(pattern))]))

export function icon(name,size=18){
  const path=paths.get(name)??paths.get('CircleHelp')
  const side=size>=32?36:size>=17?18:16
  const box=side===16&&name!=='Star'?'1 1 16 16':'0 0 18 18'
  return `<svg class="icon" width="${side}" height="${side}" viewBox="${box}" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`
}

// Paint the enclosed pixels of the same PIXX outlines for desktop shortcuts.
// Each row stays aligned with the original artwork on its 18-pixel grid.
const paints={
  SplitControllers:['#79dafa','#3289c5','#ff796e','#cd4155'],
  Mail:['#fff4bc','#d99346'],
  DualScreen:['#9ee9ff','#419ed8'],
  Gamepad2:['#edeff9','#9699b7'],Rows2:['#79dafa','#406fc5'],
  Radio:['#8ff1c6','#3daf93'],Library:['#ffe372','#ee962d'],
  Bookmark:['#ff93ac','#d84b76'],Monitor:['#86ddff','#5b90e8'],
  LayoutGrid:['#ff6153','#71ce61','#539cff','#ffca46'],
  Search:['#98e1ff','#428cce'],CalendarDays:['#fdfdfd','#ff866f'],
  Newspaper:['#fff','#a0b9e6'],Info:['#9ce4ff','#508dda'],Play:['#68e9a5','#15966a'],Star:['#fff3a0','#d79332']
}
function paint(name){
  const pixels=bitmap(sheet[name])
  if(name==='Star'){
    // Pad the solid star so its one-pixel rim fits around both tips.
    const rim=Array.from({length:20},()=>Array(20).fill(0))
    pixels.forEach((row,y)=>row.forEach((p,x)=>{
      if(p)for(let dy=0;dy<3;dy++)rim[y+dy].fill(1,x,x+3)
    }))
    const light=pixels.map((row,y)=>row.map((p,x)=>Number(p===1&&x+y<17)))
    return `<svg class="sprite" viewBox="0 0 19 20" aria-hidden="true"><path fill="#16142b" d="${outline(rim)}"/><g transform="translate(1 1)"><path fill="#d79332" d="${outline(pixels)}"/><path fill="#fff3a0" d="${outline(light)}"/></g></svg>`
  }
  const queue=[]
  function outside(x,y){
    if(pixels[y]?.[x]!==0)return
    pixels[y][x]=-1
    queue.push([x,y])
  }
  for(let i=0;i<18;i++){outside(0,i);outside(17,i);outside(i,0);outside(i,17)}
  for(const [x,y] of queue){outside(x-1,y);outside(x+1,y);outside(x,y-1);outside(x,y+1)}
  const colors=['#16142b',...paints[name],'#fff','#ff4871']
  for(let y=1;y<17;y++)for(let x=1;x<17;x++){
    if(pixels[y][x]!==0)continue
    if(name==='SplitControllers'){
      const shadow=pixels[y][x+1]===1||pixels[y+1][x]===1
      pixels[y][x]=2+2*Number(x>=9)+Number(shadow)
    }
    else if(name==='LayoutGrid')pixels[y][x]=2+Number(x>=9)+2*Number(y>=9)
    else if(name==='CalendarDays')pixels[y][x]=y<7?3:2
    else if(pixels[y][x+1]===1||pixels[y+1][x]===1)pixels[y][x]=3
    else if(pixels[y][x-1]===1||pixels[y-1][x]===1)pixels[y][x]=4
    else pixels[y][x]=2
  }
  if(name==='Gamepad2'){
    pixels[7][3]=1
    pixels[7][14]=5
  }
  if(name==='Newspaper'){
    for(const y of [8,10,12])pixels[y].fill(3,5,y===12?10:13)
  }
  const layers=colors.map((color,i)=>`<path fill="${color}" d="${outline(pixels,i+1)}"/>`)
  return `<svg class="sprite" viewBox="0 0 18 18" aria-hidden="true">${layers.join('')}</svg>`
}
const sprites=new Map(Object.keys(paints).map(name=>[name,paint(name)]))
export const sprite=name=>sprites.get(name)??icon(name)
