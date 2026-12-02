export class Preview{
 constructor(frame){this.frame=frame;this.logs=[];this.onLog=()=>{};}
 build(files){const map=new Map(files.filter(f=>!f.folder).map(f=>[f.path.replace(/^\.\/|^\//,''),String(f.content??'')]));let html=map.get('index.html')||map.get('index.htm')||'<!doctype html><html><body><h2>No index.html found</h2><p>Create index.html in the project.</p></body></html>';
 // Replace local stylesheet and script refs with inline source so preview works in a sandbox.
 html=html.replace(/<link\b([^>]*?)href=["']([^"']+\.css(?:\?[^"']*)?)["']([^>]*)>/gi,(full,a,url,c)=>{const key=url.split('?')[0].replace(/^\.?\//,'');const css=map.get(key);return css===undefined?full:`<style>\n${css}\n</style>`;});
 html=html.replace(/<script\b([^>]*?)src=["']([^"']+\.js(?:\?[^"']*)?)["']([^>]*)>\s*<\/script>/gi,(full,a,url,c)=>{const key=url.split('?')[0].replace(/^\.?\//,'');const js=map.get(key);return js===undefined?full:`<script>\n${js.replace(/<\/script/gi,'<\\/script')}\n</script>`;});
 const bridge=`<script>(function(){function send(type,args){parent.postMessage({codenest:true,type,args:Array.from(args).map(x=>{try{return typeof x==='object'?JSON.stringify(x):String(x)}catch{return String(x)}})},'*')}['log','info','warn','error','debug'].forEach(k=>{const old=console[k];console[k]=function(){send(k,arguments);old.apply(console,arguments)}});window.addEventListener('error',e=>send('error',[e.message+' ('+e.lineno+':'+e.colno+')']));window.addEventListener('unhandledrejection',e=>send('error',['Unhandled promise: '+e.reason]));})();<\/script>`;
 if(/<head[^>]*>/i.test(html))html=html.replace(/<head[^>]*>/i,m=>m+bridge);else html=bridge+html;
 this.frame.srcdoc=html;
 }
}