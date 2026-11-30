import {useState} from 'react'
import {fluent} from './fluentCategorias'
export default function MetaIcon({icono='savings',color='#168563',size=48}){
 const [fallo,setFallo]=useState('');const item=fluent[icono]||fluent.savings;const c=/^#[0-9a-f]{6}$/i.test(color)?color:'#168563'
 return <span className="inline-flex shrink-0 items-center justify-center rounded-2xl" style={{width:size,height:size,backgroundColor:c+'20'}}>{fallo===icono?<span style={{fontSize:size*.48}}>{item.emoji}</span>:<img alt="" width={size*.65} height={size*.65} src={`${import.meta.env.BASE_URL}fluent-emoji/${fluent[icono]?icono:'savings'}.png`} onError={()=>setFallo(icono)}/>}</span>
}
