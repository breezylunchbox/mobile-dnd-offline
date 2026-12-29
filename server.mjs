// Run with node server.mjs and visit http://127.0.0.1:8765/
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const files=["index.html","app.js","styles.css","sw.js","engine.js","gm-core.js","model-adapter.js","manifest.json"];
createServer(async(req,res)=>{
 const file=req.url==='/'?'index.html':req.url.slice(1);
 if(!files.includes(file)){res.writeHead(404).end();return}
 const mime={html:'text/html',js:'text/javascript',css:'text/css',json:'application/json'};
 try{
 const data=await readFile(new URL(file,import.meta.url));
 res.writeHead(200,{'Content-Type':mime[file.split('.').pop()]+'; charset=utf-8'}).end(data);
 }catch{res.writeHead(500).end()}
}).listen(8765,'127.0.0.1');
