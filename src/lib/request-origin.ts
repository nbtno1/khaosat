/** Compare the browser origin with the actual Host header, including scheme and port.
 * Next may use its listen hostname (e.g. [::1]) in nextUrl instead of the browser hostname.
 */
export function isSameRequestOrigin(origin:string|null,host:string|null,protocol:string):boolean {
 if(!origin||!host||!["http:","https:"].includes(protocol))return false;
 try {
  const source=new URL(origin),target=new URL(protocol+"//"+host);
  if(source.username||source.password||source.pathname!=="/"||source.search||source.hash)return false;
  return source.origin===target.origin;
 }catch{return false;}
}
