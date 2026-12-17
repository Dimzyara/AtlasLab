import type {Kind} from './domain';
import {roleGlyphPath} from './role-glyphs';
const paths:Record<string,React.ReactNode>={
 folder:<><path d="M3 7V5h6l2 2h10v13H3Z"/><path d="M3 10h18"/></>,
 chevron:<path d="m6 9 6 6 6-6"/>,
 move:<><path d="M12 3v18M3 12h18m-6-6-3-3-3 3m6 12-3 3-3-3M6 9l-3 3 3 3m12-6 3 3-3 3"/></>,
 minimize:<path d="M6 12h12"/>,
 expand:<><path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/></>,
 resize:<path d="m9 21 12-12m-6 12 6-6M3 21 21 3"/>,
 workspace:<><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 9h18M15 9v12"/></>,
 sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>,
 moon:<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>,
 layers:<><path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></>,
 grid:<><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
 app:<><rect x="3" y="4" width="18" height="16" rx="4"/><path d="M3 9h18M8 9v11"/></>,
 database:<><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/></>,
 queue:<path d="M3 6h12M3 12h12M3 18h12m2-10 4 4-4 4"/>,
 actor:<><circle cx="12" cy="7" r="3.5"/><path d="M5 21v-3a7 7 0 0 1 14 0v3"/></>,
 table:<><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M9 9v11M15 9v11M3 15h18"/></>,
 procedure:<><path d="M15 4c-3-1-4 0-5 4l-2 9c-.5 3-2 4-5 3M6 10h10M17 13l4 4-4 4"/></>,
 sliders:<><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="3" fill="currentColor" stroke="none"/></>,
 info:<><rect x="3" y="4" width="18" height="16" rx="4"/><path d="M15 4v16M7 9h4M7 13h3"/></>,
 close:<path d="m6 6 12 12M18 6 6 18"/>,
 search:<><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></>,
 flow:<><circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M5 7v8a4 4 0 0 0 4 4h8m-6-9 4 4-4 4M5 14h10"/></>,
 play:<path d="m9 5 10 7-10 7Z"/>,
 pause:<path d="M8 5v14M16 5v14"/>,
 save:<><path d="M5 3h12l4 4v14H3V3h2Z"/><path d="M7 3v6h10V3M7 21v-7h10v7"/></>,
};
Object.assign(paths,{
 server:<><rect x="3" y="2" width="18" height="20" rx="3"/><path d="M3 9h18M3 15h18M7 6h5M7 12h5M7 18h5M17 6h.1M17 12h.1M17 18h.1"/></>,
 component:<><rect x="6" y="3" width="15" height="18" rx="3"/><path d="M3 7h6v4H3ZM3 14h6v4H3ZM12 8h5M12 15h5"/></>,interface:<><circle cx="12" cy="12" r="9"/><path d="M6 12h12m-9-3-3 3 3 3m6-6 3 3-3 3"/></>,store:<><path d="M3 5h18l-2 16H5Z"/><ellipse cx="12" cy="5" rx="9" ry="2"/><path d="M8 11h8v6H8Z"/></>,artifact:<><path d="M6 2h9l5 5v15H4V2ZM15 2v6h5M8 12h8M8 16h6"/></>,message:<><rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/></>,view:<><rect x="2" y="3" width="20" height="18" rx="3"/><path d="M2 8h20M6 14q6-8 12 0-6 8-12 0Z"/><circle cx="12" cy="14" r="2"/></>,function:<><path d="m5 2-4 10 4 10M19 2l4 10-4 10M14 5c-5-2-5 4-6 10-.5 3-2 4-4 3M5 11h10"/></>,sequence:<><rect x="2" y="3" width="6" height="6" rx="1"/><rect x="9" y="9" width="6" height="6" rx="1"/><rect x="16" y="15" width="6" height="6" rx="1"/><path d="M8 6h4v3m3 3h4v3"/></>,activity:<><rect x="2" y="5" width="20" height="14" rx="7"/><path d="m10 9 5 3-5 3Z"/></>,state:<><rect x="3" y="4" width="18" height="16" rx="5"/><path d="M3 10h18M7 15h9M7 7h1"/></>,
});
Object.assign(paths,{contract:paths.interface,});
export function Icon({name,className=''}:{name:string;className?:string}){
 const glyph = roleGlyphPath(name);
 return <svg className={`icon ${className}`} viewBox="0 0 24 24" aria-hidden="true">{glyph?<path d={glyph}/>:paths[name]||paths.layers}</svg>;
}
export const kindIcon=(kind:Kind)=>kind==='system'?'layers':kind;
