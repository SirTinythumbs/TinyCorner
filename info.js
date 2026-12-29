import {safeUrl} from './lib.js'

export const topics=[
  {key:'about',name:'About',glyph:'Info'},
  {key:'assetSources',name:'Asset Sources',glyph:'Library',text:`## Icons
[Pixel Icon Pack by PIXX](https://www.figma.com/community/file/1014923690342423320/pixel-icon-pack), adapted and recolored under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Typefaces
Dogica Pixel by Roberto Mocci and DM Sans by the DM Sans Project Authors are distributed under the [SIL Open Font License](https://openfontlicense.org/).

## App artwork
App thumbnails use project icons and screenshots from the linked projects and Games & Apps for Thor (GAFT). Tinythumbs supplies pixel illustrations when artwork is missing.

## Product photos
Product images come from manufacturers, retailers and Retro Catalog. The Miyoo Flip V2 and Powkiddy V90S photos come from Something New Reviews. The Retroid Pocket Flip 2 photo comes from Tonchikiroku. We frame each handheld for comparison and preserve its proportions. Each image belongs to its respective owner.

The [Playdate front view](https://commons.wikimedia.org/wiki/File:Playdate_front-view.png) by Louiemantia was resized and converted to WebP. The original and this version are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).`},
  {key:'aiDisclaimer',name:'AI Disclaimer',glyph:'BookOpen',text:`## How we use AI
AI assisted with the design and code for Tinythumbs. This desktop theme uses product photos and pixel icons. No generative imagery was created for the theme.

## Checking the data
Automated tools match reviews to devices and collect product announcements, prices and stock updates. They can confuse similar models or miss changes.

Open a handheld to check the linked reviews and confirm the model, price and availability with the seller before ordering.`}
]

// Only headings and HTTPS links are supported. Never interpret authored HTML.
export function infoMarkup(text,esc,link){
  return text.split(/\r?\n/).filter(line=>line.trim()).map(line=>{
    const tag=line.startsWith('## ')?'h2':'p'
    const body=tag==='h2'?line.slice(3):line
    let html='',offset=0
    for(const match of body.matchAll(/\[([^\[\]]+)\]\((https:\/\/[^\s()]+)\)/g)){
      const url=safeUrl(match[2])
      if(!url)continue
      html+=esc(body.slice(offset,match.index))+link(url,esc(match[1]),'text')
      offset=match.index+match[0].length
    }
    return `<${tag}>${html}${esc(body.slice(offset))}</${tag}>`
  }).join('')
}
