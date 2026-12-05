export const FINANCE_EVENT = 'glacio-finance-changed'
export function financialChanged(owner, target=window) {
 if(owner) target.dispatchEvent(new CustomEvent(FINANCE_EVENT,{detail:{owner}}))
}
export function shouldRefresh(event,owner){return !!owner&&(event.type!==FINANCE_EVENT||event.detail?.owner===owner)}
export function isPullRefresh(start,end){return !!start&&end.y-start.y>=75&&Math.abs(end.x-start.x)<35}
