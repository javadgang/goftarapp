const $=s=>document.querySelector(s);
const transcript=$("#transcript"), recordBtn=$("#recordBtn"), hint=$("#recordHint");
let recognition=null, mode="online", recording=false, deferredPrompt=null;
const storageKey="goftarnegar-history-v1";
const fa=n=>String(n).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[d]);
function updateCount(){const t=transcript.value.trim();$("#wordCount").textContent=fa(t?t.split(/\s+/).length:0)+" واژه"}
transcript.addEventListener("input",updateCount);
document.querySelectorAll(".mode").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".mode").forEach(x=>x.classList.remove("active"));b.classList.add("active");mode=b.dataset.mode;hint.textContent=mode==="offline"?"حالت آفلاین فقط در مرورگرها و دستگاه‌های سازگار در دسترس است.":"برای تشخیص گفتار از قابلیت مرورگر استفاده می‌شود."}));
function getRecognition(){const C=window.SpeechRecognition||window.webkitSpeechRecognition;if(!C)return null;const r=new C();r.lang=$("#language").value;r.continuous=true;r.interimResults=true;
 if(mode==="offline"){try{r.processLocally=true}catch(e){}}
 r.onstart=()=>{recording=true;recordBtn.classList.add("recording");recordBtn.innerHTML="<span>■</span> توقف ضبط";$("#editorState").textContent="در حال دریافت گفتار…";hint.textContent=mode==="offline"?"درخواست تشخیص آفلاین؛ پشتیبانی به مرورگر بستگی دارد.":"در حال گوش دادن…"};
 r.onresult=e=>{let final="",interim="";for(let i=e.resultIndex;i<e.results.length;i++){const part=e.results[i][0].transcript;if(e.results[i].isFinal)final+=part+" ";else interim+=part}if(final)transcript.value=(transcript.value+" "+final).trim()+" ";$("#editorState").textContent=interim?"در حال تشخیص: "+interim:"گفتار دریافت شد";updateCount()};
 r.onerror=e=>{hint.textContent=e.error==="not-allowed"?"دسترسی میکروفون داده نشد.":"خطا در تشخیص گفتار: "+e.error;stopRecording()};
 r.onend=()=>{if(recording){try{recognition.start()}catch(e){stopRecording()}}};
 return r}
function stopRecording(){recording=false;recordBtn.classList.remove("recording");recordBtn.innerHTML="<span>●</span> شروع ضبط";$("#editorState").textContent="ضبط متوقف شد";if(recognition){const r=recognition;recognition=null;r.onend=null;try{r.stop()}catch(e){}}}
recordBtn.addEventListener("click",()=>{if(recording){stopRecording();return}if(!window.isSecureContext){hint.textContent="برای استفاده از میکروفون، سایت باید روی HTTPS یا localhost اجرا شود.";return}recognition=getRecognition();if(!recognition){hint.textContent="این مرورگر از تشخیص گفتار پشتیبانی نمی‌کند. از Chrome یا Edge به‌روز استفاده کن.";return}try{recognition.start()}catch(e){hint.textContent="شروع ضبط ممکن نشد: "+e.message}});
$("#language").addEventListener("change",()=>{if(recording)stopRecording()});
$("#copyBtn").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(transcript.value);$("#copyBtn").textContent="کپی شد ✓";setTimeout(()=>$("#copyBtn").textContent="کپی متن",1400)}catch(e){transcript.select();document.execCommand("copy")}});
function loadHistory(){let items=[];try{items=JSON.parse(localStorage.getItem(storageKey)||"[]")}catch(e){}const list=$("#historyList");list.innerHTML="";if(!items.length){list.innerHTML='<div class="empty">هنوز متنی ذخیره نکرده‌ای.</div>';return}items.slice().reverse().forEach((item,idx)=>{const el=document.createElement("article");el.className="history-item";const p=document.createElement("p");p.textContent=item.text;const sm=document.createElement("small");sm.textContent=item.date;el.append(p,sm);el.addEventListener("click",()=>{transcript.value=item.text;updateCount();window.scrollTo({top:0,behavior:"smooth"})});list.append(el)})}
$("#saveBtn").addEventListener("click",()=>{const text=transcript.value.trim();if(!text){$("#editorState").textContent="ابتدا متنی وارد کن.";return}let items=JSON.parse(localStorage.getItem(storageKey)||"[]");items.push({text,date:new Date().toLocaleString("fa-IR")});localStorage.setItem(storageKey,JSON.stringify(items.slice(-50)));loadHistory();$("#editorState").textContent="ذخیره شد ✓"});
$("#clearHistory").addEventListener("click",()=>{if(confirm("همه نوشته‌های ذخیره‌شده پاک شوند؟")){localStorage.removeItem(storageKey);loadHistory()}});
$("#audioFile").addEventListener("change",e=>{const f=e.target.files[0];if(!f)return;const player=$("#audioPlayer");player.src=URL.createObjectURL(f);player.hidden=false;hint.textContent="فایل انتخاب شد: "+f.name+" — در نسخه فعلی می‌توانی آن را پخش کنی؛ پیاده‌سازی خودکار فایل در مرحله بعد اضافه می‌شود."});
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("#installBtn").hidden=false});
$("#installBtn").addEventListener("click",async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("#installBtn").hidden=true});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
loadHistory();updateCount();