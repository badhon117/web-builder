import {getAll,get,put,remove} from './database.js';
const uid=()=>crypto.randomUUID?.()||('p'+Date.now()+Math.random().toString(16).slice(2));
export class ProjectManager{
 constructor(){this.current=null;this.projects=[];}
 async init(){this.projects=await getAll('projects');if(!this.projects.length){const p=await this.create('My First Project');this.current=p;}else{this.projects.sort((a,b)=>(b.updated||0)-(a.updated||0));this.current=this.projects[0];}return this.current;}
 async create(name,files={'index.html':'<!doctype html><html><head><meta charset="utf-8"><title>New Project</title></head><body><h1>Hello, CodeNest!</h1></body></html>'}){const p={id:uid(),name:name||'Untitled Project',created:Date.now(),updated:Date.now(),files:Object.entries(files).map(([path,content])=>({id:uid(),path,content:String(content)}))};await put('projects',p);this.projects.unshift(p);this.current=p;return p;}
 async save(){if(!this.current)return;this.current.updated=Date.now();await put('projects',this.current);this.projects=this.projects.map(p=>p.id===this.current.id?this.current:p);}
 async open(id){const p=await get('projects',id);if(!p)return null;this.current=p;return p;}
 async rename(name){if(!this.current)return;this.current.name=name.trim()||'Untitled Project';await this.save();}
 async delete(id){await remove('projects',id);this.projects=this.projects.filter(p=>p.id!==id);if(this.current?.id===id)this.current=this.projects[0]||await this.create('My First Project');}
 findFile(path){return this.current?.files.find(f=>f.path===path);}
 async addFile(path,content=''){if(!this.current)return null;if(this.findFile(path))throw Error('A file with this name already exists');const f={id:uid(),path,content};this.current.files.push(f);await this.save();return f;}
 async addFolder(path){if(!this.current)return;const f={id:uid(),path:path.replace(/\/?$/,'/')+'',content:'',folder:true};if(!this.current.files.some(x=>x.path===f.path))this.current.files.push(f);await this.save();}
 async updateFile(path,content){const f=this.findFile(path);if(!f)return;f.content=content;await this.save();}
 async renameFile(oldPath,newPath){const f=this.findFile(oldPath);if(!f)throw Error('File not found');if(this.findFile(newPath))throw Error('Name already exists');f.path=newPath;await this.save();}
 async deleteFile(path){this.current.files=this.current.files.filter(f=>f.path!==path&&!f.path.startsWith(path.replace(/\/?$/,'/')));await this.save();}
 async importProject(obj){if(!obj||!Array.isArray(obj.files))throw Error('Invalid project backup');return this.create(obj.name||'Imported Project',Object.fromEntries(obj.files.filter(f=>f.path&&!f.folder).map(f=>[f.path,f.content??''])));}
 async exportJSON(){return JSON.stringify({format:'CodeNestProject',version:1,name:this.current.name,files:this.current.files,created:this.current.created,updated:this.current.updated},null,2);}
}