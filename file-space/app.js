import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
const $ = (id) => document.getElementById(id);
fetch("./icons-sprite.webp.b64").then(r=>{if(!r.ok)throw new Error("icons");return r.text()}).then(b64=>document.documentElement.style.setProperty("--icon-sprite",`url("data:image/webp;base64,${b64.trim()}")`)).catch(()=>{});
const CONFIG_KEY = "filespace.supabase.config.v1";
const BUCKET = "chat-files";
let supabase = null, currentUser = null, activeFolder = null, foldersCache = [], activeFiles = [];
const DEFAULT_CONFIG = {url:"https://hcnfuegwixkidqeoeegs.supabase.co",key:"sb_publishable_tOQrxO06yIhPOiPmRc2hDA_bv263GdN"};
function readConfig(){try{return JSON.parse(localStorage.getItem(CONFIG_KEY)||"null")||DEFAULT_CONFIG}catch{return DEFAULT_CONFIG}}
function setMessage(id,text,error=false){const el=$(id);el.textContent=text;el.classList.toggle("error",!!error)}
function setConnection(text,ok=false){$("connectionState").innerHTML="<i style='background:"+(ok?"#53d6a0":"#e2a94b")+";box-shadow:0 0 10px "+(ok?"#53d6a0":"#e2a94b")+"'></i> "+text}
function initClient(){const cfg=readConfig();if(!cfg?.url||!cfg?.key){supabase=null;setConnection("اتصال تنظیم نشده");return false}try{supabase=createClient(cfg.url,cfg.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});setConnection("آماده اتصال",true);return true}catch(e){setConnection("تنظیمات نامعتبر");return false}}
function showAuth(){$("workspace").classList.add("hidden");if(!$("authPanel").open)$("authPanel").showModal()}
function showWorkspace(){if($("authPanel").open)$("authPanel").close();$("workspace").classList.remove("hidden");$("userLabel").textContent=currentUser?.email||"";$("sidebarUser").textContent=currentUser?.email||"حساب شخصی"}
function fmtBytes(n){if(!Number.isFinite(n))return "";if(n<1024)return n+" B";const u=["KB","MB","GB","TB"];let i=-1;do{n/=1024;i++}while(n>=1024&&i<u.length-1);return n.toFixed(1)+" "+u[i]}
function fmtDate(v){return new Date(v).toLocaleDateString("fa-IR",{year:"numeric",month:"short",day:"numeric"})}
function safeName(s){return s.normalize("NFKC").replace(/[\\/\\0]/g,"_").replace(/\\s+/g," ").trim().slice(0,180)||"file"}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
async function refreshFolders(){if(!supabase||!currentUser)return;const {data,error}=await supabase.from("conversation_folders").select("id,title,created_at").order("created_at",{ascending:false});if(error){setMessage("authMessage",error.message,true);return}foldersCache=data||[];renderFolders()}
function renderFolders(){const q=$("folderSearch").value.trim().toLocaleLowerCase();const rows=foldersCache.filter(x=>x.title.toLocaleLowerCase().includes(q));$("folderCount").textContent=new Intl.NumberFormat("fa-IR").format(foldersCache.length)+" پوشه";$("folders").innerHTML=rows.map(f=>"<button class='folder-card' data-id='"+f.id+"'><span class='folder-icon app-icon ico-folder' aria-hidden='true'></span><b>"+escapeHtml(f.title)+"</b><small>ایجاد شده در "+fmtDate(f.created_at)+" · بازکردن پوشه ←</small></button>").join("");$("emptyState").classList.toggle("hidden",foldersCache.length!==0);$("folders").querySelectorAll("[data-id]").forEach(b=>b.addEventListener("click",()=>openFolder(b.dataset.id)))}
async function createFolder(){const title=$("folderTitle").value.trim();if(!title){setMessage("authMessage","نام پوشه را وارد کن.",true);return}$("createFolderBtn").disabled=true;const {data,error}=await supabase.from("conversation_folders").insert({title}).select("id,title,created_at").single();$("createFolderBtn").disabled=false;if(error){setMessage("authMessage",error.message,true);return}$("folderTitle").value="";setMessage("authMessage","پوشه ساخته شد.");await refreshFolders();openFolder(data.id)}
async function openFolder(id){activeFolder=foldersCache.find(f=>f.id===id);if(!activeFolder)return;$("activeFolderTitle").textContent=activeFolder.title;$("folderDialog").showModal();await refreshFiles()}
async function refreshFiles(){
 if(!activeFolder)return;
 const {data,error}=await supabase.from("file_items").select("id,file_name,mime_type,size_bytes,object_path,created_at,uploader_email,github_path,github_sync_status,github_sync_error").eq("folder_id",activeFolder.id).order("created_at",{ascending:false});
 if(error){setMessage("folderMessage",error.message,true);return}
 const files=data||[];activeFiles=files;
 $("fileCount").textContent=new Intl.NumberFormat("fa-IR").format(files.length)+" فایل";
 $("fileList").innerHTML=files.map(f=>{
  const synced=f.github_sync_status==="synced";
  const status=synced?"✓ Supabase + GitHub":"⚠ فقط Supabase · "+(f.github_sync_error||"همگام‌سازی نشده");
  return "<div class='file-row'><div class='file-type'>"+escapeHtml((f.file_name.split(".").pop()||"FILE").slice(0,4).toUpperCase())+"</div><div class='file-info'><b>"+escapeHtml(f.file_name)+"</b><small>"+fmtBytes(Number(f.size_bytes))+" · "+fmtDate(f.created_at)+" · فرستنده: "+escapeHtml(f.uploader_email||"نامشخص")+" · "+escapeHtml(status)+"</small></div><div class='file-actions'><button class='secondary' data-download='"+f.id+"'>دریافت</button>"+(synced?"":"<button class='secondary' data-sync='"+f.id+"'>همگام‌سازی</button>")+"<button class='secondary danger' data-delete='"+f.id+"'>حذف</button></div></div>";
 }).join("");
 $("fileList").querySelectorAll("[data-download]").forEach(b=>b.addEventListener("click",()=>downloadFile(files.find(f=>f.id===b.dataset.download))));
 $("fileList").querySelectorAll("[data-sync]").forEach(b=>b.addEventListener("click",()=>syncFile(files.find(f=>f.id===b.dataset.sync))));
 $("fileList").querySelectorAll("[data-delete]").forEach(b=>b.addEventListener("click",()=>deleteFile(files.find(f=>f.id===b.dataset.delete))));
}
async function syncFile(file,quiet=false){
 if(!file?.id)return false;
 if(!quiet)setMessage("folderMessage","در حال همگام‌سازی با مخزن خصوصی GitHub…");
 try{
  const {data,error}=await supabase.functions.invoke("file-space-sync",{body:{action:"sync",file_id:file.id}});
  if(error)throw error;
  if(!data?.ok)throw new Error(data?.error||"همگام‌سازی GitHub ناموفق بود.");
  if(!quiet)setMessage("folderMessage","فایل در Supabase و مخزن خصوصی GitHub ذخیره شد.");
  if(!quiet)await refreshFiles();return true;
 }catch(err){
  if(!quiet)setMessage("folderMessage","فایل در Supabase هست، اما همگام‌سازی GitHub انجام نشد: "+(err?.message||"خطای نامشخص"),true);
  return false;
 }
}
async function uploadObjectWithProgress(file,objectPath,accessToken,onProgress){
 const cfg=readConfig();
 const url=cfg.url+"/storage/v1/object/"+BUCKET+"/"+objectPath.split("/").map(encodeURIComponent).join("/");
 return await new Promise((resolve,reject)=>{
  const xhr=new XMLHttpRequest();
  xhr.open("POST",url,true);
  xhr.setRequestHeader("apikey",cfg.key);
  xhr.setRequestHeader("Authorization","Bearer "+accessToken);
  xhr.setRequestHeader("x-upsert","false");
  xhr.upload.onprogress=e=>{if(e.lengthComputable)onProgress(Math.min(e.loaded,file.size),file.size)};
  xhr.onload=()=>{
   if(xhr.status>=200&&xhr.status<300){onProgress(file.size,file.size);resolve();return}
   let message=xhr.responseText||("HTTP "+xhr.status);
   try{const body=JSON.parse(xhr.responseText);message=body.message||body.error||body.msg||message}catch{}
   reject(new Error("Supabase Storage: "+message+" (HTTP "+xhr.status+")"));
  };
  xhr.onerror=()=>reject(new Error("ارتباط شبکه هنگام ارسال فایل قطع شد."));
  xhr.onabort=()=>reject(new Error("ارسال فایل لغو شد."));
  xhr.ontimeout=()=>reject(new Error("مهلت ارسال فایل تمام شد."));
  const form=new FormData();
  form.append("cacheControl","3600");
  form.append("file",file,file.name);
  xhr.send(form);
 });
}
async function uploadFiles(fileList){
 if(!activeFolder||!fileList?.length)return;
 if(!supabase||!currentUser){setMessage("folderMessage","نشست ورود معتبر نیست؛ دوباره وارد حساب شو.",true);return}
 const files=[...fileList];
 const {data:{session}}=await supabase.auth.getSession();
 if(!session?.access_token){setMessage("folderMessage","نشست ورود منقضی شده؛ دوباره وارد حساب شو.",true);return}
 const concurrency=Math.min(3,files.length);
 const loaded=files.map(()=>0),started=performance.now();
 let next=0,done=0,failed=0,syncFailed=0,lastPaint=0;
 const totalBytes=files.reduce((sum,f)=>sum+f.size,0);
 const paint=(force=false)=>{
  const now=performance.now();if(!force&&now-lastPaint<180)return;lastPaint=now;
  const sent=loaded.reduce((a,b)=>a+b,0),elapsed=Math.max((now-started)/1000,.25);
  const speed=sent/elapsed;
  const pct=totalBytes?Math.min(100,sent/totalBytes*100):100;
  const active=Math.min(files.length,done+failed+concurrency);
  setMessage("folderMessage","ارسال فایل‌ها: "+pct.toFixed(1)+"% · "+fmtBytes(sent)+" / "+fmtBytes(totalBytes)+" · سرعت "+fmtBytes(speed)+"/s · "+done+" از "+files.length+" ثبت شد.");
  const meter=$("uploadMeter"),bar=$("uploadMeterBar");
  if(meter&&bar){meter.hidden=false;bar.style.width=pct+"%";}
 };
 const worker=async()=>{
  while(true){
   const index=next++;if(index>=files.length)return;
   const file=files[index];let stage="آماده‌سازی",objectPath="";
   try{
    if(!(file instanceof File)||file.size<0)throw new Error("فایل انتخاب‌شده معتبر نیست.");
    stage="ارسال به Supabase";
    objectPath="shared/"+activeFolder.id+"/"+crypto.randomUUID()+"-"+safeName(file.name);
    await uploadObjectWithProgress(file,objectPath,session.access_token,(n)=>{loaded[index]=n;paint()});
    stage="ثبت مشخصات فایل";
    const {data:created,error:dbErr}=await supabase.from("file_items").insert({folder_id:activeFolder.id,file_name:file.name,mime_type:file.type||"application/octet-stream",size_bytes:file.size,object_path:objectPath,uploader_email:currentUser.email||"نامشخص",github_sync_status:"pending"}).select("id").single();
    if(dbErr){
     const cleanup=await supabase.storage.from(BUCKET).remove([objectPath]);
     throw new Error("آپلود انجام شد، اما ثبت در پایگاه‌داده ناموفق بود: "+dbErr.message+(cleanup.error?"؛ پاک‌سازی موقت هم خطا داد: "+cleanup.error.message:""));
    }
    done++;stage="همگام‌سازی با GitHub";
    if(!await syncFile({id:created.id,file_name:file.name},true))syncFailed++;
   }catch(err){
    failed++;setMessage("folderMessage","فایل «"+file.name+"» در مرحلهٔ "+stage+" ناموفق شد: "+(err?.message||String(err)||"خطای نامشخص"),true);
   }
   paint(true);
  }
 };
 paint(true);
 await Promise.all(Array.from({length:concurrency},()=>worker()));
 if($("fileInput"))$("fileInput").value="";
 if($("quickFileInput"))$("quickFileInput").value="";
 await refreshFiles();
 const meter=$("uploadMeter");if(meter)meter.hidden=true;
 if(failed===0&&syncFailed===0)setMessage("folderMessage",done+" فایل در Supabase و مخزن خصوصی GitHub ذخیره شد. بیشترین سرعت میانگین ارسال: "+fmtBytes(loaded.reduce((a,b)=>a+b,0)/Math.max((performance.now()-started)/1000,.25))+"/s.");
 else if(failed===0)setMessage("folderMessage",done+" فایل در Supabase ذخیره شد؛ "+syncFailed+" مورد هنوز با GitHub همگام نشده است.",true);
 else setMessage("folderMessage",done+" فایل ذخیره شد؛ "+failed+" فایل ناموفق بود و "+syncFailed+" مورد همگام‌سازی GitHub ناموفق داشت.",true);
}
async function downloadFile(file){
 if(!file)return;
 setMessage("folderMessage","در حال دریافت "+file.file_name+"…");
 const {data,error}=await supabase.storage.from(BUCKET).download(file.object_path);
 if(error){setMessage("folderMessage",error.message,true);return}
 const url=URL.createObjectURL(data),a=document.createElement("a");a.href=url;a.download=file.file_name;a.rel="noopener";document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);setMessage("folderMessage","دانلود فایل اصلی شروع شد.");
}
async function shareFile(file){if(!file)return;setMessage("folderMessage","در حال ساخت لینک اشتراک…");const {data,error}=await supabase.storage.from(BUCKET).createSignedUrl(file.object_path,604800,{download:file.file_name});if(error){setMessage("folderMessage","ساخت لینک ناموفق بود: "+error.message,true);return}try{await navigator.clipboard.writeText(data.signedUrl);setMessage("folderMessage","لینک اشتراک فایل کپی شد؛ تا ۷ روز معتبر است.")}catch{setMessage("folderMessage","لینک ساخته شد: "+data.signedUrl)}}
async function shareFolder(){if(!activeFolder){setMessage("folderMessage","اول یک پوشه باز کن.",true);return}if(!activeFiles.length){setMessage("folderMessage","این پوشه فایلی برای اشتراک‌گذاری ندارد.",true);return}const btn=$("shareFolderBtn");btn.disabled=true;setMessage("folderMessage","در حال آماده‌سازی لینک پوشه و فایل‌ها…");try{const expiresAt=new Date(Date.now()+604800000).toISOString();const entries=[];for(const f of activeFiles){const {data,error}=await supabase.storage.from(BUCKET).createSignedUrl(f.object_path,604800,{download:f.file_name});if(error)throw error;entries.push({file_name:f.file_name,mime_type:f.mime_type,size_bytes:f.size_bytes,url:data.signedUrl})}const token="fs_share_"+makeIntegrationKey().slice(3);const tokenHash=await sha256Hex(token);const {error}=await supabase.from("folder_shares").insert({folder_id:activeFolder.id,user_id:currentUser.id,token_hash:tokenHash,folder_title:activeFolder.title,files:entries,expires_at:expiresAt});if(error)throw error;const url=new URL("share.html",location.href);url.searchParams.set("token",token);await navigator.clipboard.writeText(url.href);setMessage("folderMessage","لینک اشتراک کل پوشه کپی شد؛ تا ۷ روز معتبر است.")}catch(err){setMessage("folderMessage","اشتراک‌گذاری پوشه انجام نشد: "+(err?.message||"خطای نامشخص"),true)}finally{btn.disabled=false}}
async function deleteFile(file){
 if(!file||!confirm("فایل «"+file.file_name+"» از Supabase و مخزن خصوصی GitHub حذف شود؟"))return;
 setMessage("folderMessage","در حال حذف از هر دو محل…");
 const {data,error}=await supabase.functions.invoke("file-space-sync",{body:{action:"delete",file_id:file.id}});
 if(error||!data?.ok){setMessage("folderMessage","حذف کامل انجام نشد: "+(error?.message||data?.error||"خطای نامشخص"),true);return}
 await refreshFiles();setMessage("folderMessage","فایل از هر دو محل حذف شد.");
}
async function syncSession(){if(!initClient()){showAuth();return}const {data:{session}}=await supabase.auth.getSession();currentUser=session?.user||null;if(currentUser){showWorkspace();await refreshFolders()}else showAuth();supabase.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;if(currentUser){showWorkspace();refreshFolders()}else{showAuth()}})}
function generateStrongPassword(length=32){
 const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*()-_=+[]{}:,.?";
 const limit=256-(256%alphabet.length);let out="";
 while(out.length<length){const bytes=new Uint8Array(length-out.length+16);crypto.getRandomValues(bytes);for(const b of bytes){if(b<limit){out+=alphabet[b%alphabet.length];if(out.length===length)break;}}}
 return out;
}
$("generatePasswordBtn").addEventListener("click",()=>{const p=generateStrongPassword();$("password").value=p;$("password").type="text";$("password").focus();setMessage("authMessage","رمز قوی ساخته شد؛ آن را کپی و در جای امن ذخیره کن.");});
$("copyPasswordBtn").addEventListener("click",async()=>{const p=$("password").value;if(!p){setMessage("authMessage","اول رمز بساز یا رمزت را وارد کن.",true);return}try{await navigator.clipboard.writeText(p);setMessage("authMessage","رمز در کلیپ‌بورد کپی شد.")}catch{setMessage("authMessage","کپی خودکار در این مرورگر در دسترس نیست؛ رمز را انتخاب و کپی کن.",true)}});
$("authForm").addEventListener("submit",async e=>{e.preventDefault();if(!supabase){setMessage("authMessage","اتصال سرویس ورود تنظیم نشده است. تنظیمات را بررسی کن.",true);$("settingsDialog").showModal();return}const email=$("email").value.trim(),password=$("password").value;$("password").setAttribute("autocomplete","current-password");if(!email||!password){setMessage("authMessage","ایمیل و رمز عبور را وارد کن.",true);return}const btn=$("signInBtn");btn.disabled=true;btn.textContent="در حال ورود…";try{const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error){const m=error.message||"";let fa=m;if(/Invalid login credentials/i.test(m))fa="ایمیل یا رمز عبور اشتباه است؛ اگر هنوز حساب نساخته‌ای، ابتدا «ساخت حساب» را بزن.";else if(/Email not confirmed/i.test(m))fa="ایمیلت هنوز تأیید نشده است. صندوق ورودی و پوشهٔ هرزنامه را بررسی و لینک تأیید Supabase را باز کن.";else if(/Too many requests/i.test(m))fa="تلاش‌های ورود زیاد بوده؛ کمی صبر کن و دوباره امتحان کن.";setMessage("authMessage",fa,true);return}currentUser=data?.user||data?.session?.user||null;if(!currentUser){setMessage("authMessage","ورود کامل نشد؛ نشست کاربری دریافت نشد. دوباره تلاش کن.",true);return}showWorkspace();setMessage("authMessage","ورود موفق بود.");await refreshFolders()}catch(err){setMessage("authMessage","خطا در اتصال یا ورود: "+(err?.message||"خطای نامشخص"),true)}finally{btn.disabled=false;btn.innerHTML="ورود <span>←</span>"}});
$("signUpBtn").addEventListener("click",async()=>{$("password").setAttribute("autocomplete","new-password");if(!supabase){$("settingsDialog").showModal();setMessage("settingsMessage","ابتدا اطلاعات اتصال را وارد کن.",true);return}const email=$("email").value.trim(),password=$("password").value;if(!email||password.length<8){setMessage("authMessage","ایمیل و رمز عبور حداقل ۸ نویسه‌ای را وارد کن.",true);return}const {data,error}=await supabase.auth.signUp({email,password});if(error){setMessage("authMessage",error.message,true);return}if(data?.session){currentUser=data.session.user;showWorkspace();await refreshFolders();setMessage("authMessage","حساب ساخته شد و وارد فضای فایل شدی.")}else{setMessage("authMessage","حساب ساخته شد. برای تکمیل ورود، لینک تأیید ارسال‌شده به ایمیلت را باز کن؛ بعد از تأیید، مستقیم وارد محیط فایل می‌شوی.")}});
$("signOutBtn").addEventListener("click",async()=>{await supabase.auth.signOut();currentUser=null;showAuth()});
$("createFolderBtn").addEventListener("click",createFolder);$("shareFolderBtn").addEventListener("click",shareFolder);$("folderSearch").addEventListener("input",renderFolders);$("fileInput").addEventListener("change",e=>uploadFiles(e.target.files));
$("dropZone").addEventListener("dragover",e=>{e.preventDefault();$("dropZone").style.borderColor="#72aaff"});$("dropZone").addEventListener("dragleave",()=>$("dropZone").style.borderColor="");$("dropZone").addEventListener("drop",e=>{e.preventDefault();$("dropZone").style.borderColor="";uploadFiles(e.dataTransfer.files)});
$("settingsBtn").addEventListener("click",()=>{const cfg=readConfig();$("projectUrl").value=cfg?.url||"";$("publishableKey").value=cfg?.key||"";$("settingsDialog").showModal()});
$("saveSettingsBtn").addEventListener("click",async()=>{
 const url=$("projectUrl").value.trim().replace(/\/$/,""),key=$("publishableKey").value.trim();
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)||!key){setMessage("settingsMessage","آدرس پروژه یا کلید عمومی معتبر نیست.",true);return}
 localStorage.setItem(CONFIG_KEY,JSON.stringify({url,key}));
 setMessage("settingsMessage","اتصال ذخیره شد؛ در حال بررسی…");
 await syncSession();
 setMessage("settingsMessage","تنظیمات ذخیره شد.");
});
$("clearSettingsBtn").addEventListener("click",()=>{localStorage.removeItem(CONFIG_KEY);supabase=null;currentUser=null;showAuth();setConnection("اتصال تنظیم نشده");setMessage("settingsMessage","اطلاعات اتصال از این مرورگر پاک شد.")});
$("purgeLibraryBtn").addEventListener("click",async()=>{
 if(!currentUser||!supabase){setMessage("settingsMessage","ابتدا وارد حساب شو.",true);return}
 if(!confirm("تمام فایل‌ها، پوشه‌ها و لینک‌های اشتراک این حساب از Supabase و مخزن خصوصی GitHub برای همیشه حذف شوند؟"))return;
 const btn=$("purgeLibraryBtn");btn.disabled=true;setMessage("settingsMessage","در حال حذف فایل‌ها و پوشه‌های قبلی از هر دو محل…");
 try{
  const {data,error}=await supabase.functions.invoke("file-space-sync",{body:{action:"purge_all"}});
  if(error)throw error;
  if(!data?.ok)throw new Error(data?.error||"پاک‌سازی کامل نشد.");
  activeFolder=null;activeFiles=[];await refreshFolders();
  setMessage("settingsMessage",data.deleted_files+" فایل و "+data.deleted_folders+" پوشه حذف شد. فضای فایل آماده استفاده بدون رمزگذاری است.");
 }catch(err){setMessage("settingsMessage","پاک‌سازی کامل نشد: "+(err?.message||"خطای نامشخص"),true)}
 finally{btn.disabled=false}
});
function setView(view){
 document.querySelectorAll(".nav-item[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
 if(view==="folders"){$("createFolderPanel").scrollIntoView({behavior:"smooth",block:"center"});$("folderTitle").focus({preventScroll:true});}
 else if(view==="recent"){foldersCache.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));renderFolders();$("libraryHeading").textContent="اخیراً اضافه‌شده";}
 else {$("libraryHeading").textContent="پوشه‌ها";foldersCache.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));renderFolders();}
}
document.querySelectorAll(".nav-item[data-view]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
function focusNewFolder(){if(!currentUser){showAuth();return}$("createFolderPanel").scrollIntoView({behavior:"smooth",block:"center"});$("folderTitle").focus({preventScroll:true});}
$("newFolderSide").addEventListener("click",focusNewFolder);
$("composerNewFolder").addEventListener("click",focusNewFolder);
$("settingsSide").addEventListener("click",()=>$("settingsBtn").click());
$("sidebarToggle").addEventListener("click",()=>{if(window.matchMedia("(max-width:560px)").matches){$("appShell").classList.toggle("mobile-sidebar-open")}else{$("appShell").classList.toggle("sidebar-collapsed")}});
$("quickUploadBtn").addEventListener("click",()=>{if(!currentUser){showAuth();return}if(!activeFolder){setMessage("authMessage","برای بارگذاری، ابتدا یکی از پوشه‌ها را باز کن.",true);$("folderTitle").focus();return}$("quickFileInput").click()});
$("quickFileInput").addEventListener("change",e=>uploadFiles(e.target.files));
$("quickDropZone").addEventListener("dragover",e=>{e.preventDefault();$("quickDropZone").classList.add("dragging")});
$("quickDropZone").addEventListener("dragleave",()=>$("quickDropZone").classList.remove("dragging"));
$("quickDropZone").addEventListener("drop",e=>{e.preventDefault();$("quickDropZone").classList.remove("dragging");if(!activeFolder){setMessage("authMessage","ابتدا پوشهٔ مقصد را باز کن.",true);return}uploadFiles(e.dataTransfer.files)});


async function sha256Hex(value){
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
 return Array.from(new Uint8Array(digest)).map(b=>b.toString(16).padStart(2,"0")).join("");
}
function makeIntegrationKey(){
 const bytes=new Uint8Array(32);crypto.getRandomValues(bytes);
 return "fs_"+btoa(String.fromCharCode(...bytes)).replaceAll("+","-").replaceAll("/","_").replaceAll("=","");
}
$("createIntegrationKeyBtn").addEventListener("click",async()=>{
 if(!currentUser||!supabase){setMessage("integrationMessage","اول وارد حساب فضای فایل شو.",true);return}
 const btn=$("createIntegrationKeyBtn");btn.disabled=true;
 try{
  const key=makeIntegrationKey(),tokenHash=await sha256Hex(key);
  const {error}=await supabase.from("integration_tokens").insert({
   user_id:currentUser.id,token_hash:tokenHash,token_hint:key.slice(-6)
  });
  if(error)throw error;
  $("integrationKeyOutput").value=key;
  $("integrationKeyOutput").type="password";
  setMessage("integrationMessage","کلید ساخته شد. این مقدار فقط همین حالا نمایش داده می‌شود؛ آن را برای اتصال ابزار نگه دار.");
 }catch(err){setMessage("integrationMessage","ساخت کلید ناموفق بود: "+(err?.message||"خطای نامشخص"),true)}
 finally{btn.disabled=false}
});
$("revokeIntegrationKeysBtn").addEventListener("click",async()=>{
 if(!currentUser||!supabase){setMessage("integrationMessage","ابتدا وارد حساب شو.",true);return}
 if(!confirm("همه کلیدهای اتصال ChatGPT لغو شوند؟"))return;
 const {error}=await supabase.from("integration_tokens").update({revoked_at:new Date().toISOString()}).eq("user_id",currentUser.id).is("revoked_at",null);
 if(error){setMessage("integrationMessage",error.message,true);return}
 $("integrationKeyOutput").value="";
 setMessage("integrationMessage","همه کلیدهای فعال لغو شدند.");
});
$("showIntegrationKeyBtn").addEventListener("click",()=>{
 const el=$("integrationKeyOutput");el.type=el.type==="password"?"text":"password";
});
$("copyIntegrationKeyBtn").addEventListener("click",async()=>{
 const key=$("integrationKeyOutput").value;if(!key){setMessage("integrationMessage","اول یک کلید اتصال بساز.",true);return}
 try{await navigator.clipboard.writeText(key);setMessage("integrationMessage","کلید اتصال کپی شد. آن را فقط در فرم امن اتصال ابزار وارد کن.")}
 catch{setMessage("integrationMessage","کپی خودکار در دسترس نیست؛ کلید را انتخاب و کپی کن.",true)}
});

syncSession();