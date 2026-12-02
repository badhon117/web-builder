import {openDB,getAll,get,put,clear,storageEstimate,requestPersistence} from './database.js';
import {ProjectManager} from './project-manager.js';
import {Editor} from './editor.js';
import {Preview} from './preview.js';
import {templates} from './templates.js';
import {createZip,readZip} from './zip.js';
import {toast,modal,download,formatBytes} from './ui.js';
const $=s=>document.querySelector(s);
const pm=new ProjectManager(),editor=new Editor($('#editor'),$('#lineNumbers')),preview=new Preview($('#preview'));
let activeFile='index.html',saveTimer=null,dirty=false,activeBottom='preview';
const fileIcon=p=>p.endsWith('.html')?'◇':p.endsWith('.css')?'◈':p.endsWith('.js')?'⌘':p.endsWith('.json')?'{}':p.endsWith('.md')?'▤':'•';
function currentFile(){return pm.findFile(activeFile);}
function setStatus(s){$('#saveStatus').textContent=s;}
function sortedFiles(){return [...(pm.current?.files||[])].sort((a,b)=>a.path.localeCompare(b.path));}
function renderTree(){const tree=$('#fileTree');tree.replaceChildren();const files=sortedFiles();for(const f of files){const row=document.createElement('div');row.className='tree-item'+(f.path===activeFile?' active':'');row.style.paddingLeft=(8+(f.path.split('/').length-1)*12)+'px';const ico=document.createElement('span');ico.className='file-icon';ico.textContent=f.folder?'▱':fileIcon(f.path);const name=document.createElement('span');name.className='file-name';name.textContent=f.path;row.append(ico,name);row.onclick=()=>{if(!f.folder)openFile(f.path);};row.oncontextmenu=e=>{e.preventDefault();fileMenu(f);};tree.append(row);}}
function renderTabs(){const tabs=$('#openTabs');tabs.replaceChildren();const f=currentFile();if(!f)return;const t=document.createElement('div');t.className='file-tab active';const s=document.createElement('span');s.textContent=fileIcon(f.path);const n=document.createElement('span');n.textContent=f.path.split('/').pop();t.append(s,n);tabs.append(t);$('#fileInfo').textContent=(f.path.split('.').pop()||'TEXT').toUpperCase()+' · UTF-8';}
function renderProjects(){const list=$('#projectList');list.replaceChildren();for(const p of pm.projects){const card=document.createElement('div');card.className='project-card';const b=document.createElement('b');b.textContent=p.name;const sm=document.createElement('small');sm.textContent=`${p.files.length} files · ${p.id===pm.current?.id?'Current project':'Open project'}`;card.append(b,sm);card.onclick=async()=>{await pm.open(p.id);activeFile=pm.current.files.find(f=>!f.folder)?.path||'index.html';loadEditor();renderAll();toast('Project opened');};card.oncontextmenu=e=>{e.preventDefault();if(confirm(`Delete project "${p.name}"?`))pm.delete(p.id).then(()=>{activeFile=pm.current.files.find(f=>!f.folder)?.path||'index.html';loadEditor();renderAll();});};list.append(card);}}
function renderTemplates(){const list=$('#templateList');list.replaceChildren();templates.forEach(t=>{const card=document.createElement('div');card.className='template-card';const ic=document.createElement('div');ic.className='template-symbol';ic.textContent=t.icon;const b=document.createElement('b');b.textContent=t.name;const sm=document.createElement('small');sm.textContent=t.description;card.append(ic,b,sm);card.onclick=async()=>{const name=await modal({title:'Create from template',label:'Project name',value:t.name,confirm:'Create'});if(name===null)return;await pm.create(name,t.files);activeFile='index.html';loadEditor();renderAll();showPanel('files');toast('Template project created');};list.append(card);});}
function renderAll(){renderTree();renderTabs();renderProjects();$('#projectName').value=pm.current?.name||'';}
function loadEditor(){const f=currentFile();editor.value=f?.content||'';dirty=false;setStatus('Saved locally');}
async function openFile(path){if(dirty)await saveFile();activeFile=path;loadEditor();renderTree();renderTabs();}
function markDirty(){dirty=true;setStatus('Unsaved changes');clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveFile(),700);}
async function saveFile(){const f=currentFile();if(!f)return;try{await pm.updateFile(activeFile,editor.value);dirty=false;setStatus('Saved locally');renderTree();if($('#autoRun').checked)runPreview();}catch(e){setStatus('Save failed');toast('Save error: '+e.message);}}

function showPanel(name) {
  const sidebar = document.querySelector('.sidebar');
  const isMobile = window.matchMedia('(max-width: 800px)').matches;

  const currentTab = document.querySelector(
    `.side-tab[data-panel="${name}"]`
  );

  const alreadyActive = currentTab?.classList.contains('active');

  // Mobile: tapping the active icon closes the drawer
  if (isMobile && alreadyActive && sidebar.classList.contains('mobile-open')) {
    sidebar.classList.remove('mobile-open');
    return;
  }

  // Activate selected sidebar tab
  document.querySelectorAll('.side-tab').forEach(button => {
    button.classList.toggle(
      'active',
      button.dataset.panel === name
    );
  });

  // Show selected panel
  document.querySelectorAll('.side-panel').forEach(panel => {
    panel.classList.toggle(
      'active',
      panel.id === 'panel-' + name
    );
  });

  // Open drawer on mobile
  if (isMobile) {
    sidebar.classList.add('mobile-open');
  }
}

function showBottom(name){activeBottom=name;document.querySelectorAll('.bottom-tab').forEach(b=>b.classList.toggle('active',b.dataset.bottom===name));document.querySelectorAll('.bottom-view').forEach(v=>v.classList.toggle('active',v.id==='view-'+name));}
function runPreview(){if(!pm.current){toast('Create a project first');return;}if(dirty)pm.updateFile(activeFile,editor.value).then(()=>{dirty=false;setStatus('Saved locally');preview.build(pm.current.files);showBottom('preview');toast('Preview updated');});else{preview.build(pm.current.files);showBottom('preview');toast('Preview updated');}}
function log(type,args){const out=$('#consoleOutput'),row=document.createElement('div');row.className='log-row '+(type==='error'?'error':type==='warn'?'warn':'');row.textContent=`${type.toUpperCase()}: ${args.join(' ')}`;out.append(row);$('#errorCount').textContent=out.querySelectorAll('.error').length;$('#problemsOutput').replaceChildren(...Array.from(out.querySelectorAll('.error')).map(x=>{const d=document.createElement('div');d.className='log-row error';d.textContent=x.textContent;return d;}));}
function clearConsole(){const out=$('#consoleOutput');out.replaceChildren();$('#errorCount').textContent='0';}
async function makeProject(){const name=await modal({title:'New project',label:'Project name',value:'My Website',confirm:'Create'});if(name===null)return;await pm.create(name);activeFile='index.html';loadEditor();renderAll();showPanel('files');toast('Project created');}
async function makeFile(folder=false){const path=await modal({title:folder?'New folder':'New file',label:folder?'Folder path':'File path',value:folder?'assets':'script.js',confirm:'Create'});if(path===null)return;try{if(folder)await pm.addFolder(path);else{await pm.addFile(path,'');activeFile=path;loadEditor();}renderAll();toast(folder?'Folder created':'File created');}catch(e){toast(e.message);}}
async function fileMenu(f){const action=prompt(`File: ${f.path}\nType: rename, delete, open`,'open');if(action==='open'&&!f.folder)openFile(f.path);if(action==='delete'){if(confirm('Delete '+f.path+'?')){await pm.deleteFile(f.path);activeFile=pm.current.files.find(x=>!x.folder)?.path||'index.html';if(!pm.findFile(activeFile))await pm.addFile(activeFile,'');loadEditor();renderAll();}}if(action==='rename'){const n=prompt('New file path',f.path);if(n)try{await pm.renameFile(f.path,n);if(activeFile===f.path)activeFile=n;renderAll();loadEditor();}catch(e){toast(e.message);}}}
async function exportZip(){await saveFile();const entries=[];for(const f of pm.current.files)if(!f.folder)entries.push([`${safeName(pm.current.name)}/${f.path}`,f.content??'']);entries.push([`${safeName(pm.current.name)}/codenest-project.json`,await pm.exportJSON()]);const blob=await createZip(entries);download(blob,`${safeName(pm.current.name)}.zip`);toast('ZIP exported');}
function safeName(n){return n.replace(/[\\/:*?"<>|]/g,'-').trim()||'project';}
async function importAny(file){try{if(file.name.toLowerCase().endsWith('.zip')){const entries=await readZip(file),map={};for(const [path,data] of entries){const clean=path.split('/').slice(1).join('/');if(!clean||clean==='codenest-project.json')continue;map[clean]=new TextDecoder().decode(data);}if(!Object.keys(map).length)throw Error('No project files found in ZIP');await pm.create(file.name.replace(/\.zip$/i,''),map);}else{const obj=JSON.parse(await file.text());await pm.importProject(obj);}activeFile=pm.current.files.find(f=>!f.folder)?.path||'index.html';loadEditor();renderAll();toast('Project imported');}catch(e){toast('Import failed: '+e.message);}}
async function storageDetails(){const est=await storageEstimate(),persisted=await requestPersistence();alert(`IndexedDB storage estimate\nUsed: ${formatBytes(est.usage||0)}\nQuota: ${formatBytes(est.quota||0)}\nPersistent storage: ${persisted?'Granted':'Not granted'}\n\nExport backups regularly. Browser storage may be cleared.`);}
function find(){const q=prompt('Find in project:');if(!q)return;const matches=[];for(const f of pm.current.files)if(!f.folder&&String(f.content).toLowerCase().includes(q.toLowerCase()))matches.push(f.path);alert(matches.length?`Found in:\n${matches.join('\n')}`:'No matches');}
function setup(){editor.onChange=markDirty;$('#runBtn').onclick=runPreview;$('#refreshPreview').onclick=runPreview;$('#saveBtn').onclick=saveFile;$('#newProject').onclick=makeProject;$('#projectAdd').onclick=makeProject;$('#newFile').onclick=()=>makeFile(false);$('#newFolder').onclick=()=>makeFile(true);$('#exportZip').onclick=exportZip;$('#importBtn').onclick=()=>$('#fileInput').click();$('#fileInput').onchange=e=>{const f=e.target.files[0];if(f)importAny(f);e.target.value='';};$('#projectName').onchange=()=>pm.rename($('#projectName').value).then(renderProjects);$('#undoBtn').onclick=()=>editor.undo();$('#redoBtn').onclick=()=>editor.redo();$('#findBtn').onclick=find;$('#storageInfo').onclick=storageDetails;$('#viewport').onchange=()=>{$('#previewFrameWrap').style.width=$('#viewport').value;};$('#previewFull').onclick=()=>{document.body.classList.toggle('fullscreen');};document.querySelectorAll('.side-tab').forEach(b=>b.onclick=()=>showPanel(b.dataset.panel));document.querySelectorAll('.bottom-tab').forEach(b=>b.onclick=()=>showBottom(b.dataset.bottom));$('#themeSelect').onchange=e=>{document.body.classList.toggle('light',e.target.value==='light');localStorage.setItem('cn-theme',e.target.value);};$('#fontSize').oninput=e=>{document.documentElement.style.setProperty('--editor-size',e.target.value+'px');};$('#clearAll').onclick=async()=>{if(confirm('Delete ALL CodeNest projects and settings from this browser? This cannot be undone.')){await clear('projects');pm.projects=[];await pm.init();activeFile='index.html';loadEditor();renderAll();toast('Local projects cleared');}};window.addEventListener('message',e=>{if(e.data?.codenest)log(e.data.type,e.data.args||[]);});}
async function main(){try{await openDB();}catch(e){toast('IndexedDB unavailable: '+e.message);}await pm.init();if(!pm.current.files.some(f=>f.path==='index.html'))await pm.addFile('index.html','<!doctype html><html><body><h1>Welcome to CodeNest</h1></body></html>');activeFile=pm.current.files.find(f=>!f.folder)?.path||'index.html';setup();loadEditor();renderAll();renderTemplates();const theme=localStorage.getItem('cn-theme');if(theme){$('#themeSelect').value=theme;document.body.classList.toggle('light',theme==='light');}if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./service-worker.js').catch(()=>{});preview.build(pm.current.files);}
main();