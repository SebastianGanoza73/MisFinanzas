export function cardBackground(value){
 const hex=/^#[0-9a-f]{6}$/i.test(value||'')?value:'#12634D'
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
 const luminance=values=>values.map(x=>{const n=x/255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)
 // Preserve dark brand colors; shade only bright ones until white text meets 4.5:1.
 let result=rgb
 for(let i=1;i<=100 && luminance(result)>1.05/4.5-.05;i++)result=rgb.map(x=>Math.floor(x*(1-i/100)))
 return '#'+result.map(x=>x.toString(16).padStart(2,'0')).join('')
}
