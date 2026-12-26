const $=s=>document.querySelector(s);
const supabaseClient=window.supabase.createClient("https://pojxpkisdmqvxmftbtle.supabase.co","sb_publishable_LBzYvb9oKi9TqJQ7thAGRQ_cTcg-ZO2",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:"implicit"}});
let currentUser=null, authResumeRequested=false;
const authPanel=$("#authPanel"), authStatus=$("#authStatus");
function showAuth(message="برای ضبط صدا یا تبدیل فایل، ابتدا وارد حساب شو."){authPanel.hidden=false;authStatus.textContent=message;authPanel.scrollIntoView({behavior:"smooth",block:"center"})}
function hideAuth(){authPanel.hidden=true}
function updateAccountUI(){const loggedIn=!!currentUser;const meta=currentUser?.user_metadata||{};const displayName=meta.full_name||meta.name||meta.user_name||"کاربر گوگل";const avatar=meta.avatar_url||meta.picture||meta.avatar||"";$("#accountStatus").textContent=loggedIn?displayName:"وارد حساب نشده‌ای";const avatarEl=$("#profileAvatar");if(avatarEl){avatarEl.hidden=!loggedIn||!avatar;avatarEl.src=loggedIn?avatar:"";avatarEl.alt=loggedIn?displayName:""}$("#logoutBtn").hidden=!loggedIn;$("#openAuthBtn").hidden=loggedIn;$("#heroAuthBtn").hidden=loggedIn}
async function resumePendingConversion(){if(!selectedFile||workerBusy)return;hideAuth();$("#transcribeBtn").click()}
$("#openAuthBtn").addEventListener("click",()=>showAuth());
$("#heroAuthBtn").addEventListener("click",()=>showAuth());
$("#googleAuthBtn").addEventListener("click",async()=>{const btn=$("#googleAuthBtn");btn.disabled=true;authStatus.textContent="در حال انتقال به گوگل…";const {error}=await supabaseClient.auth.signInWithOAuth({provider:"google",options:{redirectTo:"https://javadgang.github.io/goftarapp/",queryParams:{prompt:"select_account"}}});if(error){authStatus.textContent="ورود با گوگل انجام نشد: "+error.message;btn.disabled=false}});
$("#logoutBtn").addEventListener("click",async()=>{await supabaseClient.auth.signOut()});
supabaseClient.auth.onAuthStateChange((event,session)=>{currentUser=session?.user||null;updateAccountUI();if(currentUser){loadHistory();authStatus.textContent="ورود با موفقیت انجام شد.";hideAuth();if(authResumeRequested){authResumeRequested=false;setTimeout(resumePendingConversion,0)}}else{loadHistory();if(event==="SIGNED_OUT"){authStatus.textContent="از حساب خارج شدی."}}if(event==="INITIAL_SESSION"){const params=new URLSearchParams(location.hash.slice(1));const query=new URLSearchParams(location.search);const oauthError=params.get("error_description")||query.get("error_description")||params.get("error")||query.get("error");if(oauthError){authPanel.hidden=false;authStatus.textContent="خطای ورود گوگل: "+decodeURIComponent(oauthError.replace(/\\+/g," "))}}});
(async()=>{const {data,error}=await supabaseClient.auth.getSession();if(error){authPanel.hidden=false;authStatus.textContent="خطا در دریافت نشست: "+error.message;return}currentUser=data.session?.user||null;updateAccountUI();if(currentUser){authStatus.textContent="ورود با موفقیت انجام شد.";hideAuth()}else{const p=new URLSearchParams(location.search);const h=new URLSearchParams(location.hash.slice(1));const err=p.get("error_description")||h.get("error_description")||p.get("error")||h.get("error");authPanel.hidden=false;authStatus.textContent=err?"خطای ورود گوگل: "+err:"نشست ورود پیدا نشد. لطفاً دوباره وارد شو."}})().catch(e=>{authPanel.hidden=false;authStatus.textContent="خطا در پردازش بازگشت گوگل: "+e.message});
window.addEventListener("error",event=>{if(authStatus&&event.message){authPanel.hidden=false;authStatus.textContent="خطای برنامه: "+event.message}});
const transcript=$("#transcript"), recordBtn=$("#recordBtn"), hint=$("#recordHint");
let recognition=null, mode="online", recording=false, deferredPrompt=null, selectedFile=null, worker=null, workerBusy=false;

const fa=n=>String(n).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[d]);
function updateCount(){const t=transcript.value.trim();$("#wordCount").textContent=fa(t?t.split(/\s+/).length:0)+" واژه"}
function setTranscribeStatus(message,type=""){const el=$("#transcribeStatus");el.textContent=message;el.className="transcribe-status"+(type?" "+type:"")}
transcript.addEventListener("input",updateCount);
document.querySelectorAll(".mode").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".mode").forEach(x=>x.classList.remove("active"));b.classList.add("active");mode=b.dataset.mode;hint.textContent=mode==="offline"?"تشخیص محلی برای فایل‌ها با موتور هوش مصنوعی انجام می‌شود.":"برای گفتار زنده از قابلیت مرورگر استفاده می‌شود."}));
let recognitionRestartTimer=null;
let recognitionRunId=0;
function updateRecordingUI(active){
 recordBtn.classList.toggle("recording",active);
 recordBtn.innerHTML=active?"<span>■</span> توقف ضبط":"<span>●</span> شروع ضبط";
}
function startRecognitionSession(runId){
 if(!recording||runId!==recognitionRunId||recognition)return;
 const C=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!C){hint.textContent="این مرورگر از تشخیص گفتار پشتیبانی نمی‌کند. از Chrome یا Edge به‌روز استفاده کن.";stopRecording();return}
 const r=new C();
 recognition=r;
 r.lang=$("#language").value;
 r.continuous=true;
 r.interimResults=true;
 r.onstart=()=>{
  if(runId!==recognitionRunId)return;
  updateRecordingUI(true);
  $("#editorState").textContent="در حال دریافت گفتار…";
  hint.textContent="در حال گوش دادن… اگر مرورگر اتصال را قطع کند، ضبط خودکار ادامه پیدا می‌کند.";
 };
 r.onresult=e=>{
  if(runId!==recognitionRunId)return;
  let finalText="",interim="";
  for(let i=e.resultIndex;i<e.results.length;i++){
   const part=e.results[i][0].transcript;
   if(e.results[i].isFinal)finalText+=part+" ";
   else interim+=part;
  }
  if(finalText){
   const existing=transcript.value.trimEnd();
   transcript.value=(existing?existing+" ":"")+finalText.trim()+" ";
   updateCount();
  }
  $("#editorState").textContent=interim?"در حال تشخیص: "+interim:"گفتار دریافت شد";
 };
 r.onerror=e=>{
  if(runId!==recognitionRunId)return;
  const fatal=["not-allowed","service-not-allowed","audio-capture"].includes(e.error);
  if(fatal){
   recording=false;
   recognitionRunId++;
   if(recognitionRestartTimer){clearTimeout(recognitionRestartTimer);recognitionRestartTimer=null}
   updateRecordingUI(false);
   hint.textContent=e.error==="audio-capture"?"میکروفون در دسترس نیست یا توسط برنامه دیگری استفاده می‌شود.": "دسترسی میکروفون داده نشد؛ مجوز میکروفون مرورگر را بررسی کن.";
   $("#editorState").textContent="ضبط متوقف شد؛ متن دریافت‌شده حفظ شده است.";
  }else{
   hint.textContent="ارتباط تشخیص گفتار موقتاً قطع شد؛ تلاش برای ادامه ضبط…";
  }
 };
 r.onend=()=>{
  if(recognition===r)recognition=null;
  if(!recording||runId!==recognitionRunId)return;
  hint.textContent="اتصال گفتار قطع شد؛ در حال وصل مجدد…";
  if(recognitionRestartTimer)clearTimeout(recognitionRestartTimer);
  recognitionRestartTimer=setTimeout(()=>{
   recognitionRestartTimer=null;
   startRecognitionSession(runId);
  },650);
 };
 try{r.start()}catch(error){
  if(recognition===r)recognition=null;
  if(recording&&runId===recognitionRunId){
   hint.textContent="شروع دوباره تشخیص ممکن نشد؛ تلاش مجدد…";
   if(recognitionRestartTimer)clearTimeout(recognitionRestartTimer);
   recognitionRestartTimer=setTimeout(()=>{recognitionRestartTimer=null;startRecognitionSession(runId)},1000);
  }
 }
}
function stopRecording(){
 recording=false;
 recognitionRunId++;
 if(recognitionRestartTimer){clearTimeout(recognitionRestartTimer);recognitionRestartTimer=null}
 updateRecordingUI(false);
 $("#editorState").textContent="ضبط متوقف شد؛ متن دریافت‌شده حفظ شد.";
 const r=recognition;
 recognition=null;
 if(r){r.onend=null;r.onerror=null;try{r.stop()}catch(e){}}
}
recordBtn.addEventListener("click",()=>{
 if(recording){stopRecording();return}
 if(!currentUser){showAuth("برای ضبط صدای خودت هم باید اول با گوگل وارد حساب شوی.");return}
 if(!window.isSecureContext){hint.textContent="برای استفاده از میکروفون، سایت باید روی HTTPS یا localhost اجرا شود.";return}
 if(!(window.SpeechRecognition||window.webkitSpeechRecognition)){hint.textContent="این مرورگر از تشخیص گفتار پشتیبانی نمی‌کند. از Chrome یا Edge به‌روز استفاده کن.";return}
 recording=true;
 recognitionRunId++;
 updateRecordingUI(true);
 startRecognitionSession(recognitionRunId);
});
$("#language").addEventListener("change",()=>{if(recording)stopRecording()});
$("#copyBtn").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(transcript.value);$("#copyBtn").textContent="کپی شد ✓";setTimeout(()=>$("#copyBtn").textContent="کپی متن",1400)}catch(e){transcript.select();document.execCommand("copy")}});
let historyItems=[];
const selectedHistoryIds=new Set();
function updateHistorySelection(){
 const count=selectedHistoryIds.size;
 $("#historySelectionInfo").textContent=count?fa(count)+" نوشته انتخاب شده":"برای ترکیب، چند نوشته را انتخاب کن.";
 $("#mergeHistory").disabled=count<2;
}
async function deleteHistoryItem(id,button){
 if(!currentUser)return;
 if(!confirm("این نوشته برای همیشه از تاریخچه حساب حذف شود؟"))return;
 button.disabled=true;
 const {error}=await supabaseClient.from("transcription_history").delete().eq("id",id).eq("user_id",currentUser.id);
 if(error){button.disabled=false;alert("حذف نوشته انجام نشد: "+error.message);return}
 selectedHistoryIds.delete(id);
 await loadHistory();
}
async function loadHistory(){
 const list=$("#historyList");
 list.innerHTML="";
 selectedHistoryIds.clear();
 updateHistorySelection();
 if(!currentUser){list.innerHTML='<div class="empty">برای دیدن تاریخچه، وارد حساب گوگل شو.</div>';return}
 list.innerHTML='<div class="empty">در حال دریافت تاریخچه…</div>';
 const {data,error}=await supabaseClient.from("transcription_history").select("id,transcript,created_at").order("created_at",{ascending:false}).limit(50);
 list.innerHTML="";
 if(error){list.innerHTML='<div class="empty">دریافت تاریخچه ناموفق بود. دوباره صفحه را تازه‌سازی کن.</div>';console.error("History load error:",error);return}
 historyItems=data||[];
 if(!historyItems.length){list.innerHTML='<div class="empty">هنوز متنی در حساب تو ذخیره نشده است.</div>';return}
 historyItems.forEach(item=>{
  const el=document.createElement("article");el.className="history-item";
  const top=document.createElement("div");top.className="history-item-top";
  const checkLabel=document.createElement("label");checkLabel.className="history-select";
  const check=document.createElement("input");check.type="checkbox";check.checked=false;check.setAttribute("aria-label","انتخاب نوشته برای ترکیب");
  check.addEventListener("click",e=>e.stopPropagation());
  check.addEventListener("change",()=>{if(check.checked)selectedHistoryIds.add(item.id);else selectedHistoryIds.delete(item.id);updateHistorySelection()});
  checkLabel.append(check,document.createTextNode(" انتخاب"));
  const del=document.createElement("button");del.type="button";del.className="history-delete";del.textContent="حذف";
  del.addEventListener("click",e=>{e.stopPropagation();deleteHistoryItem(item.id,del)});
  top.append(checkLabel,del);
  const p=document.createElement("p");p.textContent=item.transcript;
  const sm=document.createElement("small");sm.textContent=new Date(item.created_at).toLocaleString("fa-IR");
  el.append(top,p,sm);
  el.addEventListener("click",e=>{if(e.target.closest("button,label,input"))return;transcript.value=item.transcript;updateCount();window.scrollTo({top:0,behavior:"smooth"})});
  list.append(el);
 });
}
$("#mergeHistory").addEventListener("click",async()=>{
 if(!currentUser||selectedHistoryIds.size<2)return;
 const chosen=historyItems.filter(item=>selectedHistoryIds.has(item.id)).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
 const mergedText=chosen.map(item=>item.transcript.trim()).filter(Boolean).join("\n\nــــــــــــــــــــــــــــــــــــ\n\n");
 if(!mergedText)return;
 const btn=$("#mergeHistory");btn.disabled=true;btn.textContent="در حال ترکیب…";
 try{
  const {error}=await supabaseClient.from("transcription_history").insert({transcript:mergedText});
  if(error)throw error;
  await loadHistory();
  transcript.value=mergedText;updateCount();
  $("#editorState").textContent="نوشته‌های انتخاب‌شده ترکیب و به‌عنوان تاریخچه جدید ذخیره شدند.";
  window.scrollTo({top:0,behavior:"smooth"});
 }catch(error){alert("ترکیب نوشته‌ها انجام نشد: "+error.message);updateHistorySelection()}
 finally{btn.textContent="ترکیب نوشته‌های انتخاب‌شده";updateHistorySelection()}
});
$("#saveBtn").addEventListener("click",async()=>{const text=transcript.value.trim();if(!text){$("#editorState").textContent="ابتدا متنی وارد کن.";return}if(!currentUser){showAuth("برای ذخیره تاریخچه، ابتدا با حساب گوگل وارد شو.");return}$("#saveBtn").disabled=true;try{const {error}=await supabaseClient.from("transcription_history").insert({transcript:text});if(error)throw error;await loadHistory();$("#editorState").textContent="در حساب گوگل ذخیره شد ✓"}catch(error){$("#editorState").textContent="ذخیره انجام نشد: "+error.message;console.error("History save error:",error)}finally{$("#saveBtn").disabled=false}});
$("#clearHistory").addEventListener("click",async()=>{if(!currentUser){showAuth("برای مدیریت تاریخچه ابتدا وارد حساب شو.");return}if(!confirm("همه نوشته‌های ذخیره‌شده در حساب گوگل پاک شوند؟"))return;const {error}=await supabaseClient.from("transcription_history").delete().eq("user_id",currentUser.id);if(error){alert("پاک‌کردن تاریخچه انجام نشد: "+error.message);return}await loadHistory()});
$("#audioFile").addEventListener("change",e=>{selectedFile=e.target.files[0]||null;const player=$("#audioPlayer"),info=$("#fileInfo"),btn=$("#transcribeBtn");if(!selectedFile){player.hidden=true;info.hidden=true;btn.disabled=true;return}if(!selectedFile.type.startsWith("audio/")){setTranscribeStatus("این فایل صوتی معتبر نیست.","error");selectedFile=null;btn.disabled=true;return}player.src=URL.createObjectURL(selectedFile);player.hidden=false;info.hidden=false;info.textContent=selectedFile.name+" · "+fa((selectedFile.size/1024/1024).toFixed(1))+" مگابایت";btn.disabled=false;setTranscribeStatus("فایل آماده تبدیل است.");hint.textContent="فایل انتخاب شد؛ برای شروع روی «تبدیل فایل به متن» بزن."});
function decodeAudio(file){return new Promise(async(resolve,reject)=>{let context;try{const bytes=await file.arrayBuffer();context=new (window.AudioContext||window.webkitAudioContext)();const decoded=await context.decodeAudioData(bytes);const rate=16000;const offline=new OfflineAudioContext(1,Math.ceil(decoded.duration*rate),rate);const source=offline.createBufferSource();source.buffer=decoded;source.connect(offline.destination);source.start(0);const rendered=await offline.startRendering();const samples=rendered.getChannelData(0).slice();await context.close();resolve(samples)}catch(error){if(context)try{await context.close()}catch(e){}reject(error)}})}
function getWorker(){if(worker)return worker;worker=new Worker("./transcriber.worker.js",{type:"module"});worker.onmessage=e=>{const d=e.data||{};if(d.type==="progress"){const p=d.progress||{};const percent=typeof p.progress==="number"?Math.round(p.progress):null;setTranscribeStatus(percent!==null?"در حال دریافت موتور تشخیص گفتار… "+fa(percent)+"٪":"در حال آماده‌سازی موتور تشخیص گفتار…")}else if(d.type==="status"){setTranscribeStatus(d.message)}else if(d.type==="result"){workerBusy=false;$("#transcribeBtn").disabled=!selectedFile;$("#transcribeBtn").textContent="تبدیل فایل به متن";transcript.value=(transcript.value.trim()+" "+d.text).trim();updateCount();$("#editorState").textContent="فایل صوتی به متن تبدیل شد ✓";setTranscribeStatus("تبدیل با موفقیت انجام شد.","success")}else if(d.type==="error"){workerBusy=false;$("#transcribeBtn").disabled=!selectedFile;$("#transcribeBtn").textContent="تلاش دوباره برای تبدیل";setTranscribeStatus("خطا: "+d.message,"error")}};worker.onerror=e=>{workerBusy=false;$("#transcribeBtn").disabled=!selectedFile;$("#transcribeBtn").textContent="تلاش دوباره برای تبدیل";setTranscribeStatus("خطا در راه‌اندازی موتور تشخیص. صفحه را تازه‌سازی کن و دوباره امتحان کن.","error")};return worker}
$("#transcribeBtn").addEventListener("click",async()=>{if(!selectedFile||workerBusy)return;if(!currentUser){authResumeRequested=true;showAuth();return;}if(!window.isSecureContext){setTranscribeStatus("برای پردازش فایل، سایت باید روی HTTPS اجرا شود.","error");return}workerBusy=true;$("#transcribeBtn").disabled=true;$("#transcribeBtn").textContent="در حال تبدیل…";setTranscribeStatus("در حال خواندن فایل صوتی…");try{const audio=await decodeAudio(selectedFile);getWorker().postMessage({audio,language:$("#language").value},[audio.buffer])}catch(error){workerBusy=false;$("#transcribeBtn").disabled=false;$("#transcribeBtn").textContent="تلاش دوباره برای تبدیل";setTranscribeStatus("خواندن فایل ممکن نشد؛ فرمت صوتی دیگری امتحان کن. "+error.message,"error")}});
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("#installBtn").hidden=false});
$("#installBtn").addEventListener("click",async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("#installBtn").hidden=true});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
loadHistory();updateCount();