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

// Keep the visible area close to a square with sides 77% of the frame height.
// Only discount transparent margins shared by both sides of a centered photo.
export function thumbnailSize(ratio,pixels,side=48){
  let fillX=1,fillY=1
  if(pixels){
    let marginX=side,marginY=side
    for(let i=0;i<pixels.length;i+=4){
      if(pixels[i+3]<32)continue
      const x=i/4%side,y=Math.floor(i/4/side)
      marginX=Math.min(marginX,x,side-1-x)
      marginY=Math.min(marginY,y,side-1-y)
    }
    if(marginX<side){
      fillX=Math.max(.25,1-2*marginX/side)
      fillY=Math.max(.25,1-2*marginY/side)
    }
  }
  const aspect=ratio*fillX/fillY
  return {
    '--thumb-height':(77/Math.sqrt(aspect)).toFixed(2)+'%',
    '--thumb-top':aspect>1?'54%':'50%',
    '--fill-x':fillX,'--fill-y':fillY
  }
}

export function cardArtwork(views){
  const styles=new Map()
  function measure(id,url,custom){
    const image=new Image()
    image.crossOrigin='anonymous'
    image.referrerPolicy='no-referrer'
    image.src=url
    return image.decode().then(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=48
      const ctx=canvas.getContext('2d',{willReadFrequently:true})
      const width=custom?image.naturalWidth:360
      const height=width*image.naturalHeight/image.naturalWidth
      ctx.scale(48/width,48/height)
      if(!custom)ctx.clip(new Path2D(views[id].path))
      ctx.drawImage(image,0,0,width,height)
      const pixels=ctx.getImageData(0,0,48,48).data
      const color=complementaryColor(pixels)
      if(!color)return
      const style={'background-color':color}
      if(custom)Object.assign(style,thumbnailSize(width/height,pixels,canvas.width))
      return style
    }).catch(()=>null)
  }
  return (id,custom)=>{
    const url=custom||views[id]?.url
    if(!url)return ''
    const key=custom?id+'|'+url:id
    if(!styles.has(key)){
      const style=custom?{}:thumbnailSize(views[id].ratio)
      styles.set(key,style)
      measure(id,url,custom).then(result=>{
        if(!result)return
        Object.assign(style,result)
        for(const tile of document.querySelectorAll('[data-photo]')){
          if(tile.dataset.photo===id){
            for(const [name,value] of Object.entries(result))tile.style.setProperty(name,value)
          }
        }
      })
    }
    return Object.entries(styles.get(key)).map(([name,value])=>name+':'+value).join(';')
  }
}
