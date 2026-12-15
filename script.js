
const base=[{id:'sunshine',title:'A little more sunshine',kind:'Illustration',year:'2025',art:'one',icon:'✳'},{id:'good-things',title:'Good Things, naturally',kind:'Icon design',year:'2024',art:'two',icon:'❋'},{id:'soft-hours',title:'The Soft Hours',kind:'Poster',year:'2024',art:'three',icon:'◌'},{id:'sunday-rituals',title:'Sunday Rituals',kind:'Drawing',year:'2023',art:'four',icon:'◉'},{id:'type-wild',title:'Type in the wild',kind:'3D Design',year:'2023',art:'five',icon:'Aa'},{id:'objects-feeling',title:'Objects of feeling',kind:'Painting',year:'2022',art:'six',icon:'◍'}];
let active='All';
const PROJECTS_PER_PAGE=12;
let visibleProjectLimit=PROJECTS_PER_PAGE;
let visibleProjects=[];
let editingProjectId=null;
const STORAGE_BUCKET='portfolio-projects';
const backendConfig=window.PORTFOLIO_BACKEND||{};
const cloudflareMode=backendConfig.provider==='cloudflare';
const portfolioClient=cloudflareMode&&window.createCloudflarePortfolioClient
  ? window.createCloudflarePortfolioClient(backendConfig)
  : null;
let disciplines=base.map((p,index)=>p.kind).filter((name,index,names)=>names.indexOf(name)===index).map((name,index)=>({id:'default-'+index,name,sort_order:(index+1)*10}));
let remoteProjects=[];
let currentUser=null;
const STUDIO_SESSION_TIMEOUT_MS=8*60*60*1000;
const STUDIO_SESSION_EXPIRY_KEY='portfolio-studio-session-expires-at';
let studioSessionTimer=null;
let portfolioSettings={portrait_path:null,hero_cover_path:null,show_all_work:true,site_content:{}};
let selectedVisualKey=null;
const grid=document.getElementById('grid');
const art=(p)=>{if(p.art==='one')return '<div class="art-inner shape"></div><span class="mono label">A brighter kind of everyday</span>';if(p.art==='two')return '<div class="art-inner box"></div>';if(p.art==='three')return '<div class="art-inner poster"><b>THE<br>SOFT<br>HOURS</b><small>A STUDY IN SLOW LIVING</small></div>';if(p.art==='four')return '<div class="art-inner can">SUNDAY<br>RITUALS<br><small>BODY OIL</small></div>';if(p.art==='five')return '<div class="art-inner typeposter"><b>TYPE<br>IN THE<br>WILD</b><span>FIELD NOTES — VOL. 01</span></div>';return '<div class="art-inner orb"></div>'};
function isStoryBookProject(project){return String(project.kind||'').replace(/\s+/g,'').toLowerCase()==='storybook'}
function render(direction=0){let all=getAllProjects();let shown=all.filter(x=>active==='All'||x.kind===active);visibleProjects=shown;const projectsToRender=shown.slice(0,visibleProjectLimit);grid.innerHTML=projectsToRender.map((p,index)=>'<article class="card'+(String(p.kind||'').trim().toLowerCase()==='icon design'?' card-icon-design':'')+'" role="button" tabindex="0" aria-label="Open project: '+esc(p.title)+'" data-index="'+index+'"><div class="art art-'+(p.art||'custom')+'">'+(p.image?'<img loading="lazy" decoding="async" src="'+p.image+'" data-original="'+esc(p.originalImage||p.image)+'" onerror="this.onerror=null;this.src=this.dataset.original" alt="" style="display:block;width:100%;height:auto;object-fit:unset">':(p.art&&p.art!=='custom'?art(p):'<div class="art-inner" style="font-size:76px">'+(p.icon||'✳')+'</div>'))+'</div>'+(isStoryBookProject(p)?'<div class="storybook-card-title">'+esc(p.title)+'</div>'+(p.hasStorybookGallery?'<div class="storybook-page-count">'+String(p.galleryImages.length)+' pages</div>':''):'')+'</article>').join('');document.getElementById('projectCount').textContent='('+String(all.length).padStart(2,'0')+')';const moreButton=document.getElementById('showMoreProjects'),remaining=shown.length-projectsToRender.length;if(moreButton){moreButton.hidden=remaining<=0;moreButton.textContent='Show More'}
  renderWorkImageRibbon(sourceShown);if(direction){grid.classList.remove('slide-next','slide-previous','slide-out-left','slide-out-right');void grid.offsetWidth;grid.classList.add(direction>0?'slide-next':'slide-previous')}}function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}let categoryTransition=0,disciplineWaveShape=0;function renderFilters(){const container=document.querySelector('.filters');if(!container)return;const visibleDisciplines=disciplines.filter(d=>d.is_visible!==false),allWorkVisible=portfolioSettings.show_all_work!==false;if(active==='All'&&!allWorkVisible&&visibleDisciplines.length)active=visibleDisciplines[0].name;if(active!=='All'&&!visibleDisciplines.some(d=>d.name===active))active=allWorkVisible?'All':(visibleDisciplines[0]?.name||'All');const names=[...(allWorkVisible?['All']:[]),...visibleDisciplines.map(d=>d.name)];container.innerHTML=names.map(name=>'<button class="filter '+(active===name?'active':'')+'" data-kind="'+esc(name)+'">'+esc(name==='All'?'All work':name)+'</button>').join('');const buttons=[...container.querySelectorAll('.filter')];buttons.forEach((button,index)=>button.onclick=()=>{const previousIndex=buttons.findIndex(x=>x.classList.contains('active'));container.querySelector('.filter.active')?.classList.remove('active');button.classList.add('active');active=button.dataset.kind;const sheet=document.querySelector('.work-sheet');if(sheet){disciplineWaveShape=disciplineWaveShape%8+1;sheet.dataset.waveShape=String(disciplineWaveShape)}visibleProjectLimit=PROJECTS_PER_PAGE;const direction=Math.sign(index-previousIndex);if(!direction){render();return}const transitionId=++categoryTransition;grid.classList.remove('slide-next','slide-previous','slide-out-left','slide-out-right');void grid.offsetWidth;grid.classList.add(direction>0?'slide-out-left':'slide-out-right');grid.addEventListener('animationend',function finishExit(){if(transitionId!==categoryTransition)return;render(direction)},{once:true})})}
renderFilters();
const modal=document.getElementById('modal'),content=document.getElementById('panelContent');function open(){modal.classList.remove('project-mode');modal.classList.add('open');currentUser?showStudio():showLogin()}function close(){modal.classList.remove('open','project-mode')}function showProject(p){
if(isStoryBookProject(p)&&p.hasStorybookGallery){showStorybookGallery(p);return}
let preview=(p.originalImage||p.image)?'<img src="'+esc(p.originalImage||p.image)+'" alt="" draggable="false">':(p.art&&p.art!=='custom')?art(p):'<div class="art-inner" style="font-size:76px">'+(p.icon||'✳')+'</div>';
content.innerHTML='<div class="project-view"><div class="project-stage" id="projectStage"><div class="project-canvas" id="projectCanvas"><div class="project-preview art '+(p.art?'art-'+p.art:'')+'">'+preview+'</div></div></div><div class="project-overlay-title"><div class="mono">'+esc(p.kind)+'</div><h2>'+esc(p.title)+'</h2></div><div class="project-nav" aria-label="Project navigation"><button type="button" id="projectPrev" aria-label="Previous project">← <span>Previous</span></button><button type="button" id="projectNext" aria-label="Next project"><span>Next</span> →</button></div><div class="project-zoom-controls"><button type="button" id="zoomOut" aria-label="Zoom out">−</button><button type="button" id="zoomReset">Reset</button><button type="button" id="zoomIn" aria-label="Zoom in">+</button></div></div>';
modal.classList.add('project-mode','open');
const currentIndex=visibleProjects.findIndex(project=>project.id===p.id),previous=document.getElementById('projectPrev'),next=document.getElementById('projectNext');
previous.disabled=currentIndex<=0;next.disabled=currentIndex<0||currentIndex>=visibleProjects.length-1;
previous.onclick=()=>{if(currentIndex>0)showProject(visibleProjects[currentIndex-1])};next.onclick=()=>{if(currentIndex>=0&&currentIndex<visibleProjects.length-1)showProject(visibleProjects[currentIndex+1])};
const stage=document.getElementById('projectStage'),canvas=document.getElementById('projectCanvas');
let zoom=1,panX=0,panY=0,drag=null,pinch=null;const pointers=new Map();
const apply=()=>{canvas.style.transform='translate3d('+panX+'px,'+panY+'px,0) scale('+zoom+')'};
const setZoom=value=>{zoom=Math.max(1,Math.min(4,value));if(zoom===1){panX=0;panY=0}apply()};
document.getElementById('zoomIn').onclick=()=>setZoom(zoom*1.35);document.getElementById('zoomOut').onclick=()=>setZoom(zoom/1.35);document.getElementById('zoomReset').onclick=()=>{zoom=1;panX=panY=0;apply()};
stage.addEventListener('wheel',e=>{e.preventDefault();setZoom(zoom*(e.deltaY<0?1.12:1/1.12))},{passive:false});
const pointerDistance=()=>{const pts=[...pointers.values()];return Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y)};
stage.addEventListener('pointerdown',e=>{if(e.button!==undefined&&e.button!==0)return;e.preventDefault();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});stage.setPointerCapture(e.pointerId);if(pointers.size===2){pinch={distance:pointerDistance()||1,zoom,panX,panY,centerX:[...pointers.values()].reduce((sum,v)=>sum+v.x,0)/2,centerY:[...pointers.values()].reduce((sum,v)=>sum+v.y,0)/2};drag=null}else if(pointers.size===1){drag={id:e.pointerId,x:e.clientX,y:e.clientY,panX,panY}}});
stage.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size>=2&&pinch){const centerX=[...pointers.values()].reduce((sum,v)=>sum+v.x,0)/2,centerY=[...pointers.values()].reduce((sum,v)=>sum+v.y,0)/2;zoom=Math.max(1,Math.min(4,pinch.zoom*pointerDistance()/pinch.distance));panX=pinch.panX+centerX-pinch.centerX;panY=pinch.panY+centerY-pinch.centerY;if(zoom===1){panX=0;panY=0}apply()}else if(drag&&drag.id===e.pointerId){panX=drag.panX+e.clientX-drag.x;panY=drag.panY+e.clientY-drag.y;apply()}});
const stopPointer=e=>{pointers.delete(e.pointerId);pinch=null;if(pointers.size===1){const[id,point]=[...pointers.entries()][0];drag={id,x:point.x,y:point.y,panX,panY}}else drag=null};stage.addEventListener('pointerup',stopPointer);stage.addEventListener('pointercancel',stopPointer);stage.addEventListener('lostpointercapture',stopPointer);
stage.addEventListener('dblclick',()=>setZoom(zoom>1?1:2))
}
document.getElementById('showMoreProjects').onclick=revealMoreProjects;function showStorybookGallery(p){const previews=p.galleryPreviewImages&&p.galleryPreviewImages.length?p.galleryPreviewImages:p.galleryImages;content.innerHTML='<div class="storybook-gallery-view"><header class="storybook-gallery-head"><div class="mono">'+esc(p.kind)+'</div><h2>'+esc(p.title)+'</h2><p>Choose a page to view it full screen.</p></header><div class="storybook-page-grid">'+(previews.length?previews.map((src,index)=>'<button type="button" class="storybook-page-card" data-page-index="'+index+'"><img src="'+esc(src)+'" alt="'+esc(p.title)+' — page '+(index+1)+'" loading="lazy"><span>PAGE '+String(index+1).padStart(2,'0')+'</span></button>').join(''):'<p class="storybook-empty">No story pages added beyond the cover photo.</p>')+'</div></div>';modal.classList.add('project-mode','open');const pageGrid=content.querySelector('.storybook-page-grid');pageGrid.onclick=e=>{const card=e.target.closest('[data-page-index]');if(card)showStorybookPage(p,Number(card.dataset.pageIndex))}}
function showStorybookPage(p,index){const total=p.galleryImages.length;index=Math.max(0,Math.min(total-1,index));content.innerHTML='<div class="storybook-page-view"><header class="storybook-page-head"><button type="button" class="storybook-back" id="storybookBack">← All pages</button><div class="mono">'+esc(p.title)+' · '+String(index+1).padStart(2,'0')+' / '+String(total).padStart(2,'0')+'</div></header><button type="button" class="storybook-page-nav storybook-page-prev" id="storybookPagePrev" aria-label="Previous page" '+(index===0?'disabled':'')+'>← <span>Previous</span></button><img class="storybook-full-page" src="'+esc(p.galleryImages[index])+'" alt="'+esc(p.title)+' — page '+(index+1)+'"><button type="button" class="storybook-page-nav storybook-page-next" id="storybookPageNext" aria-label="Next page" '+(index===total-1?'disabled':'')+'><span>Next</span> →</button></div>';modal.classList.add('project-mode','open');document.getElementById('storybookBack').onclick=()=>showStorybookGallery(p);document.getElementById('storybookPagePrev').onclick=()=>{if(index>0)showStorybookPage(p,index-1)};document.getElementById('storybookPageNext').onclick=()=>{if(index<total-1)showStorybookPage(p,index+1)}}
grid.addEventListener('click',e=>{const card=e.target.closest('.card');if(card)showProject(visibleProjects[Number(card.dataset.index)])});grid.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList.contains('card')){e.preventDefault();showProject(visibleProjects[Number(e.target.dataset.index)])}});document.getElementById('loginBtn').onclick=e=>{e.preventDefault();open()};document.getElementById('close').onclick=close;modal.onclick=e=>{if(e.target===modal)close()};document.addEventListener('keydown',e=>{if(e.key==='Escape')close();else if(modal.classList.contains('project-mode')&&e.key==='ArrowLeft')(document.getElementById('storybookPagePrev')||document.getElementById('projectPrev'))?.click();else if(modal.classList.contains('project-mode')&&e.key==='ArrowRight')(document.getElementById('storybookPageNext')||document.getElementById('projectNext'))?.click()});function getAllProjects(){return remoteProjects}
const STORYBOOK_DESCRIPTION_PREFIX='__STORYBOOK_GALLERY_V1__:';function encodeStorybookDescription(text,paths){return STORYBOOK_DESCRIPTION_PREFIX+JSON.stringify({text:text||'',paths})}function decodeProjectDescription(value){if(!value||!value.startsWith(STORYBOOK_DESCRIPTION_PREFIX))return{text:value||'',paths:[]};try{const data=JSON.parse(value.slice(STORYBOOK_DESCRIPTION_PREFIX.length));return{text:typeof data.text==='string'?data.text:'',paths:Array.isArray(data.paths)?data.paths.filter(path=>typeof path==='string'):[]}}catch{return{text:value,paths:[]}}}
function mapProject(row){const decoded=decodeProjectDescription(row.description);const galleryPaths=decoded.paths.filter(path=>path!==row.cover_path);let image='',originalImage='',galleryImages=[],galleryPreviewImages=[];if(row.cover_path&&portfolioClient){const storage=portfolioClient.storage.from(STORAGE_BUCKET);originalImage=storage.getPublicUrl(row.cover_path).data.publicUrl;image=storage.getPublicUrl(getProjectPreviewPath(row.cover_path)).data.publicUrl;galleryImages=galleryPaths.map(path=>storage.getPublicUrl(path).data.publicUrl);galleryPreviewImages=galleryPaths.map(path=>storage.getPublicUrl(getProjectPreviewPath(path)).data.publicUrl)}return{id:row.id,slug:row.slug,title:row.title,kind:row.category,year:String(row.year),description:decoded.text,galleryPaths,galleryImages,galleryPreviewImages,hasStorybookGallery:String(row.description||'').startsWith(STORYBOOK_DESCRIPTION_PREFIX),art:row.art_key||'custom',icon:'✳',image,originalImage,cover_path:row.cover_path,sort_order:row.sort_order,is_published:row.is_published===false||row.is_published===0?false:true}}
const PORTFOLIO_CACHE_PREFIX='portfolio-cache-v1:'+(cloudflareMode?'cloudflare:':'');
let passwordRecoveryPending=false;
const PASSWORD_RECOVERY_COOLDOWN_KEY='portfolio-password-recovery-cooldown-until';
const PASSWORD_RECOVERY_COOLDOWN_MS=60*1000;
let passwordRecoveryCooldownUntil=0,passwordRecoveryCountdownTimer=null;
function readPortfolioCache(name){try{const value=localStorage.getItem(PORTFOLIO_CACHE_PREFIX+name);return value?JSON.parse(value):null}catch(error){console.warn('Could not read the portfolio cache:',error);return null}}
function writePortfolioCache(name,value){try{localStorage.setItem(PORTFOLIO_CACHE_PREFIX+name,JSON.stringify(value))}catch(error){console.warn('Could not save the portfolio cache:',error)}}
function passwordRecoveryWaitMs(){let storedUntil=0;try{storedUntil=Number(localStorage.getItem(PASSWORD_RECOVERY_COOLDOWN_KEY))||0}catch(error){console.warn('Could not read the password recovery cooldown:',error)}return Math.max(0,Math.max(storedUntil,passwordRecoveryCooldownUntil)-Date.now())}
function updatePasswordRecoveryButton(){const remainingMs=passwordRecoveryWaitMs(),button=document.getElementById('forgotPassword');if(button){button.disabled=remainingMs>0;if(remainingMs>0){const seconds=Math.ceil(remainingMs/1000);button.textContent='Retry in '+String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')}else button.textContent='Forgot password?'}if(remainingMs<=0){if(passwordRecoveryCountdownTimer){clearInterval(passwordRecoveryCountdownTimer);passwordRecoveryCountdownTimer=null}try{localStorage.removeItem(PASSWORD_RECOVERY_COOLDOWN_KEY)}catch(error){console.warn('Could not clear the password recovery cooldown:',error)}}}
function startPasswordRecoveryCooldown(){passwordRecoveryCooldownUntil=Date.now()+PASSWORD_RECOVERY_COOLDOWN_MS;try{localStorage.setItem(PASSWORD_RECOVERY_COOLDOWN_KEY,String(passwordRecoveryCooldownUntil))}catch(error){console.warn('Could not save the password recovery cooldown:',error)}if(passwordRecoveryCountdownTimer)clearInterval(passwordRecoveryCountdownTimer);updatePasswordRecoveryButton();passwordRecoveryCountdownTimer=setInterval(updatePasswordRecoveryButton,1000)}
function isPasswordRecoveryRateLimited(error){return Boolean(error&&(error.status===429||/rate.?limit|too.?many.?requests/i.test(String(error.code||'')+' '+String(error.message||''))))}
async function loadProjects(){if(!portfolioClient)throw new Error('The Cloudflare portfolio backend is not configured.');const cached=readPortfolioCache('projects');if(Array.isArray(cached)){remoteProjects=cached.map(mapProject);render()}const{data,error}=await portfolioClient.from('projects').select('*').order('sort_order',{ascending:true}).order('created_at',{ascending:true});if(error){toast('Could not load projects: '+error.message);return}const rows=data||[];writePortfolioCache('projects',rows);remoteProjects=rows.map(mapProject);render()}
function clearStudioSessionTimeout(){if(studioSessionTimer)clearTimeout(studioSessionTimer);studioSessionTimer=null;localStorage.removeItem(STUDIO_SESSION_EXPIRY_KEY)}
async function expireStudioSession(){clearStudioSessionTimeout();currentUser=null;editingProjectId=null;if(portfolioClient)await portfolioClient.auth.signOut();close();toast('Studio session expired after 8 hours. Please sign in again.')}
function startStudioSessionTimeout(){const storedExpiry=Number(localStorage.getItem(STUDIO_SESSION_EXPIRY_KEY));const expiresAt=storedExpiry||Date.now()+STUDIO_SESSION_TIMEOUT_MS;if(expiresAt<=Date.now()){expireStudioSession();return false}if(!storedExpiry)localStorage.setItem(STUDIO_SESSION_EXPIRY_KEY,String(expiresAt));if(studioSessionTimer)clearTimeout(studioSessionTimer);studioSessionTimer=setTimeout(expireStudioSession,expiresAt-Date.now());return true}
async function initializeBackend(){try{if(!cloudflareMode)throw new Error('The Cloudflare backend must be enabled in backend-config.js.');if(!portfolioClient)throw new Error('The Cloudflare frontend adapter is not loaded.');await portfolioClient.auth.initialize();portfolioClient.auth.onAuthStateChange(event=>{if(event==='PASSWORD_RECOVERY'){passwordRecoveryPending=true;showPasswordReset()}else if(event==='SIGNED_OUT'){currentUser=null;editingProjectId=null;portfolioClient.setAdmin(false);clearStudioSessionTimeout()}});const params=new URLSearchParams(location.search);if(params.get('mode')==='resetPassword'&&params.get('oobCode')){passwordRecoveryPending=true;showPasswordReset()}await loadProjects();await loadPortfolioSettings();await loadDisciplines();const{data,error}=await portfolioClient.auth.getSession();if(error)throw error;if(data.session&&!passwordRecoveryPending)await acceptSession(data.session,false)}catch(error){console.error('Could not initialize the portfolio backend:',error);toast(error.message||'Could not initialize the portfolio backend.')}}
async function acceptSession(session,notify){if(session.user.emailVerified===false){currentUser=null;portfolioClient.setAdmin(false);await portfolioClient.auth.signOut();if(notify)toast('Verify your Firebase email before signing in to Studio.');return}if(!notify&&!startStudioSessionTimeout()){await portfolioClient.auth.signOut();return}const{data,error}=await portfolioClient.from('portfolio_admins').select('user_id').eq('user_id',session.user.id).maybeSingle();if(error||!data){currentUser=null;portfolioClient.setAdmin(false);await portfolioClient.auth.signOut();if(notify)toast(error&&error.message?error.message:'This account is not approved for Studio access.');return}portfolioClient.setAdmin(true);currentUser=session.user;await loadProjects();if(notify){localStorage.setItem(STUDIO_SESSION_EXPIRY_KEY,String(Date.now()+STUDIO_SESSION_TIMEOUT_MS));startStudioSessionTimeout();toast('Signed in to Studio.');showStudio()} }
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&currentUser&&Number(localStorage.getItem(STUDIO_SESSION_EXPIRY_KEY))<=Date.now())expireStudioSession()});window.addEventListener('storage',event=>{if(event.key===STUDIO_SESSION_EXPIRY_KEY&&!event.newValue&&currentUser){currentUser=null;editingProjectId=null;close();toast('Studio session ended. Please sign in again.')}});
function portfolioImageUrl(path){return path&&portfolioClient?portfolioClient.storage.from(STORAGE_BUCKET).getPublicUrl(path).data.publicUrl:''}
function setVisualText(key,value){const node=document.querySelector("[data-visual-key=\""+CSS.escape(key)+"\"]");if(!node)return;node.textContent=value;if(key==="contactEmail")node.closest("a")?.setAttribute("href","mailto:"+value.trim())}
function applySiteContent(){Object.entries(portfolioSettings.site_content||{}).forEach(([key,value])=>{if(typeof value==="string")setVisualText(key,value)})}
function applyPortfolioSettings(){applySiteContent();const portraitWrap=document.querySelector('.about-portrait');let portrait=portraitWrap&&portraitWrap.querySelector('img');if(portraitWrap&&portfolioSettings.portrait_path){if(!portrait){portrait=document.createElement('img');portrait.alt='Subrata';portraitWrap.prepend(portrait)}portrait.src=portfolioImageUrl(portfolioSettings.portrait_path)}else if(portrait)portrait.remove();const titleAvatar=document.querySelector('.hero-title-avatar');if(titleAvatar)titleAvatar.src=portfolioSettings.portrait_path?portfolioImageUrl(portfolioSettings.portrait_path):'assets/subrata-portrait.svg';const hero=document.querySelector('.hero-art');if(hero){if(portfolioSettings.hero_cover_path){const url=portfolioImageUrl(portfolioSettings.hero_cover_path);hero.style.setProperty('--hero-cover-image','url("'+url.replace(/"/g,'%22')+'")');hero.classList.add('has-cover')}else{hero.style.removeProperty('--hero-cover-image');hero.classList.remove('has-cover')}}const portraitPreview=document.getElementById('portraitPreview'),heroPreview=document.getElementById('heroPreview');if(portraitPreview)portraitPreview.src=portfolioImageUrl(portfolioSettings.portrait_path)||portraitPreview.dataset.defaultSrc;if(heroPreview){const url=portfolioImageUrl(portfolioSettings.hero_cover_path);heroPreview.style.backgroundImage=url?'url("'+url.replace(/"/g,'%22')+'")':'';heroPreview.classList.toggle('has-image',!!url)}}
async function saveVisualContent(key,value){const next={...(portfolioSettings.site_content||{}),[key]:value};const{error}=await portfolioClient.from('portfolio_settings').update({site_content:next,updated_at:new Date().toISOString()}).eq('id',true);if(error){toast('Could not save page text. '+error.message);return}portfolioSettings.site_content=next;writePortfolioCache('settings',portfolioSettings);document.getElementById('visualSaveStatus').textContent='Saved to the live site.';toast('Page text updated.')}
function handleVisualMessage(event){if(event.origin!==location.origin)return;const data=event.data||{};const frame=document.getElementById('visualFrame');if(!frame||event.source!==frame.contentWindow||frame.closest('.visual-editor')?.classList.contains('is-locked'))return;if(data.type==='visual-select-text'){selectedVisualKey=data.key;document.getElementById('visualTextLabel').textContent='Editing: '+data.key;document.getElementById('visualText').value=data.value;document.getElementById('visualTextEditor').hidden=false;document.getElementById('visualSaveStatus').textContent='Changes preview as you type.';document.getElementById('visualText').focus()}else if(data.type==='visual-select-project'){const project=getAllProjects().find(item=>item.id===data.id);if(project){beginProjectEdit(project.id);document.getElementById('upload').scrollIntoView({behavior:'smooth',block:'start'});toast('Project selected. Edit its details and cover in the project form.')}}else if(data.type==='visual-select-image'){const field=document.getElementById(data.key==='hero_cover_path'?'heroFile':'portraitFile');field?.closest('.site-image-setting')?.scrollIntoView({behavior:'smooth',block:'center'});field?.focus()}}
window.addEventListener('message',handleVisualMessage);
async function loadDisciplines(){if(!portfolioClient)throw new Error('The Cloudflare portfolio backend is not configured.');const{data,error}=await portfolioClient.from('portfolio_disciplines').select('id,name,sort_order,is_visible').order('sort_order',{ascending:true}).order('name',{ascending:true});if(error){toast('Could not load disciplines: '+error.message);return}disciplines=data||[];renderFilters();render();populateDisciplineSelect();renderStudioDisciplines()}
function populateDisciplineSelect(selected){const select=document.getElementById('pkind');if(!select)return;const wanted=selected||select.value;const visibleDisciplines=disciplines.filter(d=>d.is_visible!==false);select.innerHTML=visibleDisciplines.length?visibleDisciplines.map(d=>'<option value="'+esc(d.name)+'">'+esc(d.name)+'</option>').join(''):'<option value="">Show or add a discipline first</option>';if(wanted&&visibleDisciplines.some(d=>d.name===wanted))select.value=wanted}
function renderStudioDisciplines(){const box=document.getElementById('disciplineList');if(!box)return;const rows=[{id:'__all_work__',name:'All work',is_visible:portfolioSettings.show_all_work!==false,is_all_work:true},...disciplines];box.innerHTML=rows.map(d=>'<div class="discipline-row '+(d.is_visible===false?'is-hidden':'')+(d.is_all_work?' all-work-row':'')+'"><span class="discipline-name">'+esc(d.name)+'<small class="discipline-status">'+(d.is_visible===false?'Hidden from portfolio':'Visible on portfolio')+'</small></span><div class="discipline-actions"><button type="button" '+(d.is_all_work?'data-toggle-all-work':'data-toggle-discipline="'+esc(d.id)+'"')+' aria-label="'+(d.is_visible===false?'Show ':'Hide ')+esc(d.name)+'">'+(d.is_visible===false?'Show':'Hide')+'</button>'+(d.is_all_work?'':'<button type="button" data-delete-discipline="'+esc(d.id)+'">Delete</button>')+'</div></div>').join('')||'<p class="discipline-empty">No disciplines yet. Add one above.</p>';box.onclick=e=>{const allWork=e.target.closest('[data-toggle-all-work]');if(allWork){toggleAllWork();return}const toggle=e.target.closest('[data-toggle-discipline]');if(toggle){toggleDiscipline(toggle.dataset.toggleDiscipline);return}const remove=e.target.closest('[data-delete-discipline]');if(remove)deleteDiscipline(remove.dataset.deleteDiscipline)}}
async function toggleAllWork(){const visible=portfolioSettings.show_all_work!==false;const next=!visible;const{error}=await portfolioClient.from('portfolio_settings').update({show_all_work:next,updated_at:new Date().toISOString()}).eq('id',true);if(error){toast(error.message||'Could not update All work visibility.');return}portfolioSettings.show_all_work=next;writePortfolioCache('settings',portfolioSettings);if(!next&&active==='All')active=disciplines.find(d=>d.is_visible!==false)?.name||'All';renderFilters();render();renderStudioDisciplines();toast('All work filter '+(next?'shown':'hidden')+' on the portfolio.')}
async function toggleDiscipline(id){const discipline=disciplines.find(d=>d.id===id);if(!discipline)return;const isVisible=discipline.is_visible===false;const{error}=await portfolioClient.from('portfolio_disciplines').update({is_visible:isVisible}).eq('id',id);if(error){toast(error.message||'Could not update discipline visibility.');return}if(!isVisible&&active===discipline.name)active='All';await loadDisciplines();toast('“'+discipline.name+'” is now '+(isVisible?'visible':'hidden')+' on the portfolio.')}
async function addDiscipline(){const input=document.getElementById('newDiscipline'),button=document.getElementById('addDiscipline'),name=input.value.trim();if(!name){toast('Enter a discipline name.');return}if(name.length>40){toast('Discipline names must be 40 characters or fewer.');return}if(disciplines.some(d=>d.name.toLowerCase()===name.toLowerCase())){toast('That discipline already exists.');return}button.disabled=true;try{const sortOrder=Math.max(0,...disciplines.map(d=>Number(d.sort_order)||0))+10;const{error}=await portfolioClient.from('portfolio_disciplines').insert({name,sort_order:sortOrder});if(error)throw error;input.value='';await loadDisciplines();toast('Discipline added.')}catch(error){toast(error.message||'Could not add the discipline.')}finally{button.disabled=false}}
async function deleteDiscipline(id){const discipline=disciplines.find(d=>d.id===id);if(!discipline||!confirm('Delete the “'+discipline.name+'” discipline?'))return;const{count,error:countError}=await portfolioClient.from('projects').select('id',{count:'exact',head:true}).eq('category',discipline.name);if(countError){toast(countError.message);return}if(count){toast('Move the '+count+' project(s) in this discipline to another category before deleting it.');return}const{error}=await portfolioClient.from('portfolio_disciplines').delete().eq('id',id);if(error){toast(error.message);return}if(active===discipline.name)active='All';await loadDisciplines();toast('Discipline deleted.')}
async function loadPortfolioSettings(){const cached=readPortfolioCache('settings');if(cached&&typeof cached==='object'&&!Array.isArray(cached)){portfolioSettings={...portfolioSettings,...cached};applyPortfolioSettings();renderFilters();render()}const{data,error}=await portfolioClient.from('portfolio_settings').select('portrait_path,hero_cover_path,show_all_work').eq('id',true).maybeSingle();if(error){toast('Could not load site images: '+error.message);return}if(data){portfolioSettings={...portfolioSettings,...data};const result=await portfolioClient.from('portfolio_settings').select('site_content').eq('id',true).maybeSingle();if(!result.error&&result.data)portfolioSettings.site_content=result.data.site_content||{};writePortfolioCache('settings',portfolioSettings);applyPortfolioSettings();renderFilters();render()}}
async function saveSiteImage(fileId,column,buttonId,label){const input=document.getElementById(fileId),button=document.getElementById(buttonId),file=input&&input.files[0];if(!file){toast('Choose an image for '+label.toLowerCase()+' first.');return}button.disabled=true;button.textContent='Saving…';let newPath=null;try{newPath=await uploadCover(file);const oldPath=portfolioSettings[column];const patch={[column]:newPath,updated_at:new Date().toISOString()};const{error}=await portfolioClient.from('portfolio_settings').update(patch).eq('id',true);if(error)throw error;portfolioSettings[column]=newPath;writePortfolioCache('settings',portfolioSettings);applyPortfolioSettings();input.value='';if(oldPath){const{error:removeError}=await portfolioClient.storage.from(STORAGE_BUCKET).remove([oldPath]);if(removeError)toast(label+' updated; old image cleanup failed: '+removeError.message)}toast(label+' updated for the live site.')}catch(error){if(newPath)await portfolioClient.storage.from(STORAGE_BUCKET).remove([newPath]);toast(error.message||'Could not update '+label.toLowerCase()+'.')}finally{button.disabled=false;button.textContent='Save '+label}}
function showLogin(message='Sign in with your approved Studio account.'){
  editingProjectId=null;
  content.innerHTML='<form class="signin-form" id="signin"><h2>Welcome back.</h2><p>Sign in to manage projects in your studio.</p>'+
    (message?'<p class="hint">'+esc(message)+'</p>':'')+
    '<div class="field"><label for="email">Email address</label><input type="email" required autocomplete="username" placeholder="you@example.com" id="email"></div>'+
    '<div class="field"><label for="password">Password</label><input type="password" required autocomplete="current-password" placeholder="••••••••" id="password"></div>'+
    '<button class="submit" '+(!portfolioClient?'disabled':'')+'>Sign in to your studio ↗</button>'+
    (portfolioClient?'<button class="password-recovery-link" type="button" id="forgotPassword">Forgot password?</button><button class="password-recovery-link" type="button" id="resendVerification">Resend verification email</button>':'<p class="hint">Cloudflare backend is not configured in backend-config.js.</p>')+
    '</form>';
  const form=document.getElementById('signin');
  form.onsubmit=async event=>{
    event.preventDefault();
    if(!portfolioClient)return;
    const button=form.querySelector('.submit');
    button.disabled=true;
    button.textContent='Signing in…';
    const{data,error}=await portfolioClient.auth.signInWithPassword({email:document.getElementById('email').value.trim(),password:document.getElementById('password').value});
    button.disabled=false;
    button.textContent='Sign in to your studio ↗';
    if(error){toast(error.message);return}
    await acceptSession(data.session,true)
  };
  const forgotButton=document.getElementById('forgotPassword');
  if(forgotButton){
    updatePasswordRecoveryButton();
    forgotButton.onclick=async()=>{
      const emailInput=document.getElementById('email');
      if(!emailInput.reportValidity())return;
      forgotButton.disabled=true;
      forgotButton.textContent='Sending recovery link…';
      try{
        if(!backendConfig.siteUrl)throw new Error('Password recovery is not configured with the live site URL.');
        const redirectTo=new URL(backendConfig.siteUrl).toString();
        const{error}=await portfolioClient.auth.resetPasswordForEmail(emailInput.value.trim(),{redirectTo});
        if(error)throw error;
        toast('If an account exists for that email, a recovery link has been sent.');
        startPasswordRecoveryCooldown()
      }catch(error){
        if(isPasswordRecoveryRateLimited(error)){
          startPasswordRecoveryCooldown();
          toast('Firebase is rate limiting recovery emails. Try again in at least 60 seconds; project limits may require a longer wait.')
        }else toast(error.message||'Could not send a recovery email.')
      }finally{updatePasswordRecoveryButton()}
    }
    const resendVerificationButton=document.getElementById('resendVerification');
    if(resendVerificationButton)resendVerificationButton.onclick=async()=>{
      const emailInput=document.getElementById('email'),passwordInput=document.getElementById('password');
      if(!emailInput.reportValidity()||!passwordInput.reportValidity())return;
      resendVerificationButton.disabled=true;
      resendVerificationButton.textContent='Sending verification email…';
      try{
        const{error}=await portfolioClient.auth.resendVerificationEmail({
          email:emailInput.value.trim(),
          password:passwordInput.value
        });
        if(error)throw error;
        toast('Verification email sent. Check your inbox and spam folder.');
      }catch(error){
        if(isPasswordRecoveryRateLimited(error))toast('Firebase is temporarily limiting verification emails. Try again later.');
        else toast(error.message||'Could not resend the verification email.');
      }finally{
        resendVerificationButton.disabled=false;
        resendVerificationButton.textContent='Resend verification email';
      }
    };
  }
}
function showPasswordReset(){editingProjectId=null;modal.classList.remove('project-mode');modal.classList.add('open');content.innerHTML='<form class="signin-form" id="passwordReset"><h2>Reset your password.</h2><p>Choose a new password for your Studio account.</p><div class="field"><label for="resetPassword">New password</label><input type="password" id="resetPassword" required minlength="8" autocomplete="new-password"></div><div class="field"><label for="confirmResetPassword">Confirm new password</label><input type="password" id="confirmResetPassword" required minlength="8" autocomplete="new-password"></div><button class="submit">Save new password</button></form>';const form=document.getElementById('passwordReset'),button=form.querySelector('.submit');form.onsubmit=async event=>{event.preventDefault();const password=document.getElementById('resetPassword').value,confirmation=document.getElementById('confirmResetPassword').value;if(password!==confirmation){toast('The new passwords do not match.');return}button.disabled=true;button.textContent='Saving…';try{const resetCode=new URLSearchParams(location.search).get('oobCode');if(!resetCode)throw new Error('This password reset link is invalid or expired.');const{error}=await portfolioClient.auth.confirmPasswordReset(resetCode,password);if(error)throw error}catch(error){toast(error.message||'Could not reset the password.');button.disabled=false;button.textContent='Save new password';return}passwordRecoveryPending=false;form.reset();history.replaceState(null,'',location.pathname+location.hash);showLogin('Your password has been reset. Sign in with your new password.');try{const{error}=await portfolioClient.auth.signOut();if(error)throw error;toast('Password reset. Sign in with your new password.')}catch(error){toast('Your password was reset, but the recovery session could not be ended: '+error.message)}}}
function showStudio(){if(!currentUser){showLogin();return}content.innerHTML='<div class="upload-form show"><h2 id="studioHeading">Your studio.</h2><p id="studioHelp">Add a project and publish it to the live portfolio.</p><section class="visual-editor"><div class="visual-editor-head"><div><h3>Live page editor</h3><p>Click text in the preview to edit it. Click a project card to edit that project.</p></div><span class="visual-editor-hint">Select anything with the dashed outline</span></div><iframe id="visualFrame" src="index.html?visual-preview=1" title="Live portfolio preview"></iframe><div id="visualTextEditor" class="visual-text-editor" hidden><label id="visualTextLabel" for="visualText">Selected text</label><textarea id="visualText" rows="3"></textarea><div class="visual-text-actions"><span id="visualSaveStatus" aria-live="polite"></span><button type="button" class="submit" id="saveVisualText">Save text</button></div></div></section><form id="upload"><div class="field"><label for="ptitle">Project title</label><input required maxlength="120" placeholder="A name worth remembering" id="ptitle"></div><div class="field"><label for="pkind">Discipline</label><select id="pkind" style="border:1px solid var(--line);padding:12px;background:#fffefa"><option>Illustration</option></select></div><div class="field"><label for="pdescription">Description</label><textarea id="pdescription" rows="3" maxlength="1000" placeholder="A few words about the project"></textarea></div><div class="field"><label for="pfile">Cover image</label><div class="file-drop-zone" id="projectFileDrop"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" id="pfile"><span class="file-drop-hint">Drop one cover image here or choose a file.</span></div><small>JPEG, PNG, WebP, or GIF; maximum 8 MB. The original and WebP preview are saved.</small></div><section class="batch-upload"><h3>Upload multiple projects</h3><p>Choose several images to create one project per file. The selected discipline will be used, and each project title will come from its filename.</p><div class="file-drop-zone" id="batchProjectDrop"><input type="file" id="batchProjectFiles" accept="image/jpeg,image/png,image/webp,image/gif" multiple><span class="file-drop-hint">Drop multiple images here or choose files.</span></div><p id="batchUploadStatus" class="batch-upload-status" aria-live="polite"></p></section><div class="project-submit-slot"><button type="button" class="submit" id="projectSubmit">Publish selected projects ↗</button><button type="button" class="submit cancel-edit" id="cancelEdit" hidden>Cancel edit</button></div><section class="storybook-upload"><h3>Create one storybook card</h3><p>Upload all pages of one story together. They will appear as one card under the Story book discipline.</p><div class="field"><label for="storybookTitle">Story title</label><input id="storybookTitle" maxlength="120" placeholder="Name this story"></div><div class="field"><label for="storybookFiles">Story pages</label><div class="file-drop-zone" id="storybookDrop"><input id="storybookFiles" type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple><span class="file-drop-hint">Drop story pages here or choose files.</span></div><small>Select page images in reading order; files are sorted by filename.</small></div><div class="field" id="storybookCoverField" hidden><label for="storybookCoverSelect">Cover photo</label><select id="storybookCoverSelect"><option value="0">First page</option></select><small>This image appears on the project card.</small></div><button type="button" class="submit" id="publishStorybook">Publish storybook ↗</button><p id="storybookStatus" class="storybook-status" aria-live="polite"></p></section></form><section class="studio-settings"><h3>Site images</h3><p>Change the portrait on About and the cover image behind the Home hero.</p><div class="site-image-setting"><label class="mono" for="portraitFile">About profile photo</label><img class="site-image-preview portrait-preview" id="portraitPreview" data-default-src="assets/subrata-portrait.svg" src="assets/subrata-portrait.svg" alt="Current About portrait"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" id="portraitFile"><button type="button" class="submit" id="savePortrait">Save About photo</button></div><div class="site-image-setting"><label class="mono" for="heroFile">Home page cover photo</label><div class="site-image-preview hero-preview" id="heroPreview"><span>No custom cover selected</span></div><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" id="heroFile"><button type="button" class="submit" id="saveHero">Save home cover</button></div></section><section class="discipline-manager"><h3>Disciplines</h3><p>Control the public filters. Hide or show All work and individual disciplines without deleting them.</p><div class="discipline-add"><input type="text" id="newDiscipline" maxlength="40" placeholder="e.g. Branding"><button type="button" class="submit" id="addDiscipline">Add discipline</button></div><div id="disciplineList" class="discipline-list"></div></section><section class="studio-account"><h3>Account settings</h3><p>Change your Studio login details. Email updates remain pending until the required confirmation is complete.</p><div class="account-current-email">Current email: <strong id="currentAccountEmail"></strong></div><form id="emailChange"><div class="field"><label for="accountEmail">New email address</label><input type="email" id="accountEmail" required autocomplete="email" placeholder="name@example.com"></div><div class="field"><label for="emailCurrentPassword">Current password</label><input type="password" id="emailCurrentPassword" required autocomplete="current-password"></div><button class="submit" id="changeEmailButton">Change email</button></form><p id="emailChangeStatus" class="email-change-status" aria-live="polite"></p><form id="passwordChange"><div class="field"><label for="passwordCurrentPassword">Current password</label><input type="password" id="passwordCurrentPassword" required autocomplete="current-password"></div><div class="field"><label for="newPassword">New password</label><input type="password" id="newPassword" required minlength="8" autocomplete="new-password"></div><div class="field"><label for="confirmPassword">Confirm new password</label><input type="password" id="confirmPassword" required minlength="8" autocomplete="new-password"></div><button class="submit" id="changePasswordButton">Change password</button></form></section><div id="existing"></div><button type="button" class="submit" id="logout" style="background:transparent;color:var(--ink);border:1px solid var(--line);margin-top:14px">Sign out</button></div>';document.getElementById('upload').onsubmit=publishPendingProjects;document.getElementById('projectSubmit').onclick=publishPendingProjects;const updatePublishReadiness=()=>{const count=document.getElementById('batchProjectFiles').files.length+(document.getElementById('pfile').files.length?1:0),button=document.getElementById('projectSubmit'),status=document.getElementById('batchUploadStatus');button.classList.toggle('has-upload',count>0);if(count)status.textContent=count+' project'+(count===1?'':'s')+' ready to publish.';else if(/ready to publish/.test(status.textContent))status.textContent=''};document.getElementById('batchProjectFiles').onchange=updatePublishReadiness;document.getElementById('publishStorybook').onclick=uploadStorybookProject;document.getElementById('storybookFiles').onchange=e=>{const files=Array.from(e.target.files||[]).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'})),status=document.getElementById('storybookStatus'),coverField=document.getElementById('storybookCoverField'),coverSelect=document.getElementById('storybookCoverSelect');coverSelect.innerHTML=files.map((file,index)=>'<option value="'+index+'">'+esc(file.name)+'</option>').join('');coverField.hidden=!files.length;status.textContent=files.length?files.length+' page'+(files.length===1?'':'s')+' selected.':''};bindFileDropZone('projectFileDrop','pfile',false);bindFileDropZone('batchProjectDrop','batchProjectFiles',true);bindFileDropZone('storybookDrop','storybookFiles',true);document.getElementById('pfile').onchange=e=>{const file=e.target.files[0],title=document.getElementById('ptitle');if(file&&!title.value.trim())title.value=projectTitleFromFilename(file.name);updatePublishReadiness()};const visualText=document.getElementById('visualText'),visualFrame=document.getElementById('visualFrame');visualText.oninput=()=>visualFrame.contentWindow.postMessage({type:'visual-update-text',key:selectedVisualKey,value:visualText.value},location.origin);document.getElementById('saveVisualText').onclick=()=>selectedVisualKey&&saveVisualContent(selectedVisualKey,visualText.value.trim());document.getElementById('cancelEdit').onclick=cancelProjectEdit;document.getElementById('savePortrait').onclick=()=>saveSiteImage('portraitFile','portrait_path','savePortrait','About photo');document.getElementById('saveHero').onclick=()=>saveSiteImage('heroFile','hero_cover_path','saveHero','Home cover');document.getElementById('addDiscipline').onclick=addDiscipline;document.getElementById('currentAccountEmail').textContent=currentUser.email||'';document.getElementById('emailChange').onsubmit=changeStudioEmail;document.getElementById('passwordChange').onsubmit=changeStudioPassword;document.getElementById('portraitFile').onchange=e=>{const file=e.target.files[0];if(file)document.getElementById('portraitPreview').src=URL.createObjectURL(file)};document.getElementById('heroFile').onchange=e=>{const file=e.target.files[0],preview=document.getElementById('heroPreview');if(file){preview.style.backgroundImage='url("'+URL.createObjectURL(file)+'")';preview.classList.add('has-image')}};document.getElementById('logout').onclick=async()=>{await portfolioClient.auth.signOut();close()};applyPortfolioSettings();populateDisciplineSelect();renderStudioDisciplines();studioList()}
function projectTitleFromFilename(name){return String(name||'').replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').trim().slice(0,120)}function bindFileDropZone(zoneId,inputId,multiple){const zone=document.getElementById(zoneId),input=document.getElementById(inputId);if(!zone||!input)return;['dragenter','dragover'].forEach(type=>zone.addEventListener(type,event=>{event.preventDefault();event.stopPropagation();zone.classList.add('is-dragover')}));['dragleave','dragend'].forEach(type=>zone.addEventListener(type,event=>{event.preventDefault();if(!zone.contains(event.relatedTarget))zone.classList.remove('is-dragover')}));zone.addEventListener('drop',event=>{event.preventDefault();event.stopPropagation();zone.classList.remove('is-dragover');const files=Array.from(event.dataTransfer?.files||[]).filter(file=>['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)).slice(0,multiple?files.length:1);if(!files.length)return;const transfer=new DataTransfer();files.forEach(file=>transfer.items.add(file));input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))})}
async function uploadCover(file){if(!file)return null;if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type))throw new Error('Choose a JPEG, PNG, WebP, or GIF image.');if(file.size>8*1024*1024)throw new Error('Cover images must be 8 MB or smaller.');const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'})[file.type],path=crypto.randomUUID()+'.'+ext;const{data,error}=await portfolioClient.storage.from(STORAGE_BUCKET).upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;if(!data?.path)throw new Error('The image upload did not return a public URL.');return data.path}
async function imageAsWebp(file){let bitmap;try{bitmap=await createImageBitmap(file);const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const context=canvas.getContext('2d');if(!context)throw new Error('Could not prepare the WebP preview.');context.drawImage(bitmap,0,0);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',0.86));if(!blob||blob.type!=='image/webp')throw new Error('This browser could not convert the image to WebP.');return blob}finally{bitmap?.close?.()}}
async function uploadProjectCover(file){if(!file)return null;if(!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type))throw new Error('Choose a JPEG, PNG, WebP, or GIF image.');if(file.size>8*1024*1024)throw new Error('Cover images must be 8 MB or smaller.');const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'})[file.type],id=crypto.randomUUID(),originalPath=id+'-original.'+ext,previewPath=id+'-preview.webp',previewBlob=await imageAsWebp(file),storage=portfolioClient.storage.from(STORAGE_BUCKET);let uploaded=[];try{const originalResult=await storage.upload(originalPath,file,{contentType:file.type,upsert:false});if(originalResult.error)throw originalResult.error;uploaded.push(originalResult.data.path);const previewResult=await storage.upload(previewPath,previewBlob,{contentType:'image/webp',upsert:false});if(previewResult.error)throw previewResult.error;uploaded.push(previewResult.data.path);return{originalPath:originalResult.data.path,previewPath:previewResult.data.path}}catch(error){if(uploaded.length){const cleanup=await storage.remove(uploaded);if(cleanup.error)throw new Error((error.message||'Image upload failed.')+' Media cleanup also failed: '+cleanup.error.message)}throw error}}
function getProjectPreviewPath(originalPath){return originalPath&&/-original\.[^.]+$/i.test(originalPath)?originalPath.replace(/-original\.[^.]+$/i,'-preview.webp'):originalPath}

async function uploadStorybookProject(){if(!currentUser||!portfolioClient)return;const titleInput=document.getElementById('storybookTitle'),input=document.getElementById('storybookFiles'),button=document.getElementById('publishStorybook'),status=document.getElementById('storybookStatus'),title=titleInput.value.trim(),files=Array.from(input.files||[]).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'}));if(!title){status.textContent='Enter a story title first.';titleInput.focus();return}if(!files.length){status.textContent='Choose the story page images first.';return}button.disabled=true;let uploaded=[];try{if(!disciplines.some(d=>d.name.toLowerCase()==='story book')){const sortOrder=Math.max(0,...disciplines.map(d=>Number(d.sort_order)||0))+10;const{error}=await portfolioClient.from('portfolio_disciplines').insert({name:'Story book',sort_order:sortOrder});if(error){await loadDisciplines();if(!disciplines.some(d=>d.name.toLowerCase()==='story book'))throw error}else await loadDisciplines()}for(let i=0;i<files.length;i++){status.textContent='Saving page '+(i+1)+' of '+files.length+': '+files[i].name;uploaded.push(await uploadProjectCover(files[i]))}const paths=uploaded.map(item=>item.originalPath),coverIndex=Math.max(0,Math.min(paths.length-1,Number(document.getElementById('storybookCoverSelect').value)||0)),coverPath=paths[coverIndex],slug=title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)+'-'+crypto.randomUUID().slice(0,8),sortOrder=Math.max(0,...getAllProjects().map(project=>Number(project.sort_order)||0))+10,{error}=await portfolioClient.from('projects').insert({slug,title,category:'Story book',year:new Date().getFullYear(),description:encodeStorybookDescription(document.getElementById('pdescription').value.trim(),paths),cover_path:coverPath,art_key:'custom',is_published:true,sort_order:sortOrder});if(error)throw error;uploaded=[];input.value='';titleInput.value='';status.textContent='Story published as one card with '+paths.length+' page'+(paths.length===1?'':'s')+'.';await loadProjects();studioList();toast('Storybook published as one project card.')}catch(error){if(uploaded.length){const paths=uploaded.flatMap(item=>[item.originalPath,item.previewPath]).filter(Boolean);await portfolioClient.storage.from(STORAGE_BUCKET).remove(paths)}status.textContent=error.message||'Could not publish the storybook.';toast(error.message||'Could not publish the storybook.')}finally{button.disabled=false}}
async function uploadMultipleProjects(){if(!currentUser||!portfolioClient)return;const input=document.getElementById('batchProjectFiles'),button=document.getElementById('projectSubmit'),status=document.getElementById('batchUploadStatus'),files=Array.from(input.files||[]),category=document.getElementById('pkind').value;if(!files.length){status.textContent='Choose one or more images first.';return}if(!category){status.textContent='Choose a discipline first.';return}button.disabled=true;let nextOrder=Math.max(0,...getAllProjects().map(project=>Number(project.sort_order)||0))+10,successes=0,failures=[];for(let index=0;index<files.length;index++){const file=files[index];status.textContent='Uploading '+(index+1)+' of '+files.length+': '+file.name;let cover=null;try{cover=await uploadProjectCover(file);const title=file.name.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').trim().slice(0,120)||'Untitled illustration',slug=title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)+'-'+crypto.randomUUID().slice(0,8),{error}=await portfolioClient.from('projects').insert({slug,title,category,year:new Date().getFullYear(),description:'',cover_path:cover.originalPath,art_key:'custom',is_published:true,sort_order:nextOrder});if(error)throw error;nextOrder+=10;successes++;cover=null}catch(error){if(cover)await portfolioClient.storage.from(STORAGE_BUCKET).remove([cover.originalPath,cover.previewPath].filter(Boolean));failures.push(file.name+': '+(error.message||'upload failed'))}}input.value='';button.classList.toggle('has-upload',Boolean(document.getElementById('pfile').files.length||editingProjectId));await loadProjects();studioList();button.disabled=false;button.textContent=editingProjectId?'Save changes ↗':'Publish selected projects ↗';if(failures.length){status.textContent=successes+' uploaded; '+failures.length+' failed. '+failures.slice(0,3).join(' · ');toast(successes+' uploaded; '+failures.length+' failed.')}else{status.textContent=successes+' project'+(successes===1?'':'s')+' published under '+category+'.';toast(successes+' projects published.')}}
async function publishPendingProjects(e){e.preventDefault();const form=document.getElementById('upload'),singleFile=document.getElementById('pfile').files[0],batchFiles=document.getElementById('batchProjectFiles').files,status=document.getElementById('batchUploadStatus');if(!singleFile&&!batchFiles.length&&!editingProjectId){status.textContent='Choose a cover image or select images to publish.';return}if((singleFile||editingProjectId)&&!form.reportValidity())return;if(batchFiles.length)await uploadMultipleProjects();if(singleFile||editingProjectId)await saveProject(e)}
async function saveProject(e){e.preventDefault();if(!currentUser||!portfolioClient)return;const button=document.getElementById('projectSubmit'),file=document.getElementById('pfile').files[0],existing=editingProjectId?getAllProjects().find(x=>x.id===editingProjectId):null;if(editingProjectId&&!existing){toast('Project not found. Refresh and try again.');return}if(!editingProjectId&&!file){toast('Choose a cover image for the new project.');return}button.disabled=true;button.textContent='Saving…';let uploadedCover=null;try{if(file)uploadedCover=await uploadProjectCover(file);const titleInput=document.getElementById('ptitle'),title=titleInput.value.trim()||(file?projectTitleFromFilename(file.name):existing&&existing.title||'');titleInput.value=title;const kind=document.getElementById('pkind').value,year=existing?Number(existing.year):new Date().getFullYear(),description=document.getElementById('pdescription').value.trim(),newPath=uploadedCover&&uploadedCover.originalPath,galleryPaths=existing&&existing.galleryPaths?[...existing.galleryPaths]:[];const storedDescription=existing&&existing.hasStorybookGallery?encodeStorybookDescription(description,galleryPaths):description,patch={title,category:kind,year,description:storedDescription,cover_path:newPath||(existing&&existing.cover_path)||null,art_key:newPath?'custom':(existing&&existing.art!=='custom'?existing.art:null),is_published:true};let result;if(existing){result=await portfolioClient.from('projects').update(patch).eq('id',existing.id);if(result.error)throw result.error;if(newPath&&existing.cover_path){const oldPaths=[existing.cover_path,...(existing.galleryPaths||[])].flatMap(path=>[path,getProjectPreviewPath(path)]).filter((path,index,all)=>path&&all.indexOf(path)===index&&![newPath,...galleryPaths].flatMap(item=>[item,getProjectPreviewPath(item)]).includes(path));if(oldPaths.length){const{error}=await portfolioClient.storage.from(STORAGE_BUCKET).remove(oldPaths);if(error)toast('Project saved; old image cleanup failed: '+error.message)}}}else{const slug=title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)+'-'+crypto.randomUUID().slice(0,8);const nextOrder=Math.max(0,...getAllProjects().map(project=>Number(project.sort_order)||0))+10;result=await portfolioClient.from('projects').insert({...patch,slug,sort_order:nextOrder});if(result.error)throw result.error}cancelProjectEdit();await loadProjects();studioList();toast(existing?'Project updated.':'Project published.')}catch(error){if(uploadedCover){const paths=[uploadedCover.originalPath,uploadedCover.previewPath].filter(Boolean);await portfolioClient.storage.from(STORAGE_BUCKET).remove(paths)}toast(error.message||'Could not save the project.')}finally{if(document.getElementById('projectSubmit')){button.disabled=false;button.textContent=editingProjectId?'Save changes ↗':'Publish selected projects ↗'}}}
async function verifyStudioPassword(password){if(!currentUser||!currentUser.email)throw new Error('Could not read the signed-in email. Sign out and sign in again.');const{error}=await portfolioClient.auth.signInWithPassword({email:currentUser.email,password});if(error)throw new Error('Current password was not accepted. '+error.message)}
async function changeStudioEmail(e){e.preventDefault();const form=e.currentTarget,button=document.getElementById('changeEmailButton'),status=document.getElementById('emailChangeStatus'),newEmail=document.getElementById('accountEmail').value.trim(),password=document.getElementById('emailCurrentPassword').value;if(newEmail.toLowerCase()===String(currentUser.email||'').toLowerCase()){toast('Enter a different email address.');return}button.disabled=true;button.textContent='Updating…';status.textContent='';status.classList.remove('is-error');try{await verifyStudioPassword(password);const{data,error}=await portfolioClient.auth.updateUser({email:newEmail});if(error)throw error;document.getElementById('emailCurrentPassword').value='';const pendingEmail=data&&data.user&&data.user.new_email?data.user.new_email:newEmail;status.textContent='Confirmation pending for '+pendingEmail+'. Check the current and new email inboxes (including spam) and complete the confirmation links before signing in with the new address.';toast('Email change requested. Confirm the email link(s) to finish.')}catch(error){status.textContent=error.message||'Could not change the email.';status.classList.add('is-error');toast(error.message||'Could not change the email.')}finally{button.disabled=false;button.textContent='Change email'}}
async function changeStudioPassword(e){e.preventDefault();const form=e.currentTarget,button=document.getElementById('changePasswordButton'),currentPassword=document.getElementById('passwordCurrentPassword').value,newPassword=document.getElementById('newPassword').value,confirmPassword=document.getElementById('confirmPassword').value;if(newPassword!==confirmPassword){toast('The new passwords do not match.');return}if(newPassword===currentPassword){toast('Choose a password different from your current one.');return}button.disabled=true;button.textContent='Updating…';try{await verifyStudioPassword(currentPassword);const{error}=await portfolioClient.auth.updateUser({password:newPassword});if(error)throw error;form.reset();toast('Studio password updated.')}catch(error){toast(error.message||'Could not change the password.')}finally{button.disabled=false;button.textContent='Change password'}}
const selectedStudioProjectIds=new Set();
function updateBulkProjectToolbar(box,projects){
  const selectedCount=projects.filter(project=>selectedStudioProjectIds.has(String(project.id))).length;
  const count=box.querySelector('[data-bulk-count]');if(count)count.textContent=selectedCount+' selected';
  box.querySelectorAll('[data-bulk-action]').forEach(button=>button.disabled=selectedCount===0);
  const selectAll=box.querySelector('[data-select-all-projects]');if(selectAll){selectAll.checked=projects.length>0&&selectedCount===projects.length;selectAll.indeterminate=selectedCount>0&&selectedCount<projects.length}
}
async function runBulkProjectAction(action){
  const projects=getAllProjects().filter(project=>selectedStudioProjectIds.has(String(project.id)));
  if(!projects.length){toast('Select one or more projects first.');return}
  const category=document.querySelector('[data-bulk-category]')?.value||'';
  if(action==='move'&&!category){toast('Choose a discipline to move the selected projects to.');return}
  if(action==='delete'&&!confirm('Permanently delete '+projects.length+' selected project'+(projects.length===1?'':'s')+'? This cannot be undone.'))return;
  const box=document.getElementById('existing');box?.querySelectorAll('[data-bulk-action]').forEach(button=>button.disabled=true);
  const failures=[];let completed=0;
  for(const project of projects){
    try{
      let result;
      if(action==='delete')result=await portfolioClient.from('projects').delete().eq('id',project.id);
      else if(action==='move')result=await portfolioClient.from('projects').update({category}).eq('id',project.id);
      else result=await portfolioClient.from('projects').update({is_published:action==='publish'}).eq('id',project.id);
      if(result.error)throw result.error;
      completed++;selectedStudioProjectIds.delete(String(project.id));if(action==='delete'&&editingProjectId===project.id)cancelProjectEdit()
    }catch(error){failures.push(project.title+': '+(error.message||'request failed'))}
  }
  try{await loadProjects();studioList()}catch(error){failures.push('List refresh: '+(error.message||'request failed'));box?.querySelectorAll('[data-bulk-action]').forEach(button=>button.disabled=selectedStudioProjectIds.size===0)}
  const label=action==='move'?'moved to '+category:action==='hide'?'hidden':action==='publish'?'published':'deleted';
  if(failures.length)toast(completed+' project'+(completed===1?'':'s')+' '+label+'; '+failures.length+' failed. '+failures.slice(0,2).join(' · '));
  else toast(completed+' project'+(completed===1?'':'s')+' '+label+'.')
}
function studioList(){
  const box=document.getElementById('existing');if(!box)return;
  const projects=getAllProjects(),categories=[...new Set([...disciplines.map(d=>d.name),...projects.map(p=>p.kind||'Uncategorized')])];
  for(const id of [...selectedStudioProjectIds])if(!projects.some(project=>String(project.id)===id))selectedStudioProjectIds.delete(id);
  const moveOptions=[...new Set([...disciplines.map(d=>d.name),...projects.map(p=>p.kind).filter(Boolean)])];
  const toolbar='<div class="bulk-project-toolbar"><label class="bulk-select-all"><input type="checkbox" data-select-all-projects> Select all</label><span data-bulk-count>0 selected</span><select data-bulk-category aria-label="Move selected projects to"><option value="">Move to discipline…</option>'+moveOptions.map(name=>'<option value="'+esc(name)+'">'+esc(disciplineDisplayName(name))+'</option>').join('')+'</select><button type="button" data-bulk-action="move" disabled>Move</button><button type="button" data-bulk-action="hide" disabled>Hide</button><button type="button" data-bulk-action="publish" disabled>Publish</button><button type="button" class="bulk-delete" data-bulk-action="delete" disabled>Delete</button></div>';
  box.innerHTML='<div class="mono studio-list-heading">Manage projects ('+String(projects.length).padStart(2,'0')+')</div>'+toolbar+categories.map(kind=>{const items=projects.filter(p=>(p.kind||'Uncategorized')===kind);return'<details class="manage-discipline"><summary><span>'+esc(kind)+'</span><span class="manage-discipline-count mono">'+String(items.length).padStart(2,'0')+'</span></summary><div class="manage-discipline-projects">'+(items.length?items.map(p=>'<div class="dash-project"><label class="bulk-project-check" aria-label="Select '+esc(p.title)+'"><input type="checkbox" data-select-project="'+esc(p.id)+'" '+(selectedStudioProjectIds.has(String(p.id))?'checked':'')+'></label><span class="thumb">'+(p.image?'<img src="'+esc(p.image)+'" alt="" style="width:100%;height:100%;object-fit:cover">':esc(p.icon||'✳'))+'</span><div class="dash-project-info"><strong>'+esc(p.title)+'</strong><small>'+esc(disciplineDisplayName(p.kind||'Uncategorized'))+'</small><small class="project-publish-status '+(p.is_published===false?'is-hidden':'')+'">'+(p.is_published===false?'Hidden':'Published')+'</small></div><div class="dash-actions"><button type="button" data-edit-id="'+esc(p.id)+'">Edit</button><button type="button" class="remove-project" data-remove-id="'+esc(p.id)+'">Remove</button></div></div>').join(''):'<div class="empty">No projects in this discipline yet.</div>')+'</div></details>'}).join('');
  updateBulkProjectToolbar(box,projects);
  box.onchange=event=>{const checkbox=event.target.closest('[data-select-project]');if(checkbox){const id=checkbox.dataset.selectProject;if(checkbox.checked)selectedStudioProjectIds.add(id);else selectedStudioProjectIds.delete(id)}const selectAll=event.target.closest('[data-select-all-projects]');if(selectAll){for(const project of projects){const id=String(project.id);if(selectAll.checked)selectedStudioProjectIds.add(id);else selectedStudioProjectIds.delete(id)}box.querySelectorAll('[data-select-project]').forEach(input=>input.checked=selectAll.checked)}updateBulkProjectToolbar(box,projects)};
  box.onclick=event=>{const action=event.target.closest('[data-bulk-action]'),edit=event.target.closest('[data-edit-id]'),remove=event.target.closest('[data-remove-id]');if(action){runBulkProjectAction(action.dataset.bulkAction);return}if(edit)beginProjectEdit(edit.dataset.editId);if(remove)removeProject(remove.dataset.removeId)}
}
function beginProjectEdit(id){const p=getAllProjects().find(x=>x.id===id);if(!p)return;editingProjectId=id;document.getElementById('ptitle').value=p.title;document.getElementById('pkind').value=p.kind;document.getElementById('pdescription').value=p.description||'';document.getElementById('pfile').value='';document.getElementById('studioHeading').textContent='Edit project.';document.getElementById('studioHelp').textContent='Update project details or replace its cover image.';document.getElementById('projectSubmit').textContent='Save changes ↗';document.getElementById('cancelEdit').hidden=false;document.getElementById('ptitle').focus()}
function cancelProjectEdit(){editingProjectId=null;const form=document.getElementById('upload');if(form)form.reset();const heading=document.getElementById('studioHeading'),help=document.getElementById('studioHelp'),submit=document.getElementById('projectSubmit'),cancel=document.getElementById('cancelEdit');if(heading)heading.textContent='Your studio.';if(help)help.textContent='Add a project and publish it to the live portfolio.';if(submit){submit.textContent='Publish selected projects ↗';submit.disabled=false;submit.classList.remove('has-upload')}if(cancel)cancel.hidden=true}
async function removeProject(id){const p=getAllProjects().find(x=>x.id===id);if(!p||!confirm('Remove “'+p.title+'” from the live portfolio?'))return;const{error}=await portfolioClient.from('projects').delete().eq('id',id);if(error){toast(error.message);return}if(editingProjectId===id)cancelProjectEdit();await loadProjects();studioList();toast('Project removed.')}
function toast(t){let el=document.getElementById('toast');el.textContent=t;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2600)}


// Keep the illustrated scene fixed while the white portfolio sheet moves over it.
const heroCopy=document.querySelector('.hero-copy'),heroTitle=document.querySelector('.hero-title'),heroAvatar=document.querySelector('.hero-title-avatar');const menuToggle=document.querySelector('.menu-toggle'),primaryNav=document.querySelector('#primaryNav');if(menuToggle&&primaryNav){menuToggle.addEventListener('click',()=>{const isOpen=menuToggle.getAttribute('aria-expanded')==='true';menuToggle.setAttribute('aria-expanded',String(!isOpen));menuToggle.setAttribute('aria-label',isOpen?'Open navigation':'Close navigation');primaryNav.classList.toggle('is-open',!isOpen)});primaryNav.addEventListener('click',event=>{if(event.target.closest('a')){primaryNav.classList.remove('is-open');menuToggle.setAttribute('aria-expanded','false');menuToggle.setAttribute('aria-label','Open navigation')}})}let heroShift=0,heroIsPinned=false,headerClickTimer=0;function measureHeroLayout(){if(!heroTitle)return;const titleTop=parseFloat(getComputedStyle(heroTitle).top)||0;const targetTop=Math.min(26,Math.max(14,window.innerHeight*.025));heroShift=targetTop-titleTop;document.documentElement.style.setProperty('--hero-shift',heroShift+'px')}function updateHeroScroll(){const scrollY=window.scrollY;if(scrollY<=1)heroIsPinned=false;else heroIsPinned=true;const progress=heroIsPinned?1:0;document.documentElement.style.setProperty('--hero-progress',String(progress));document.documentElement.classList.toggle('hero-pinned',heroIsPinned);if(heroAvatar&&heroAvatar.tabIndex!==(heroIsPinned?0:-1)){heroAvatar.tabIndex=heroIsPinned?0:-1;heroAvatar.setAttribute('aria-hidden',String(!heroIsPinned))}document.documentElement.classList.toggle('scrolled',scrollY>1||headerClickTimer!==0)}
const visualPreviewMode=new URLSearchParams(location.search).has('visual-preview');if(visualPreviewMode){document.documentElement.classList.add('visual-preview');document.addEventListener('click',event=>{const image=event.target.closest('.hero-art,.about-portrait');if(image){event.preventDefault();event.stopImmediatePropagation();parent.postMessage({type:'visual-select-image',key:image.classList.contains('hero-art')?'hero_cover_path':'portrait_path'},location.origin);return}const card=event.target.closest('.card');if(card){event.preventDefault();event.stopImmediatePropagation();const project=visibleProjects[Number(card.dataset.index)];if(project)parent.postMessage({type:'visual-select-project',id:project.id},location.origin);return}const node=event.target.closest('[data-visual-key]');if(node){event.preventDefault();event.stopImmediatePropagation();parent.postMessage({type:'visual-select-text',key:node.dataset.visualKey,value:node.textContent.trim()},location.origin)}},true);window.addEventListener('message',event=>{if(event.origin!==location.origin||event.data?.type!=='visual-update-text')return;setVisualText(event.data.key,event.data.value)})}
let scrollFrame=false;window.addEventListener('scroll',()=>{if(!scrollFrame){scrollFrame=true;requestAnimationFrame(()=>{updateHeroScroll();scrollFrame=false})}},{passive:true});window.addEventListener('resize',()=>{measureHeroLayout();updateHeroScroll()},{passive:true});if(heroCopy&&'ResizeObserver'in window)new ResizeObserver(measureHeroLayout).observe(heroCopy);if(document.fonts?.ready)document.fonts.ready.then(measureHeroLayout);document.querySelector('.top .nav').addEventListener('click',event=>{if(!event.target.closest('a'))return;document.documentElement.classList.add('scrolled');window.clearTimeout(headerClickTimer);headerClickTimer=window.setTimeout(()=>{headerClickTimer=0;updateHeroScroll()},1200)});measureHeroLayout();updateHeroScroll();initializeBackend();


const profilePictureDialog=document.getElementById('profilePictureDialog'),profilePictureLarge=document.getElementById('profilePictureLarge');if(heroAvatar&&profilePictureDialog&&profilePictureLarge){const openProfilePicture=()=>{profilePictureLarge.src=heroAvatar.currentSrc||heroAvatar.src;profilePictureDialog.showModal()};heroAvatar.addEventListener('click',openProfilePicture);heroAvatar.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openProfilePicture()}});profilePictureDialog.addEventListener('click',event=>{if(event.target===profilePictureDialog)profilePictureDialog.close()})}

function getDiscipline(name){return disciplines.find(discipline=>discipline.name===name)}
function getParentDiscipline(discipline){return discipline&&discipline.parent_id?disciplines.find(parent=>parent.id===discipline.parent_id):null}
function disciplineDisplayName(name){const discipline=getDiscipline(name),parent=getParentDiscipline(discipline);return parent?parent.name+' / '+name:name}
function projectMatchesDiscipline(project,name){return project.kind===name}
function getVisibleDisciplines(){const roots=disciplines.filter(discipline=>!discipline.parent_id&&discipline.is_visible!==false);return roots.flatMap(parent=>[parent,...disciplines.filter(child=>child.parent_id===parent.id&&child.is_visible!==false)])}
let expandedDisciplineId=null,projectOrderKey='',projectSourceOrder=[],projectRenderOrder=[];
let revealAnimationRange=null;
function projectAspectRatio(project){
  if(Number.isFinite(project.aspectRatio))return Promise.resolve(project.aspectRatio);
  if(!project.image)return Promise.resolve(1);
  return new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(image.naturalWidth&&image.naturalHeight?image.naturalWidth/image.naturalHeight:Number.POSITIVE_INFINITY);image.onerror=()=>resolve(Number.POSITIVE_INFINITY);image.src=project.image;if(image.complete)resolve(image.naturalWidth&&image.naturalHeight?image.naturalWidth/image.naturalHeight:Number.POSITIVE_INFINITY)})
}
async function sortProjectBatch(batch){
  const ratios=await Promise.all(batch.map(projectAspectRatio));
  return batch.map((project,index)=>({project,index,ratio:ratios[index]})).sort((left,right)=>left.ratio-right.ratio||left.index-right.index).map(item=>item.project)
}
async function sortInitialProjectBatch(orderKey){
  const button=document.getElementById('showMoreProjects');if(button)button.disabled=true;
  const batch=projectSourceOrder.slice(0,PROJECTS_PER_PAGE),sorted=await sortProjectBatch(batch);
  if(orderKey!==projectOrderKey)return;
  projectRenderOrder.splice(0,sorted.length,...sorted);if(button)button.disabled=false;render()
}
async function revealMoreProjects(){
  const button=document.getElementById('showMoreProjects');if(button)button.disabled=true;
  const orderKey=projectOrderKey;
  try{
    const start=visibleProjectLimit,end=Math.min(start+PROJECTS_PER_PAGE,projectSourceOrder.length),batch=projectSourceOrder.slice(start,end);
    if(!batch.length||orderKey!==projectOrderKey)return;
    const sorted=await sortProjectBatch(batch);
    if(orderKey!==projectOrderKey||start!==visibleProjectLimit)return;
    projectRenderOrder.splice(start,sorted.length,...sorted);visibleProjectLimit=end;revealAnimationRange={start,end};render()
  }finally{if(button)button.disabled=false}
}
function getVisibleParentDisciplines(){return disciplines.filter(discipline=>!discipline.parent_id&&discipline.is_visible!==false)}
function renderWorkImageRibbon(projects){
  const ribbon=document.getElementById('workImageRibbon');if(!ribbon)return;
  const images=projects.slice(visibleProjectLimit,visibleProjectLimit+8).filter(project=>project.image);
  ribbon.innerHTML=images.map(project=>'<div class="work-image-ribbon-item"><img src="'+esc(project.image)+'" alt="" loading="lazy" decoding="async"></div>').join('');
  ribbon.hidden=images.length===0||document.getElementById('showMoreProjects')?.hidden
}

render=function(direction=0){
  const all=getAllProjects(),sourceShown=all.filter(project=>active==='All'||projectMatchesDiscipline(project,active));
  const orderKey=active+'\u0000'+sourceShown.map(project=>project.id).join('\u0000');
  if(orderKey!==projectOrderKey){projectOrderKey=orderKey;projectSourceOrder=sourceShown;projectRenderOrder=sourceShown.slice();void sortInitialProjectBatch(orderKey)}
  const shown=projectRenderOrder;
  visibleProjects=shown;
  const projectsToRender=shown.slice(0,visibleProjectLimit);
  grid.innerHTML=projectsToRender.map((project,index)=>{
    const discipline=getDiscipline(project.kind),isSubdiscipline=Boolean(getParentDiscipline(discipline));
    const subdisciplineLabel=isSubdiscipline?'<div class="card-discipline-label">'+esc(project.kind)+'</div>':'';
    const imageStyle=isSubdiscipline?'display:block;width:100%;height:auto;object-fit:contain':'display:block;width:100%;height:auto;object-fit:unset';
    const storybook=isStoryBookProject(project);
    return '<article class="card'+(String(project.kind||'').trim().toLowerCase()==='icon design'?' card-icon-design':'')+(isSubdiscipline?' card-subdiscipline':'')+(revealAnimationRange&&index>=revealAnimationRange.start&&index<revealAnimationRange.end?' card-reveal-down':'')+'"'+(revealAnimationRange&&index>=revealAnimationRange.start&&index<revealAnimationRange.end?' style="--reveal-index:'+String(index-revealAnimationRange.start)+'"':'')+' role="button" tabindex="0" aria-label="Open project: '+esc(project.title)+'" data-index="'+index+'"><div class="art art-'+(project.art||'custom')+'">'+(project.image?'<img loading="lazy" decoding="async" src="'+esc(project.image)+'" data-original="'+esc(project.originalImage||project.image)+'" onerror="this.onerror=null;this.src=this.dataset.original" alt="" style="'+imageStyle+'">':(project.art&&project.art!=='custom'?art(project):'<div class="art-inner" style="font-size:76px">'+esc(project.icon||'✳')+'</div>'))+'</div>'+(storybook?'<div class="storybook-card-title">'+esc(project.title)+'</div>'+(project.hasStorybookGallery?'<div class="storybook-page-count">'+String(project.galleryImages.length)+' pages</div>':''):subdisciplineLabel)+'</article>'
  }).join('');
  grid.querySelectorAll('.card-reveal-down').forEach(card=>card.addEventListener('animationend',()=>card.classList.remove('card-reveal-down'),{once:true}));
  revealAnimationRange=null;
  document.getElementById('projectCount').textContent='('+String(all.length).padStart(2,'0')+')';
  const moreButton=document.getElementById('showMoreProjects'),remaining=shown.length-projectsToRender.length;
  if(moreButton){moreButton.hidden=remaining<=0;moreButton.textContent='Show More'}
  if(direction){grid.classList.remove('slide-next','slide-previous','slide-out-left','slide-out-right');void grid.offsetWidth;grid.classList.add(direction>0?'slide-next':'slide-previous')}
};

renderFilters=function(){
  const container=document.querySelector('.filters');
  if(!container)return;
  const parents=getVisibleParentDisciplines(),allWorkVisible=portfolioSettings.show_all_work!==false;
  if(active!=='All'&&!getVisibleDisciplines().some(discipline=>discipline.name===active))active=allWorkVisible?'All':(parents[0]?.name||'All');
  const activeParent=parents.find(discipline=>discipline.name===active);
  if(activeParent){
    const firstChild=disciplines.find(discipline=>discipline.parent_id===activeParent.id&&discipline.is_visible!==false);
    if(firstChild){active=firstChild.name;expandedDisciplineId=activeParent.id}
  }
  if(active==='All'&&!allWorkVisible&&parents.length){
    const firstParent=parents[0],firstChild=disciplines.find(discipline=>discipline.parent_id===firstParent.id&&discipline.is_visible!==false);
    if(firstChild){active=firstChild.name;expandedDisciplineId=firstParent.id}else active=firstParent.name
  }
  if(expandedDisciplineId&&!parents.some(discipline=>discipline.id===expandedDisciplineId))expandedDisciplineId=null;
  if(!parents.some(discipline=>discipline.id===expandedDisciplineId))expandedDisciplineId=null;
  const expandedParent=parents.find(discipline=>discipline.id===expandedDisciplineId);
  const children=expandedParent?disciplines.filter(discipline=>discipline.parent_id===expandedParent.id&&discipline.is_visible!==false):[];
  if(!children.length)expandedDisciplineId=null;
  const rootChoices=[...(allWorkVisible?[{name:'All',label:'All work',hasChildren:false}]:[]),...parents.map(discipline=>({name:discipline.name,label:discipline.name,hasChildren:disciplines.some(child=>child.parent_id===discipline.id&&child.is_visible!==false),parentId:discipline.id}))];
  if(!rootChoices.some(choice=>choice.name===active)&&!children.some(discipline=>discipline.name===active))active=rootChoices[0]?.name||'All';
  const buttonMarkup=(choice,child)=>'<button type="button" class="filter'+(child?' filter-subdiscipline':'')+(active===choice.name?' active':'')+'" data-kind="'+esc(choice.name)+'"'+(choice.parentId?' data-parent-id="'+esc(choice.parentId)+'"':'')+(choice.hasChildren?' data-has-children="true" aria-expanded="'+String(expandedDisciplineId===choice.parentId)+'"':'')+'>'+esc(choice.label)+'</button>';
  container.innerHTML='<div class="filter-level filter-level-primary" aria-label="Top-level disciplines">'+rootChoices.map(choice=>buttonMarkup(choice,false)).join('')+'</div>'+(expandedParent&&children.length?'<div class="filter-level filter-level-subdiscipline" aria-label="'+esc(expandedParent.name)+' sub-disciplines">'+children.map(discipline=>buttonMarkup({name:discipline.name,label:discipline.name,parentId:expandedParent.id},true)).join('')+'</div>':'');
  container.onclick=event=>{
    const button=event.target.closest('button[data-kind]');
    if(!button)return;
    const previousActive=active,previousIndex=[...container.querySelectorAll('button[data-kind]')].findIndex(item=>item.dataset.kind===previousActive);
    const choice=getDiscipline(button.dataset.kind);
    if(choice&&choice.parent_id){
      active=choice.name;
      expandedDisciplineId=choice.parent_id
    }else if(choice){
      const firstChild=disciplines.find(child=>child.parent_id===choice.id&&child.is_visible!==false);
      if(firstChild){active=firstChild.name;expandedDisciplineId=choice.id}
      else{active=choice.name;expandedDisciplineId=null}
    }else{
      active=button.dataset.kind;expandedDisciplineId=null
    }
    const sheet=document.querySelector('.work-sheet');
    if(sheet){disciplineWaveShape=disciplineWaveShape%8+1;sheet.dataset.waveShape=String(disciplineWaveShape)}
    visibleProjectLimit=PROJECTS_PER_PAGE;
    const direction=previousActive===active?0:Math.sign([...container.querySelectorAll('button[data-kind]')].findIndex(item=>item.dataset.kind===active)-previousIndex);
    renderFilters();
    if(!direction){render();return}
    const transitionId=++categoryTransition;
    grid.classList.remove('slide-next','slide-previous','slide-out-left','slide-out-right');
    void grid.offsetWidth;
    grid.classList.add(direction>0?'slide-out-left':'slide-out-right');
    grid.addEventListener('animationend',function finishExit(){if(transitionId!==categoryTransition)return;render(direction)},{once:true})
  }
};

populateDisciplineSelect=function(selected){
  const select=document.getElementById('pkind');
  if(!select)return;
  const wanted=selected||select.value,visible=getVisibleDisciplines();
  select.innerHTML=visible.length?visible.map(discipline=>'<option value="'+esc(discipline.name)+'">'+esc(disciplineDisplayName(discipline.name))+'</option>').join(''):'<option value="">Show or add a discipline first</option>';
  if(wanted&&visible.some(discipline=>discipline.name===wanted))select.value=wanted
};

renderStudioDisciplines=function(){
  const box=document.getElementById('disciplineList');if(!box)return;
  const rows=[{id:'__all_work__',name:'All work',is_visible:portfolioSettings.show_all_work!==false,is_all_work:true},...disciplines.filter(discipline=>!discipline.parent_id).flatMap(parent=>[parent,...disciplines.filter(child=>child.parent_id===parent.id)])];
  box.innerHTML=rows.map(discipline=>{
    const parent=getParentDiscipline(discipline),label=parent?parent.name+' / '+discipline.name:discipline.name;
    const visibilityAction=discipline.is_all_work?'data-toggle-all-work':'data-toggle-discipline="'+esc(discipline.id)+'"';
    const menu='<div class="discipline-menu-wrap"><button type="button" class="discipline-menu-trigger" data-discipline-menu-toggle aria-label="More actions for '+esc(label)+'" aria-haspopup="menu" aria-expanded="false">⋯</button><div class="discipline-menu" role="menu" hidden><button type="button" role="menuitem" '+visibilityAction+'>'+(discipline.is_visible===false?'Show on portfolio':'Hide from portfolio')+'</button>'+(discipline.is_all_work?'':'<button type="button" role="menuitem" data-rename-discipline="'+esc(discipline.id)+'">Rename</button><button type="button" role="menuitem" class="discipline-menu-delete" data-delete-discipline="'+esc(discipline.id)+'">Delete</button>')+'</div></div>';
    return '<div class="discipline-row '+(discipline.is_visible===false?'is-hidden ':'')+(discipline.is_all_work?'all-work-row ':'')+(parent?'subdiscipline-row':'')+'"><span class="discipline-name">'+esc(label)+'<small class="discipline-status">'+(discipline.is_visible===false?'Hidden from portfolio':'Visible on portfolio')+'</small></span><div class="discipline-actions">'+menu+'</div></div>'
  }).join('')||'<p class="discipline-empty">No disciplines yet. Add one above.</p>';
  if(!document.documentElement.dataset.disciplineMenuDismissBound){
    document.addEventListener('click',event=>{if(event.target.closest('.discipline-menu-wrap'))return;document.querySelectorAll('.discipline-menu-wrap.is-open').forEach(wrapper=>{wrapper.classList.remove('is-open');wrapper.querySelector('[data-discipline-menu-toggle]')?.setAttribute('aria-expanded','false');wrapper.querySelector('.discipline-menu')?.setAttribute('hidden','')})});
    document.documentElement.dataset.disciplineMenuDismissBound='true'
  }
  box.onclick=event=>{
    const trigger=event.target.closest('[data-discipline-menu-toggle]');
    if(trigger){const wrapper=trigger.closest('.discipline-menu-wrap'),shouldOpen=!wrapper.classList.contains('is-open');box.querySelectorAll('.discipline-menu-wrap.is-open').forEach(item=>{item.classList.remove('is-open');item.querySelector('[data-discipline-menu-toggle]')?.setAttribute('aria-expanded','false');item.querySelector('.discipline-menu')?.setAttribute('hidden','')});if(shouldOpen){wrapper.classList.add('is-open');trigger.setAttribute('aria-expanded','true');wrapper.querySelector('.discipline-menu')?.removeAttribute('hidden')}return}
    const action=event.target.closest('.discipline-menu [data-toggle-all-work],.discipline-menu [data-toggle-discipline],.discipline-menu [data-rename-discipline],.discipline-menu [data-delete-discipline]');
    if(!action)return;
    const wrapper=action.closest('.discipline-menu-wrap');wrapper?.classList.remove('is-open');wrapper?.querySelector('[data-discipline-menu-toggle]')?.setAttribute('aria-expanded','false');wrapper?.querySelector('.discipline-menu')?.setAttribute('hidden','');
    const allWork=action.closest('[data-toggle-all-work]');if(allWork){toggleAllWork();return}
    const toggle=action.closest('[data-toggle-discipline]');if(toggle){toggleDiscipline(toggle.dataset.toggleDiscipline);return}
    const rename=action.closest('[data-rename-discipline]');if(rename){renameDiscipline(rename.dataset.renameDiscipline);return}
    const remove=action.closest('[data-delete-discipline]');if(remove)deleteDiscipline(remove.dataset.deleteDiscipline)
  }
};

async function renameDiscipline(id){
  const discipline=disciplines.find(item=>item.id===id);if(!discipline)return;
  const entered=prompt('Rename discipline',discipline.name);if(entered===null)return;
  const name=entered.trim();if(!name){toast('Enter a discipline name.');return}
  if(name.length>40){toast('Discipline names must be 40 characters or fewer.');return}
  if(disciplines.some(item=>item.id!==id&&item.name.toLowerCase()===name.toLowerCase())){toast('That discipline already exists.');return}
  if(name===discipline.name)return;
  const affected=getAllProjects().filter(project=>project.kind===discipline.name),updated=[];
  try{
    for(const project of affected){const result=await portfolioClient.from('projects').update({category:name}).eq('id',project.id);if(result.error)throw result.error;updated.push(project)}
    const result=await portfolioClient.from('portfolio_disciplines').update({name}).eq('id',id);if(result.error)throw result.error;
  }catch(error){
    const rollbackErrors=[];
    for(const project of updated){const result=await portfolioClient.from('projects').update({category:discipline.name}).eq('id',project.id);if(result.error)rollbackErrors.push(project.title)}
    if(rollbackErrors.length){await loadProjects();toast('Rename failed and some project categories could not be restored: '+rollbackErrors.slice(0,3).join(', '));return}
    toast(error.message||'Could not rename the discipline.');return
  }
  if(active===discipline.name)active=name;
  await loadDisciplines();await loadProjects();studioList();
  toast('Renamed “'+discipline.name+'” to “'+name+'” and updated '+affected.length+' project'+(affected.length===1?'':'s')+'.')
}

function syncDisciplineParentSelect(){
  const select=document.getElementById('newDisciplineParent');
  if(!select)return;
  const selected=select.value;
  select.innerHTML='<option value="">Top-level discipline</option>'+disciplines.filter(discipline=>!discipline.parent_id).map(discipline=>'<option value="'+esc(discipline.id)+'">'+esc(discipline.name)+'</option>').join('');
  if(disciplines.some(discipline=>discipline.id===selected&&!discipline.parent_id))select.value=selected
}

const showStudioWithoutSubdisciplines=showStudio;
showStudio=function(){
  showStudioWithoutSubdisciplines();
  const studioForm=document.querySelector('.upload-form.show');
  if(studioForm){
    const dashboardColumns=document.createElement('div');
    dashboardColumns.className='studio-dashboard-columns';
    const mainPanels=document.createElement('div');
    mainPanels.className='studio-main-panels';
    const sidePanels=document.createElement('div');
    sidePanels.className='studio-side-panels';
    const uploadForm=studioForm.querySelector('#upload');
    const existingProjects=studioForm.querySelector('#existing');
    const siteSettings=studioForm.querySelector('.studio-settings');
    const disciplineManager=studioForm.querySelector('.discipline-manager');
    const studioAccount=studioForm.querySelector('.studio-account');
    const visualEditor=studioForm.querySelector('.visual-editor');
    const visualFrame=studioForm.querySelector('#visualFrame');
    uploadForm.before(dashboardColumns);
    dashboardColumns.append(mainPanels,sidePanels);
    mainPanels.append(uploadForm,existingProjects);
    sidePanels.append(siteSettings,disciplineManager,studioAccount);
    const controls=document.createElement('div');
    controls.className='visual-editor-controls';
    const hint=visualEditor.querySelector('.visual-editor-hint');
    const status=document.createElement('span');
    status.className='visual-editor-lock-status';
    status.setAttribute('aria-live','polite');
    status.textContent='Locked';
    const toggle=document.createElement('button');
    toggle.type='button';
    toggle.className='visual-editor-toggle';
    toggle.setAttribute('aria-pressed','false');
    toggle.textContent='Enable editing';
    controls.append(hint,status,toggle);
    visualEditor.querySelector('.visual-editor-head').append(controls);
    visualEditor.classList.add('is-locked');
    visualFrame.tabIndex=-1;
    visualFrame.setAttribute('aria-disabled','true');
    toggle.onclick=()=>{
      const isLocked=visualEditor.classList.toggle('is-locked');
      const isEnabled=!isLocked;
      visualFrame.tabIndex=isEnabled?0:-1;
      visualFrame.setAttribute('aria-disabled',String(isLocked));
      toggle.setAttribute('aria-pressed',String(isEnabled));
      toggle.textContent=isEnabled?'Lock editor':'Enable editing';
      status.textContent=isEnabled?'Editing enabled':'Locked';
      hint.textContent=isEnabled?'Select anything with the dashed outline':'Scrolling and selection are disabled';
      if(isLocked){
        selectedVisualKey=null;
        studioForm.querySelector('.visual-text-editor').hidden=true;
      }
    };
  }
  const addRow=document.querySelector('.discipline-add'),addButton=document.getElementById('addDiscipline');
  if(addRow&&!document.getElementById('newDisciplineParent')){
    const parentSelect=document.createElement('select');
    parentSelect.id='newDisciplineParent';
    parentSelect.setAttribute('aria-label','Parent discipline (optional)');
    parentSelect.innerHTML='<option value="">Top-level discipline</option>';
    addRow.insertBefore(parentSelect,addButton);
    parentSelect.onchange=()=>{addButton.textContent=parentSelect.value?'Add sub-discipline':'Add discipline'};
  }
  syncDisciplineParentSelect();
  const help=document.querySelector('.discipline-manager>p');
  if(help)help.textContent='Manage public filters. Add a top-level discipline or choose a parent to create a sub-discipline.';
  renderStudioDisciplines()
};

loadDisciplines=async function(){
  const cached=readPortfolioCache('disciplines');
  if(Array.isArray(cached)){disciplines=cached;renderFilters();render();populateDisciplineSelect();renderStudioDisciplines();syncDisciplineParentSelect()}
  const{data,error}=await portfolioClient.from('portfolio_disciplines').select('id,name,parent_id,sort_order,is_visible').order('sort_order',{ascending:true}).order('name',{ascending:true});
  if(error){toast('Could not load disciplines: '+error.message);return}
  disciplines=data||[];
  writePortfolioCache('disciplines',disciplines);
  renderFilters();render();populateDisciplineSelect();renderStudioDisciplines();syncDisciplineParentSelect()
};

addDiscipline=async function(){
  const input=document.getElementById('newDiscipline'),button=document.getElementById('addDiscipline'),parentSelect=document.getElementById('newDisciplineParent'),name=input.value.trim(),parentId=parentSelect&&parentSelect.value||null;
  if(!name){toast('Enter a discipline name.');return}
  if(name.length>40){toast('Discipline names must be 40 characters or fewer.');return}
  if(disciplines.some(discipline=>discipline.name.toLowerCase()===name.toLowerCase())){toast('That discipline already exists.');return}
  button.disabled=true;
  try{
    const siblings=disciplines.filter(discipline=>(discipline.parent_id||null)===parentId),sortOrder=Math.max(0,...siblings.map(discipline=>Number(discipline.sort_order)||0))+10;
    const{error}=await portfolioClient.from('portfolio_disciplines').insert({name,parent_id:parentId,sort_order:sortOrder});
    if(error)throw error;
    input.value='';if(parentSelect){parentSelect.value='';button.textContent='Add discipline'}
    await loadDisciplines();toast(parentId?'Sub-discipline added.':'Discipline added.')
  }catch(error){toast(error.message||'Could not add the discipline.')}finally{button.disabled=false}
};

deleteDiscipline=async function(id){
  const discipline=disciplines.find(item=>item.id===id);
  if(!discipline||!confirm('Delete the “'+discipline.name+'” discipline?'))return;
  if(!discipline.parent_id&&disciplines.some(item=>item.parent_id===id)){toast('Delete its sub-disciplines before deleting this discipline.');return}
  const{count,error:countError}=await portfolioClient.from('projects').select('id',{count:'exact',head:true}).eq('category',discipline.name);
  if(countError){toast(countError.message);return}
  if(count){toast('Move the '+count+' project(s) in this discipline to another category before deleting it.');return}
  const{error}=await portfolioClient.from('portfolio_disciplines').delete().eq('id',id);
  if(error){toast(error.message);return}
  if(active===discipline.name)active='All';
  await loadDisciplines();toast('Discipline deleted.')
};

const showProjectWithoutSubdisciplines=showProject;
showProject=function(project){
  showProjectWithoutSubdisciplines(project);
  const label=content.querySelector('.project-overlay-title .mono,.storybook-gallery-head .mono');
  if(label)label.textContent=disciplineDisplayName(project.kind)
};

const studioListWithoutSubdisciplines=studioList;
studioList=function(){
  studioListWithoutSubdisciplines();
  const box=document.getElementById('existing');
  if(!box)return;
  box.querySelectorAll('.manage-discipline>summary>span:first-child').forEach(label=>{label.textContent=disciplineDisplayName(label.textContent)});
  box.querySelectorAll('.dash-project').forEach(row=>{
    const project=getAllProjects().find(item=>item.id===row.querySelector('[data-edit-id]')?.dataset.editId);
    const label=row.querySelector('.dash-project-info small');
    if(project&&label)label.textContent=disciplineDisplayName(project.kind)
  })
};

renderFilters();
render();

const customScrollbarThumb=document.createElement('div');
customScrollbarThumb.className='custom-scrollbar-thumb';customScrollbarThumb.setAttribute('aria-hidden','true');document.body.appendChild(customScrollbarThumb);
let scrollbarDrag=null;
customScrollbarThumb.addEventListener('pointerdown',event=>{
  const root=document.documentElement,viewport=window.innerHeight,scrollHeight=Math.max(root.scrollHeight,document.body.scrollHeight),maxScroll=scrollHeight-viewport,maxTop=viewport-customScrollbarThumb.offsetHeight;
  if(maxScroll<=0||maxTop<=0)return;
  scrollbarDrag={pointerId:event.pointerId,startY:event.clientY,startScroll:window.scrollY,maxScroll,maxTop,previousBehavior:root.style.scrollBehavior};
  root.style.scrollBehavior='auto';customScrollbarThumb.classList.add('is-dragging');customScrollbarThumb.setPointerCapture(event.pointerId);event.preventDefault()
});
customScrollbarThumb.addEventListener('pointermove',event=>{
  if(!scrollbarDrag||event.pointerId!==scrollbarDrag.pointerId)return;
  const next=Math.max(0,Math.min(scrollbarDrag.maxScroll,scrollbarDrag.startScroll+(event.clientY-scrollbarDrag.startY)*scrollbarDrag.maxScroll/scrollbarDrag.maxTop));
  document.documentElement.scrollTop=next;document.body.scrollTop=next
});
function finishScrollbarDrag(event){if(!scrollbarDrag||event.pointerId!==scrollbarDrag.pointerId)return;document.documentElement.style.scrollBehavior=scrollbarDrag.previousBehavior;scrollbarDrag=null;customScrollbarThumb.classList.remove('is-dragging')}
customScrollbarThumb.addEventListener('pointerup',finishScrollbarDrag);customScrollbarThumb.addEventListener('pointercancel',finishScrollbarDrag);
let scrollbarHideTimer=0;
function updateCustomScrollbar(){
  const root=document.documentElement,viewport=window.innerHeight,scrollHeight=Math.max(root.scrollHeight,document.body.scrollHeight),maxScroll=Math.max(0,scrollHeight-viewport);
  if(maxScroll<=0){customScrollbarThumb.style.height='0px';customScrollbarThumb.classList.remove('is-visible');return}
  const height=Math.max(34,viewport*viewport/scrollHeight),maxTop=viewport-height,top=Math.min(maxTop,Math.max(0,window.scrollY/maxScroll*maxTop));
  customScrollbarThumb.style.height=height+'px';customScrollbarThumb.style.transform='translate3d(0,'+top+'px,0)'
}
function showScrollbarTemporarily(){
  updateCustomScrollbar();customScrollbarThumb.classList.add('is-visible');window.clearTimeout(scrollbarHideTimer);
  scrollbarHideTimer=window.setTimeout(()=>customScrollbarThumb.classList.remove('is-visible'),1000)
}
window.addEventListener('scroll',showScrollbarTemporarily,{passive:true});window.addEventListener('resize',updateCustomScrollbar,{passive:true});
if('ResizeObserver' in window){const scrollbarResizeObserver=new ResizeObserver(updateCustomScrollbar);scrollbarResizeObserver.observe(document.documentElement)}
requestAnimationFrame(updateCustomScrollbar);

const fullscreenToggle=document.getElementById('fullscreenToggle');
if(fullscreenToggle){
  const updateFullscreenToggle=()=>{const active=Boolean(document.fullscreenElement),label=active?'Exit full screen':'Enter full screen';fullscreenToggle.innerHTML=active?'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>':'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>';fullscreenToggle.setAttribute('aria-label',label);fullscreenToggle.title=label;fullscreenToggle.setAttribute('aria-pressed',String(active))};
  fullscreenToggle.addEventListener('click',async()=>{primaryNav?.classList.remove('is-open');menuToggle?.setAttribute('aria-expanded','false');menuToggle?.setAttribute('aria-label','Open navigation');try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch(error){toast('Could not change full screen mode in this browser.')}});
  document.addEventListener('fullscreenchange',updateFullscreenToggle);
  document.addEventListener('fullscreenerror',()=>toast('Full screen is not available here.'));
  updateFullscreenToggle()
}
