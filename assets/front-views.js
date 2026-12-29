// Coordinates use a 360-unit wide source with its unrounded natural height.
// Optional rotation levels the whole device or turns it to landscape.
// The case, screen and controls always stay in the same photo.
export function frontViews(photos={},asset){
  const views=Object.create(null)
  let serial=0
  for(const [id,[x,y,w,h,height,path,angle]] of Object.entries(photos)){
    const src=asset('assets/devices/'+id+'.webp')
    const url=src.startsWith('data:')?src:src+(id.startsWith('home-')?'?v=home3':'?v=photos9')
    const rotation=angle?` transform="rotate(${angle} ${x+w/2} ${y+h/2})"`:''
    views[id]={url,path,ratio:w/h,render(label){
      const mask='cut-'+ ++serial
      return `<svg class="device" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${label}"><clipPath id="${mask}"><path d="${path}"/></clipPath><image width="360" height="${height}" preserveAspectRatio="xMidYMid meet" href="${url}" clip-path="url(#${mask})"${rotation}/></svg>`
    }}
  }
  return views
}
