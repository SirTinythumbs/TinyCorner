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
  Moon:'70 48 24 22 22 11 11 11 21 c021 b8c2 8702 4004 2008 1810 7e0',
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

// Combine adjacent filled pixels into horizontal runs once, not per card.
function outline(pattern){
  const rows=pattern.split(' ').map(row=>parseInt(row,16).toString(2))
  const width=Math.max(...rows.map(row=>row.length))
  const top=Math.floor((18-rows.length)/2)
  const left=Math.floor((18-width)/2)
  return rows.map((row,i)=>{
    const bits=row.padStart(width,'0')
    return Array.from(bits.matchAll(/1+/g),({index,0:run})=>
      'M'+(left+index)+' '+(i+top)+'h'+run.length+'v1h-'+run.length+'z'
    ).join('')
  }).join('')
}
const paths=new Map(Object.entries(sheet).map(([key,pattern])=>[key,outline(pattern)]))

export function icon(name,size=18){
  const path=paths.get(name)??paths.get('CircleHelp')
  const side=size>=32?36:size>=17?18:16
  const box=side===16&&name!=='Star'?'1 1 16 16':'0 0 18 18'
  return `<svg class="icon" width="${side}" height="${side}" viewBox="${box}" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`
}
