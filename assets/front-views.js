// Layout of the front surfaces in the catalog's original product shots.
// Each entry gives a display width and one or two faces. For each face:
// display height, case corners, then the photo's TL, TR, BR and BL positions.
// The case radii here are the hardware contours, independent of the UI tiles.
const views={
  'retroid-pocket-6':[464,[188,'58px / 80px', 88,319, 522,259, 528,426, 98,501]],
  'ayn-thor':[360,[215,'16px 16px 4px 4px', 350,196, 589,274, 549,420, 313,335],
    [213,'6px 6px 18px 18px', 314,342, 549,426, 466,535, 228,438]],
  'retroid-pocket-duo':[360,[213,'26px 26px 6px 6px', 63,245, 327,110, 378,268, 121,407],
    [212,'8px 8px 23px 23px', 117,410, 374,272, 507,381, 257,532]],
  'miyoo-mini-plus':[306,[434,'16px 16px 36px 16px', 234,79, 528,139, 411,546, 82,455]],
  'anbernic-rg-dds':[370,[190,'30px 30px 3px 3px', 134,132, 506,132, 506,316, 134,316],
    [195,'5px 5px 28px 28px', 141,319, 499,319, 543,479, 97,479]],
  'retroid-pocket-nova':[424,[191,'46px', 202,409, 485,224, 601,325, 320,512]],
  'ayaneo-pocket-ds':[336,[191,'23px 23px 12px 12px', 191,31, 528,31, 528,222, 191,222],
    [193,'13px 13px 24px 24px', 191,222, 528,222, 528,417, 191,417]],
  'powkiddy-v90s':[265,[239,'22px 22px 4px 4px', 230,46, 487,46, 461,294, 196,278],
    [249,'8px 8px 24px 24px', 206,283, 465,302, 396,581, 124,539]],
  'retroid-pocket-flip-3':[360,[215,'23px 23px 9px 9px', 24,326, 215,190, 243,300, 61,438],
    [212,'9px 9px 28px 28px', 60,443, 247,307, 351,395, 163,543]],
  'retroid-pocket-duo-lite':[340,[212,'26px 26px 4px 4px', 168,241, 381,285, 381,456, 170,395],
    [208,'7px 7px 24px 24px', 170,418, 387,478, 239,516, 43,448]],
  'retroid-pocket-flip-2':[360,[221,'22px 22px 5px 5px', 250,130, 437,254, 373,405, 194,265],
    [215,'8px 8px 25px 25px', 197,270, 383,412, 235,507, 60,354]],
  'retroid-pocket-classic':[217,[344,'8px 8px 22px 22px', 358,158, 527,170, 527,484, 358,495]],
  'retroid-pocket-5':[431,[184,'65px / 78px', 98,278, 456,220, 455,368, 102,434]],
  'retroid-pocket-4-4-pro':[408,[169,'35px', 45,405, 343,107, 464,228, 166,526]],
  'ayn-odin-2-portal':[535,[213,'88px / 57px', 53,195, 585,230, 589,440, 53,405]],
  'anbernic-rg353v-rg353vs':[329,[505,'12px 12px 50px 50px', 155,52, 486,52, 486,558, 155,558]],
  'anbernic-win600':[488,[214,'47px', 108,204, 502,253, 434,498, 20,402]],
  'miyoo-mini-v4':[280,[402,'8px 8px 30px 10px', 263,134, 541,134, 540,565, 263,551]],
  'miyoo-flip-v2':[240,[240,'20px 20px 3px 3px', 192,77, 422,89, 411,320, 182,318],
    [248,'6px 6px 25px 25px', 176,321, 406,321, 474,560, 237,574]],
  'miyoo-mini-flip':[240,[203,'8px 8px 4px 4px', 173,115, 406,144, 364,352, 130,313],
    [201,'12px 12px 6px 6px', 144,317, 365,356, 281,515, 30,463]],
  'powkiddy-rgb20s':[298,[459,'13px 13px 20px 20px', 219,91, 504,88, 434,533, 115,505]],
  'powkiddy-rgb20-pro':[287,[497,'30px', 224,67, 472,47, 405,582, 149,572]]
}

// Solve for a CSS perspective transform which puts the four corners of a
// photographed face on a rectangle. Only the preview's layout is affected.
function project(points,width,height){
  const corners=points.slice()
  const rows=[]
  for(const [u,v] of [[0,0],[width,0],[width,height],[0,height]]){
    const [x,y]=points.splice(0,2)
    rows.push([x,y,1,0,0,0,-x*u,-y*u,u],[0,0,0,x,y,1,-x*v,-y*v,v])
  }
  for(let i=0;i<8;i++){
    let p=i
    for(let j=i+1;j<8;j++)if(Math.abs(rows[j][i])>Math.abs(rows[p][i]))p=j
    const scale=rows[p][i]
    if(!scale)throw Error('Degenerate device face')
    ;[rows[i],rows[p]]=[rows[p],rows[i]]
    rows[i]=rows[i].map(x=>x/scale)
    for(let j=0;j<8;j++)if(j!==i)rows[j]=rows[j].map((x,k)=>x-rows[i][k]*rows[j][i])
  }
  const [a,b,c,d,e,f,g,h]=rows.map(r=>r[8])
  // CSS clips anything behind the viewer. Normalize at the face rather
  // than the photo origin, which can be behind a very foreshortened panel.
  const w=g*corners[0]+h*corners[1]+1
  const matrix=[a,d,0,g,b,e,0,h,0,0,w,0,c,f,0,1].map(n=>Number((n/w).toFixed(10)))
  for(const [u,v] of [[0,0],[width,0],[width,height],[0,height]]){
    const [x,y]=corners.splice(0,2)
    const z=matrix[3]*x+matrix[7]*y+matrix[15]
    const screenX=(matrix[0]*x+matrix[4]*y+matrix[12])/z
    const screenY=(matrix[1]*x+matrix[5]*y+matrix[13])/z
    if(!(z>0 && Math.hypot(screenX-u,screenY-v)<0.01))throw Error('Invalid front view')
  }
  return matrix
}

export function frontViews(){
  return Object.fromEntries(Object.entries(views).map(([id,[width,...faces]])=>{
    const height=faces.reduce((sum,[h])=>sum+h,0)
    const planes=faces.map(([h,radius,...points])=>({
      h,radius,points:[...points],transform:project(points,width,h)
    }))
    return [id,{width,height,planes}]
  }))
}
