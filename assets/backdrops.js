// Sample the cutout, excluding transparent pixels and the store's backdrop.
export function complementaryColor(pixels){
  let r=0,g=0,b=0,n=0
  for(let i=0;i<pixels.length;i+=4){
    const weight=pixels[i+3]/255
    r+=pixels[i]*weight
    g+=pixels[i+1]*weight
    b+=pixels[i+2]*weight
    n+=weight
  }
  if(!n)return ''
  r/=n;g/=n;b/=n
  const high=Math.max(r,g,b),delta=high-Math.min(r,g,b)
  // Neutrals have no stable hue. Use the desktop's periwinkle family.
  const sector=high===r?(g-b)/delta:high===g?2+(b-r)/delta:4+(r-g)/delta
  const hue=delta<6?239:Math.round((sector*60+540)%360)
  const brightness=(.213*r+.715*g+.072*b)/255
  const light=brightness<.5?78+brightness*28:8+brightness*34
  const saturation=Math.min(64,38+delta*.65)
  return `hsl(${hue} ${Math.round(saturation)}% ${Math.round(light)}%)`
}

export function cardBackdrop(asset,photos,views,idWidth){
  const colors=new Map()
  function measure(id,url,custom){
    const image=new Image()
    image.crossOrigin='anonymous'
    image.referrerPolicy='no-referrer'
    image.src=url
    return image.decode().then(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=48
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      const width=custom?image.naturalWidth:views[id]?idWidth(id):360
      const height=width*image.naturalHeight/image.naturalWidth
      ctx.scale(48/width,48/height)
      if(!custom&&views[id]){
        ctx.beginPath()
        for(const {points} of views[id].planes){
          ctx.moveTo(points[0],points[1])
          for(let i=2;i<8;i+=2)ctx.lineTo(points[i],points[i+1])
          ctx.closePath()
        }
        ctx.clip()
      }else if(!custom&&photos[id]){
        ctx.clip(new Path2D(photos[id][5]))
      }
      ctx.drawImage(image,0,0,width,height)
      return complementaryColor(ctx.getImageData(0,0,48,48).data)
    }).catch(()=>'')
  }
  return (id,custom)=>{
    if(!custom&&!views[id]&&!photos[id])return ''
    const url=custom||asset('assets/devices/'+id+'.webp')
    const key=custom||id
    if(!colors.has(key)){
      const entry={value:''}
      colors.set(key,entry)
      measure(id,url,custom).then(color=>{
        if(!color)return
        entry.value=color
        for(const tile of document.querySelectorAll('[data-photo]')){
          if(tile.dataset.photo===id)tile.style.backgroundColor=color
        }
      })
    }
    return colors.get(key).value
  }
}
