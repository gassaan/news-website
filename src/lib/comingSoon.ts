// Before launch, visitors see only the "Coming soon" page (components/ComingSoon.tsx).
// Set COMING_SOON to false to launch: the full site then shows to everyone.
//
// Who still sees the full site before launch:
// - anyone logged in to the newsroom (hulhangu.com/studio) on that device;
// - a device that opened the private preview link once (hulhangu.com/?preview=…).
//   Only a fingerprint of that link's code is kept here, not the code itself.
//   hulhangu.com/?preview=off forgets it again on that device.
//
// This keeps the site from ordinary visitors and search engines. It isn't a lock:
// the pages themselves are still public files.
export const COMING_SOON = true;

const PREVIEW_HASH = "bf9aa77a125e2b33149facf8ddfea4259b856b1cc34d407d38fb59391884dce2";
const STUDIO_LOGIN = "__studio_auth_token_b2549qo6";

// Runs before the page shows. The page starts hidden behind "Coming soon"
// (data-soon on <html>); this lifts it for the newsroom and preview devices.
export const COMING_SOON_SCRIPT = `(function(){var d=document.documentElement;try{var u=new URL(location.href),k=u.searchParams.get("preview"),s=localStorage;if(k==="off")s.removeItem("hulhangu-preview");if(s.getItem("hulhangu-preview")==="1"||s.getItem("${STUDIO_LOGIN}"))d.removeAttribute("data-soon");else{var t=function(){if(document.title!=="Hulhangu")document.title="Hulhangu"};t();new MutationObserver(t).observe(document.head,{subtree:true,childList:true,characterData:true});}if(k){u.searchParams.delete("preview");history.replaceState(history.state,"",u.pathname+u.search+u.hash);if(k!=="off"&&window.crypto&&crypto.subtle)crypto.subtle.digest("SHA-256",new TextEncoder().encode(k)).then(function(h){var x="";new Uint8Array(h).forEach(function(b){x+=(b<16?"0":"")+b.toString(16)});if(x==="${PREVIEW_HASH}"){s.setItem("hulhangu-preview","1");location.reload();}});}}catch(e){}})();`;

// True while this visitor only sees "Coming soon": nothing they do is counted
// (views, reads, adverts), so the numbers stay real until launch.
export function soonLocked(): boolean {
  return COMING_SOON && typeof document !== "undefined" && document.documentElement.hasAttribute("data-soon");
}
