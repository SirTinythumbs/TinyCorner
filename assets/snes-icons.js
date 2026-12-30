import {icon,sprite} from './icons.js?v=split1'

// Use the desktop's PIXX icons and the supplied Pixelarticons SVGs for
// controls the desktop doesn't have. See pixelarticons-license.txt.
const pixel=(path,paint='')=>`<svg viewBox="0 0 24 24" fill="${paint?'#16142b':'currentColor'}" aria-hidden="true">${paint}<path d="${path}"/></svg>`

export const playerIcons={
  Restart:icon('RefreshCw'),Play:sprite('Play'),
  'Control Settings':sprite('Gamepad2'),Cheats:sprite('Star'),
  Settings:icon('SlidersHorizontal'),'Enter Fullscreen':icon('Expand'),'Exit Fullscreen':icon('Shrink'),
  Info:sprite('Info'),
  "Pause":pixel('M10 20H4V4h6v16Zm8-16v16h-6V4h6Z'),
  "Mute":pixel('M13 22h-2v-2H9v-2h2V6H9V4h2V2h2v20Zm-4-4H7v-2h2v2Zm10 0h-4v-2h4v2ZM7 10H5v4h2v2H3V8h4v2Zm14 6h-2V8h2v8Zm-4-2h-2v-4h2v4ZM9 8H7V6h2v2Zm10 0h-4V6h4v2Z'),
  "Unmute":pixel('M13 22h-2v-2H9v-2h2V6H9V4h2V2h2v20Zm-4-4H7v-2h2v2Zm-2-8H5v4h2v2H3V8h4v2Zm10.001 5.224h-2v-2H17v-2h-1.999v-2h2v2H19v2h-1.999v2Zm3.999 0h-2v-2h2v2Zm0-4h-2v-2h2v2ZM9 8H7V6h2v2Z'),
  "Decrease volume":pixel('M4 11h16v2H4z'),
  "Increase volume":pixel('M13 11h7v2h-7v7h-2v-7H4v-2h7V4h2v7Z'),
  // Color the pack's disk and folder with the desktop's monitor and library palettes.
  "Quick Save":pixel('M20 22H4V20H6V14H8V20H16V14H18V20H20V22ZM4 20H2V4H4V20ZM22 20H20V6H22V20ZM16 14H8V12H16V14ZM12 10H6V6H12V10ZM20 6H18V4H20V6ZM18 4H4V2H18V4Z',
    '<path fill="#86ddff" d="M4 4h14v2h2v14H4z"/><path fill="#5b90e8" d="M18 6h2v14H4v-2h14z"/><path fill="#fff" d="M8 14h8v6H8z"/>'),
  "Quick Load":pixel('M4 4h6v2H4zm0 14h16v2H4zM20 8h2v10h-2zM2 6h2v12H2zm8 0h10v2H10z',
    '<path fill="#ffe372" d="M4 6h6v2h10v10H4z"/><path fill="#ee962d" d="M4 8h16v2H4zm0 8h16v2H4z"/>'),
  "Scanlines":pixel('M4 2h16v2H4zm0 18h16v2H4zM2 4h2v16H2zm18 0h2v16h-2zM6 7h12v2H6zm0 4h12v2H6zm0 4h12v2H6z'),
}
