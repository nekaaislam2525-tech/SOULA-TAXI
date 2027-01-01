const supabaseSdk=window.supabase;
if(!supabaseSdk||typeof supabaseSdk.createClient!=="function"){
 const warning=document.createElement("div");warning.dir="rtl";warning.style.cssText="position:fixed;z-index:99999;inset:12px 12px auto;padding:16px;border-radius:14px;background:#fff1f1;color:#8d2020;font:700 14px/1.8 sans-serif;text-align:center";warning.textContent="تعذر تشغيل خدمات التطبيق. أغلق التطبيق وافتحه مجدداً، وإذا تكرر الخطأ حدّث ISLAM DRIVE.";
 document.body.appendChild(warning);
 throw new Error("Supabase local SDK is unavailable");
}
const supabaseClient=supabaseSdk.createClient("https://rvwasrkvjtnikpaxkumv.supabase.co","sb_publishable_Q0Ca_FTiJsgQRqtwb9KsUQ_xCCpYRzm",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const toast=$("#toast"), auth=$("#auth-dialog"), rideDialog=$("#ride-dialog");
let user=null,profile=null,driver=null,vehicle="standard",payment="cash",pricingMode="negotiable",poll=null,watch=null,activeRide=null,activeRequestId=null,offerPoll=null,historyPoll=null,adminOverviewTimer=null,lastAlertedRideRequestId=null,driverRequestsInitialized=false;
/* map state is initialized above before asynchronous auth callbacks */
/* live ride map state is initialized above before asynchronous auth callbacks */
const payNames={cash:"نقدًا للسائق",baridimob:"بريدي موب",card:"بطاقة بنكية",wallet:"محفظة إلكترونية"};
const carNames={standard:"سولا عادي",comfort:"سولا كومفورت",family:"سولا عائلية"};
function showSoulaDialog(dialog){if(typeof dialog.showModal==="function"){dialog.showModal();return;}dialog.setAttribute("open","");dialog.classList.add("soula-dialog-fallback");document.body.classList.add("soula-dialog-open");}
function closeSoulaDialog(dialog){if(typeof dialog.close==="function"&&dialog.open){dialog.close();}else{dialog.removeAttribute("open");}dialog.classList.remove("soula-dialog-fallback");document.body.classList.remove("soula-dialog-open");}
function notify(s){toast.textContent=s;toast.classList.add("show");clearTimeout(window._soulaToast);window._soulaToast=setTimeout(()=>toast.classList.remove("show"),3800)}
function panel(v){$$(".role-button").forEach(b=>b.classList.toggle("active",b.dataset.view===v));$$(".view-panel").forEach(p=>{p.hidden=p.dataset.panel!==v;p.classList.toggle("active",p.dataset.panel===v)});window.scrollTo({top:0,behavior:"smooth"})}
function authMode(v){$$("[data-auth-mode]").forEach(b=>b.classList.toggle("active",b.dataset.authMode===v));$("#login-form").hidden=v!=="login";$("#signup-form").hidden=v!=="signup";$("#auth-title").textContent=v==="login"?"مرحبًا بعودتك":"أنشئ حسابك"}
function openAuth(v="login"){
 if(user){
  $("#login-form").hidden=true;$("#signup-form").hidden=true;$(".auth-tabs").hidden=true;
  $("#driver-application-form").hidden=profile?.account_role==="driver"||!!driver;
 }else authMode(v);
 if(!auth.hasAttribute("open"))showSoulaDialog(auth);
}
function updateAccountUI(){
 const name=profile?.full_name||user?.email||"تسجيل الدخول";
 $("#profile-button .profile-name").textContent=name;$("#profile-button .avatar").textContent=name.charAt(0)||"؟";
 $("#auth-account-state").hidden=!user;$("#logout-button").hidden=!user;$("#backup-export").hidden=!user;
 $("#login-form").hidden=!!user;$("#signup-form").hidden=!!user;$(".auth-tabs").hidden=!!user;
 $("#driver-application-form").hidden=!user||profile?.account_role==="driver"||!!driver;
 if(user)$("#auth-account-state").textContent=profile?.account_status==="pending"?"حسابك بانتظار التحقق من البريد أو استكمال البيانات.":profile?.account_role==="driver"?"حساب سائق معتمد. يمكنك استقبال الرحلات.":driver?"طلب السائق قيد مراجعة الإدارة.":"حساب الراكب مفعل. يلزم اعتماد وثيقة الهوية قبل أول رحلة.";
 const admin=$('.role-button[data-view="admin"]'), drv=$('.role-button[data-view="driver"]');
 admin.hidden=profile?.account_role!=="admin";drv.hidden=profile?.account_role!=="driver"&&!driver;
}
async function refreshAccount(session){
 user=session?.user||null;
 $(".app-shell").hidden=!user;
 if(!user){if(historyPoll)clearInterval(historyPoll);historyPoll=null;if(liveRidePoll)clearInterval(liveRidePoll);liveRidePoll=null;setAccountAlert(null,null,null);if(!auth.open)openAuth("login");await setPresence(false);updateAccountUI();panel("rider");stopTracking();stopOfferPolling();return;}profile=null;driver=null;activeRide=null;
 const activation=await supabaseClient.rpc("activate_soula_customer_account");
 if(activation.error)console.warn("Customer auto activation:",activation.error.message);
 const p=await supabaseClient.from("profiles").select("id,full_name,phone,account_role,account_status,preferred_language").eq("id",user.id).maybeSingle();
 if(p.error){notify("تعذر تحميل الحساب: "+p.error.message);return}
 profile=p.data;
 if(!profile){updateAccountUI();notify("تم تسجيل الدخول، لكن لم يتم العثور على ملف الحساب. تواصل مع الإدارة.");return}
 if(profile.account_status==="suspended"){notify("تم تعليق الحساب. تواصل مع الإدارة.");await supabaseClient.auth.signOut();user=null;profile=null;updateAccountUI();$(".app-shell").hidden=true;return;}
 const d=await supabaseClient.from("driver_profiles").select("user_id,verification_status,is_online,is_available,rating,completed_trips").eq("user_id",user.id).maybeSingle();
 driver=d.data;updateAccountUI();await setPresence(profile.account_status==="active");setTimeout(initRouteMap,250);
 await loadAdBanner();
 if(profile.account_role==="admin"){panel("admin");await loadAdminTools()}else if(profile.account_role==="driver"){panel("driver");await loadDriver();await ensureIdentityWidget()}else{panel("rider");await ensureIdentityWidget();await loadCustomerHistory();await loadCustomerLiveRide();if(historyPoll)clearInterval(historyPoll);historyPoll=setInterval(async()=>{await loadCustomerHistory();await loadCustomerLiveRide()},12000)}
}

let adRefreshTimer=null;
if(!adRefreshTimer)adRefreshTimer=setInterval(()=>{if(user)loadAdBanner()},60000);
const APP_VERSION = "1.2.8";
function compareAppVersions(a,b){
 const aa=String(a).replace(/^v/i,"").split(".").map(Number),bb=String(b).replace(/^v/i,"").split(".").map(Number);
 for(let i=0;i<Math.max(aa.length,bb.length);i++){const x=aa[i]||0,y=bb[i]||0;if(x!==y)return x>y?1:-1;}
 return 0;
}
const appUpdateButton=$("#app-update-button");
appUpdateButton?.addEventListener("click",async()=>{
 if(appUpdateButton.disabled)return;
 const old=appUpdateButton.textContent;appUpdateButton.disabled=true;appUpdateButton.textContent="جارٍ التحقق…";
 try{
  const response=await fetch("https://api.github.com/repos/nekaaislam2525-tech/SOULA-TAXI/releases/latest",{headers:{Accept:"application/vnd.github+json"}});
  if(!response.ok)throw new Error("تعذر الوصول إلى معلومات آخر إصدار.");
  const release=await response.json(),remoteVersion=String(release.tag_name||"").replace(/^v/i,"");
  if(!remoteVersion)throw new Error("لم يتم العثور على رقم الإصدار.");
  if(compareAppVersions(remoteVersion,APP_VERSION)<=0){notify("تطبيقك محدث بالفعل — الإصدار "+APP_VERSION);return;}
  const asset=(release.assets||[]).find(x=>x.name==="SOULA-TAXI-PRO-"+remoteVersion+".apk");
  if(!asset?.browser_download_url)throw new Error("ملف APK للإصدار الجديد غير متوفر بعد.");
  const ok=confirm("يتوفر تحديث ISLAM DRIVE "+remoteVersion+". هل تريد تنزيله وتثبيته؟\nسيطلب Android تأكيد التثبيت، ولن تُحذف بياناتك.");
  if(!ok)return;
  if(window.SoulaNative?.downloadAndInstall){window.SoulaNative.downloadAndInstall(asset.browser_download_url);notify("بدأ تجهيز التحديث. اتبع نافذة Android عند ظهورها.");}
  else{window.open(asset.browser_download_url,"_blank","noopener");}
 }catch(e){notify(e.message||"تعذر التحقق من التحديث.");}
 finally{appUpdateButton.disabled=false;appUpdateButton.textContent=old;}
});
supabaseClient.auth.onAuthStateChange((_e,s)=>setTimeout(()=>refreshAccount(s),0));
supabaseClient.auth.getSession().then(({data})=>refreshAccount(data.session));
$("#profile-button").addEventListener("click",()=>{openAuth();if(user&&profile?.account_role!=="admin")ensureIdentityWidget();});
$("#backup-export").addEventListener("click",async()=>{if(!user)return;try{const [p,r,t]=await Promise.all([supabaseClient.from("profiles").select("id,full_name,phone,created_at").eq("id",user.id).maybeSingle(),supabaseClient.from("ride_requests").select("*").eq("customer_id",user.id).order("created_at",{ascending:false}),supabaseClient.from("rides").select("id,status,created_at,ride_requests(*)").eq("customer_id",user.id).order("created_at",{ascending:false})]);if(p.error||r.error||t.error)throw p.error||r.error||t.error;const blob=new Blob([JSON.stringify({exported_at:new Date().toISOString(),profile:p.data,ride_requests:r.data||[],rides:t.data||[]},null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="soula-taxi-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();URL.revokeObjectURL(url);notify("تم تجهيز نسخة بياناتك ورحلاتك.")}catch(e){notify("تعذر إنشاء النسخة الاحتياطية: "+e.message)}});
$$("[data-auth-mode]").forEach(b=>b.addEventListener("click",()=>authMode(b.dataset.authMode)));
auth.addEventListener("click",e=>{if(e.target===auth&&user)closeSoulaDialog(auth)});
$$("[data-close-auth]").forEach(b=>b.addEventListener("click",()=>{if(user)closeSoulaDialog(auth);else notify("سجّل الدخول أو أنشئ حساباً للمتابعة.")}));
const accountTypeSelect=$('select[name="account_type"]');
const driverSignupFields=$("#driver-signup-fields");
function syncDriverSignupFields(){
 const isDriver=accountTypeSelect.value==="driver";
 driverSignupFields.hidden=!isDriver;
 const requiredNames=["license_number","make","model","plate_number"];
 driverSignupFields.querySelectorAll("input").forEach(input=>{input.required=isDriver&&requiredNames.includes(input.name)});
}
accountTypeSelect.addEventListener("change",syncDriverSignupFields);
syncDriverSignupFields();
$$(".role-button").forEach(b=>b.addEventListener("click",()=>{
 const v=b.dataset.view;if(!user)return openAuth();if(v==="admin"&&profile?.account_role!=="admin")return notify("هذه الصفحة للإدارة فقط.");
 if(v==="driver"&&profile?.account_role!=="driver")return notify(driver?"طلب السائق قيد المراجعة.":"قدّم طلب انضمام من نموذج الحساب الجديد.");
 panel(v);if(v==="driver")loadDriver();
}));
$("#login-form").addEventListener("submit",async e=>{
 e.preventDefault();
 const f=e.currentTarget,b=f.querySelector('[type="submit"]'),original=b.textContent;
 if(b.disabled)return;
 b.disabled=true;b.textContent="جارٍ التحقق من الحساب…";
 try{
  const v=Object.fromEntries(new FormData(f));
  v.vehicle_photos=f.elements.vehicle_photos?.files||[];
  if(!v.email?.trim()||!v.password)throw new Error("أدخل البريد الإلكتروني وكلمة المرور.");
  const {data,error}=await supabaseClient.auth.signInWithPassword({email:v.email.trim().toLowerCase(),password:v.password});
  if(error)throw error;
  if(!data.session)throw new Error("لم يتم إنشاء جلسة دخول. تحقق من تأكيد البريد الإلكتروني.");
  await refreshAccount(data.session);
  if(profile?.account_role!=="admin" && profile){await ensureIdentityWidget();}
  closeSoulaDialog(auth);notify("تم تسجيل الدخول بنجاح. مرحبًا بك في ISLAM DRIVE.");
 }catch(err){
  const msg=err?.message||"تعذر الاتصال بخدمة تسجيل الدخول.";
  notify(msg.includes("email_not_confirmed")||msg.includes("Email not confirmed")?"حسابك موجود، لكن البريد الإلكتروني لم يُؤكَّد بعد. اضغط «إعادة إرسال رسالة تأكيد البريد» ثم افتح أحدث رسالة مرة واحدة.":msg.includes("Invalid login credentials")?"البريد الإلكتروني أو كلمة المرور غير صحيحة.":msg.includes("Failed to fetch")?"تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة.":"تعذر الدخول: "+msg);
 }finally{b.disabled=false;b.textContent=original;}
});
$("#resend-confirmation").addEventListener("click",async()=>{
 const email=$("#login-form").elements.email.value.trim().toLowerCase();
 if(!email)return notify("اكتب بريدك الإلكتروني في خانة تسجيل الدخول أولاً.");
 const b=$("#resend-confirmation");if(b.disabled)return;
 b.disabled=true;const old=b.textContent;b.textContent="جارٍ إرسال الرسالة…";
 try{
  const {error}=await supabaseClient.auth.resend({type:"signup",email});
  if(error)throw error;
  notify("تم طلب رسالة تأكيد جديدة. افتح أحدث رسالة في بريدك واضغط الرابط مرة واحدة فقط.");
 }catch(err){notify("تعذر إرسال رسالة التأكيد: "+(err?.message||"حاول لاحقًا."));}
 finally{b.disabled=false;b.textContent=old;}
});
$("#signup-form").addEventListener("submit",async e=>{
 e.preventDefault();
 const f=e.currentTarget;if(!f.reportValidity())return;
 const b=f.querySelector('[type="submit"]'),original=b.textContent;
 if(b.disabled)return;b.disabled=true;b.textContent="جارٍ إنشاء الحساب…";
 try{
  const v=Object.fromEntries(new FormData(f));
  v.identity_document=f.elements.identity_document?.files?.[0]||null;
  v.vehicle_photos=f.elements.vehicle_photos?.files||[];
  const {data,error}=await supabaseClient.auth.signUp({email:v.email.trim().toLowerCase(),password:v.password,options:{data:{full_name:v.full_name.trim(),phone:v.phone.trim(),preferred_language:"ar",account_type:v.account_type||"customer"}}});
  if(error)throw error;
  if(!data.user)throw new Error("لم يصل رد من خدمة إنشاء الحساب.");
  if(!data.session){notify("تم إرسال طلب إنشاء الحساب. افتح رسالة التأكيد في بريدك ثم ارجع لتسجيل الدخول.");authMode("login");return;}
  await refreshAccount(data.session);
  const identityError=await uploadIdentityDocument(v.identity_document,v.document_type||"national_id");if(identityError)throw new Error(identityError);
  if(v.account_type==="driver"){const err=await applyDriver(v);if(err)notify(err);else notify("تم إنشاء الحساب وإرسال طلب السائق للمراجعة.");}
  else notify("تم إنشاء حساب الراكب. تم تفعيل الحساب آلياً بعد تأكيد البريد والتحقق من البيانات، وتبقى وثيقة الهوية مطلوبة قبل أول رحلة.");
  await ensureIdentityWidget();
  closeSoulaDialog(auth);
 }catch(err){
  const msg=err?.message||"تعذر إنشاء الحساب.";
  notify(msg.includes("Failed to fetch")?"تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة.":"تعذر إنشاء الحساب: "+msg);
 }finally{b.disabled=false;b.textContent=original;}
});
async function uploadIdentityDocument(file,documentType){
 let uploadedPath=null;
 try{
  if(!user)return "يجب تسجيل الدخول أولاً.";
  if(!(file instanceof File)||!file.size)return "اختر صورة بطاقة التعريف أو رخصة السياقة أولاً.";
  if(file.size>5*1024*1024)return "حجم الصورة يجب ألا يتجاوز 5 ميغابايت.";
  if(!["national_id","driver_license"].includes(documentType))return "نوع الوثيقة غير صحيح.";
  const fileName=(file.name||"").toLowerCase();
  const extFromName=fileName.includes(".")?fileName.split(".").pop():"";
  const mimeByExt={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp"};
  const mime=["image/jpeg","image/png","image/webp"].includes((file.type||"").toLowerCase())?file.type.toLowerCase():mimeByExt[extFromName];
  if(!mime)return "صيغة الصورة غير مدعومة. اختر JPG أو PNG أو WebP من الهاتف.";
  const old=await supabaseClient.from("customer_identity_verifications").select("id,status").eq("user_id",user.id).maybeSingle();
  if(old.error)throw old.error;
  if(old.data?.status==="approved")return "تم اعتماد وثيقتك بالفعل.";
  if(old.data?.status==="pending")return "وثيقتك قيد المراجعة بالفعل. لا حاجة لإرسالها مرة أخرى.";
  const ext=mime==="image/png"?"png":mime==="image/webp"?"webp":"jpg";
  const path=user.id+"/"+Date.now()+"-"+Math.random().toString(36).slice(2)+"."+ext;
  const up=await supabaseClient.storage.from("soula-identity-documents").upload(path,file,{contentType:mime,cacheControl:"3600",upsert:false});
  if(up.error)throw up.error;
  uploadedPath=path;
  let saved;
  if(old.data?.status==="rejected"){
   saved=await supabaseClient.from("customer_identity_verifications").update({object_path:path,document_type:documentType,status:"pending",reviewed_at:null,reviewed_by:null,review_note:null,submitted_at:new Date().toISOString()}).eq("id",old.data.id).eq("status","rejected");
  }else{
   saved=await supabaseClient.from("customer_identity_verifications").insert({user_id:user.id,object_path:path,document_type:documentType,status:"pending"});
  }
  if(saved.error)throw saved.error;
  return null;
 }catch(error){
  if(uploadedPath){const cleanup=await supabaseClient.storage.from("soula-identity-documents").remove([uploadedPath]);if(cleanup.error)console.warn("Identity file cleanup:",cleanup.error.message);}
  console.error("Identity upload failed:",error);
  const message=error?.message||"خطأ غير معروف";
  return "تعذر إرسال الوثيقة: "+(message.includes("Bucket not found")?"مخزن الوثائق غير مهيأ. تواصل مع الإدارة.":message.includes("row-level security")?"صلاحية رفع الوثائق غير مفعّلة لهذا الحساب.":message);
 }
}
async function setPresence(online){
 if(!user)return;
 const r=await supabaseClient.from("user_presence").upsert({user_id:user.id,is_online:online,last_seen_at:new Date().toISOString(),updated_at:new Date().toISOString()},{onConflict:"user_id"});
 if(r.error)console.warn("Presence:",r.error.message);
}
let presenceTimer=setInterval(()=>{if(user)setPresence(true)},30000);
window.addEventListener("pagehide",()=>{if(user)setPresence(false)});
async function uploadPublicImages(files,bucket,maxFiles=5){
 const selected=Array.from(files||[]).filter(f=>f&&f.size>0);if(selected.length>maxFiles)throw new Error("يمكن رفع "+maxFiles+" صور كحد أقصى.");
 const paths=[];
 for(const file of selected){
  const ext=(file.name.split(".").pop()||"").toLowerCase(),map={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp"};
  const mime=["image/jpeg","image/png","image/webp"].includes((file.type||"").toLowerCase())?file.type.toLowerCase():map[ext];
  if(!mime)throw new Error("الصورة يجب أن تكون JPG أو PNG أو WEBP.");
  if(file.size>8*1024*1024)throw new Error("حجم كل صورة يجب ألا يتجاوز 8 ميغابايت.");
  const safeExt=mime==="image/png"?"png":mime==="image/webp"?"webp":"jpg";
  const objectPath=user.id+"/"+Date.now()+"-"+Math.random().toString(36).slice(2)+"."+safeExt;
  const up=await supabaseClient.storage.from(bucket).upload(objectPath,file,{upsert:false,contentType:mime,cacheControl:"3600"});
  if(up.error){if(paths.length)await supabaseClient.storage.from(bucket).remove(paths);throw up.error;}paths.push(objectPath);
 }
 return paths;
}
function publicImageUrl(bucket,path){return supabaseClient.storage.from(bucket).getPublicUrl(path).data.publicUrl;}
async function applyDriver(v){
 if(!v.license_number?.trim()||!v.make?.trim()||!v.model?.trim()||!v.plate_number?.trim())return "أكمل معلومات الرخصة والسيارة.";
 let photoPaths=[];try{photoPaths=await uploadPublicImages(v.vehicle_photos,"soula-vehicle-photos",5);}catch(e){return "تعذر رفع صور المركبة: "+e.message}
 const existing=await supabaseClient.from("driver_profiles").select("user_id").eq("user_id",user.id).maybeSingle();
 if(!existing.data){const r=await supabaseClient.from("driver_profiles").insert({user_id:user.id,license_number:v.license_number.trim(),license_expiry:v.license_expiry||null,national_id_last4:v.national_id_last4||null});if(r.error)return "تعذر حفظ طلب السائق: "+r.error.message}
 const existingVehicle=await supabaseClient.from("vehicles").select("id,photo_paths").eq("driver_id",user.id).maybeSingle();
 if(existingVehicle.error)return "تعذر قراءة بيانات المركبة: "+existingVehicle.error.message;
 const savedPhotoPaths=photoPaths.length?photoPaths:(existingVehicle.data?.photo_paths||[]);
 const payload={driver_id:user.id,make:v.make.trim(),model:v.model.trim(),color:v.color||null,plate_number:v.plate_number.trim(),seats:Number(v.seats||4),vehicle_year:v.vehicle_year?Number(v.vehicle_year):null,service_category:v.service_category||"car",truck_size:v.truck_size||null,payload_capacity_kg:v.payload_capacity_kg?Number(v.payload_capacity_kg):null,photo_paths:savedPhotoPaths};
 if(existingVehicle.data){const u=await supabaseClient.from("vehicles").update(payload).eq("id",existingVehicle.data.id).eq("verification_status","pending");if(u.error)return "حُفظ طلب السائق لكن تعذر تحديث المركبة: "+u.error.message}
 else{const r=await supabaseClient.from("vehicles").insert(payload);if(r.error)return "حُفظ طلب السائق لكن المركبة لم تحفظ: "+r.error.message}
 const d=await supabaseClient.from("driver_profiles").select("*").eq("user_id",user.id).maybeSingle();driver=d.data;updateAccountUI();return null;
}
$("#driver-application-form").addEventListener("submit",async e=>{e.preventDefault();if(!e.currentTarget.reportValidity())return;const b=e.currentTarget.querySelector("button");b.disabled=true;b.textContent="جارٍ إرسال الطلب…";const values=Object.fromEntries(new FormData(e.currentTarget));values.vehicle_photos=e.currentTarget.elements.vehicle_photos?.files||[];const identityError=await uploadIdentityDocument(values.identity_document,values.document_type||"driver_license");if(identityError){b.disabled=false;b.textContent="إرسال طلب السائق";return notify(identityError)}const err=await applyDriver(values);b.disabled=false;b.textContent="إرسال طلب السائق";if(err)return notify(err);notify("تم إرسال طلب السائق والمركبة للمراجعة.");await ensureIdentityWidget();});
$("#logout-button").addEventListener("click",async()=>{await setPresence(false);const r=await supabaseClient.auth.signOut();if(r.error)return notify(r.error.message);closeSoulaDialog(auth);await refreshAccount(null);notify("تم تسجيل الخروج.")});
$$(".vehicle-option").forEach(b=>b.addEventListener("click",()=>{vehicle=b.dataset.vehicle;$$(".vehicle-option").forEach(x=>{x.classList.toggle("selected",x===b);x.setAttribute("aria-pressed",String(x===b))});$("#fare").textContent="يحسب حسب المسافة"}));
$$(".payment-option").forEach(b=>b.addEventListener("click",()=>{payment=b.dataset.payment;$$(".payment-option").forEach(x=>{x.classList.toggle("selected",x===b);x.setAttribute("aria-pressed",String(x===b))})}));
$$(".pricing-option").forEach(b=>b.addEventListener("click",()=>{
 pricingMode=b.dataset.pricingMode;
 $$(".pricing-option").forEach(x=>{x.classList.toggle("selected",x===b);x.setAttribute("aria-pressed",String(x===b))});
 $("#offer-input").hidden=pricingMode!=="negotiable";
 $("#customer-offer").required=pricingMode==="negotiable";
}));
async function geocode(label){
 const u="https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=dz&q="+encodeURIComponent(label+", Algeria");
 const r=await fetch(u,{headers:{"Accept":"application/json","Accept-Language":"ar,fr"}});if(!r.ok)throw Error("تعذر البحث عن العنوان على الخريطة.");
 const rows=await r.json();if(!rows.length)throw Error("لم نعثر على العنوان. أضف البلدية والولاية أو حدّد موقعك بـ GPS.");
 return {lat:Number(rows[0].lat),lng:Number(rows[0].lon)};
}
async function pickupCoords(){const x=$("#pickup");if(x.dataset.lat&&x.dataset.lng)return{lat:Number(x.dataset.lat),lng:Number(x.dataset.lng)};return geocode(x.value.trim())}
async function destinationCoords(){const x=$("#destination");if(x.dataset.lat&&x.dataset.lng)return{lat:Number(x.dataset.lat),lng:Number(x.dataset.lng)};return geocode(x.value.trim())}
$("#pickup").addEventListener("input",e=>{delete e.target.dataset.lat;delete e.target.dataset.lng});
$("#destination").addEventListener("input",e=>{delete e.target.dataset.lat;delete e.target.dataset.lng});
$(".locate-button").addEventListener("click",()=>{
 if(!navigator.geolocation)return notify("GPS غير مدعوم في جهازك.");notify("جارٍ تحديد موقعك…");
 navigator.geolocation.getCurrentPosition(p=>{$("#pickup").value="موقعي الحالي";$("#pickup").dataset.lat=p.coords.latitude;$("#pickup").dataset.lng=p.coords.longitude;notify("تم تحديد موقع الانطلاق.")},e=>notify(e.code===1?"اسمح للتطبيق بالوصول إلى الموقع.":"تعذر تحديد الموقع. تحقق من GPS."),{enableHighAccuracy:true,timeout:15000,maximumAge:10000});
});
$("#ride-form").addEventListener("submit",async e=>{
 e.preventDefault();
 if(!e.currentTarget.reportValidity())return;
 if(!user)return openAuth();
 if(profile?.account_status!=="active")return notify("حسابك غير نشط. تواصل مع الإدارة.");
 const b=e.currentTarget.querySelector('[type="submit"]');
 b.disabled=true;
 b.textContent="جارٍ إرسال الطلب…";
 try{
  if(profile?.account_status!=="active")throw new Error("حسابك بانتظار موافقة الإدارة قبل طلب الرحلات.");
  const identity=await supabaseClient.from("customer_identity_verifications").select("status").eq("user_id",user.id).maybeSingle();
  if(identity.error)throw identity.error;
  if(identity.data?.status!=="approved")throw new Error(identity.data?.status==="pending"?"وثيقة الهوية قيد المراجعة. يمكنك طلب الرحلة بعد اعتمادها من الإدارة.":"يجب رفع بطاقة التعريف أو رخصة السياقة وإرسالها للمراجعة قبل أول طلب.");
  const pickup=await pickupCoords();
  const dest=await destinationCoords();
  let customerOffer=null;
  if(pricingMode==="negotiable"){
   customerOffer=Number($("#customer-offer").value);
   if(!Number.isFinite(customerOffer)||customerOffer<50||customerOffer>100000){
    throw new Error("أدخل سعراً صحيحاً بين 50 و100000 دج.");
   }
  }
  const payload={
   pickup_label:$("#pickup").value.trim(),
   pickup_lat:pickup.lat,
   pickup_lng:pickup.lng,
   destination_label:$("#destination").value.trim(),
   destination_lat:dest.lat,
   destination_lng:dest.lng,
   service_type:vehicle,
   pricing_mode:pricingMode,
   customer_offer_dzd:customerOffer,
   notes:"طريقة الدفع المفضلة: "+payNames[payment]
  };
  const r=await supabaseClient.from("ride_requests").insert(payload)
   .select("id,estimated_fare_dzd,estimated_distance_km,estimated_duration_min").single();
  if(r.error)throw r.error;
  $("#dialog-destination").textContent=$("#destination").value.trim();
  $("#dialog-fare").textContent=Number(customerOffer??r.data.estimated_fare_dzd??0).toLocaleString("ar-DZ")+" دج";
  $("#dialog-payment").textContent=payNames[payment];
  activeRequestId=r.data.id;
  $(".dialog-message").textContent=pricingMode==="negotiable"
   ?"تم نشر طلبك. انتظر عروض السائقين واختر السعر المناسب."
   :"تم تسجيل طلبك. نبحث عن سائق متاح قريب منك.";
  $("#offers-list").hidden=pricingMode!=="negotiable";
  $("#offers-list").innerHTML="";
  showSoulaDialog(rideDialog);
  if(pricingMode==="negotiable")startOfferPolling();
  notify("تم إرسال طلب الرحلة.");
 }catch(err){
  if((err.message||"").includes("Taxi fare settings are not configured yet")){
   notify("الحجز غير متاح حتى تضبط الإدارة تسعيرة الرحلات.");
  }else{
   notify(err.message||"تعذر إرسال الطلب.");
  }
 }finally{
  b.disabled=false;
  b.innerHTML='اطلب سيارة <span class="button-arrow">←</span>';
 }
});
$$("[data-close-dialog]").forEach(b=>b.addEventListener("click",()=>{closeSoulaDialog(rideDialog);stopOfferPolling()}));
rideDialog.addEventListener("click",e=>{if(e.target===rideDialog){closeSoulaDialog(rideDialog);stopOfferPolling()}});

function stopOfferPolling(){if(offerPoll)clearInterval(offerPoll);offerPoll=null}
async function startOfferPolling(){
 stopOfferPolling();await loadCustomerOffers();offerPoll=setInterval(loadCustomerOffers,8000);
}
async function loadCustomerOffers(){
 if(!activeRequestId)return;
 const r=await supabaseClient.from("ride_offers").select("id,driver_id,offered_fare_dzd,message,status,created_at").eq("request_id",activeRequestId).order("created_at",{ascending:false});
 if(r.error){notify("تعذر تحميل عروض السائقين: "+r.error.message);return}
 const host=$("#offers-list");if(!host)return;
 const offers=r.data||[];
 if(!offers.length){host.innerHTML='<p class="offers-empty">لم تصل عروض بعد. سنبحث تلقائياً كل عدة ثوانٍ.</p>';return}
 host.innerHTML='<h3>عروض السائقين</h3>'+offers.map(o=>'<div class="offer-row"><div><strong>'+Number(o.offered_fare_dzd).toLocaleString("ar-DZ")+' دج</strong><small>سائق معتمد · '+(o.status==="pending"?"بانتظار اختيارك":o.status==="accepted"?"تم قبول العرض":"غير متاح")+'</small></div>'+(o.status==="pending"?'<button type="button" class="offer-accept" data-offer-id="'+o.id+'">اختر هذا العرض</button>':'')+'</div>').join("");
 host.querySelectorAll("[data-offer-id]").forEach(b=>b.addEventListener("click",async()=>{
  b.disabled=true;const a=await supabaseClient.rpc("customer_accept_ride_offer",{p_offer_id:b.dataset.offerId});
  if(a.error){b.disabled=false;notify("تعذر قبول العرض: "+a.error.message);return}
  stopOfferPolling();host.innerHTML='<p class="offers-empty">تم قبول العرض! السائق سيبدأ بالتوجه إليك.</p>';notify("تم تأكيد الرحلة بالسعر المتفق عليه.");
 }));
}
function esc(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}


async function loadCustomerLiveRide(){
 const card=$("#live-ride-card");if(!card||!user||profile?.account_role!=="customer"||liveRideBusy)return;
 liveRideBusy=true;
 try{
  const q=await supabaseClient.from("rides").select("id,status,driver_id,final_fare_dzd,ride_requests(pickup_label,destination_label,pickup_lat,pickup_lng,destination_lat,destination_lng)")
   .eq("customer_id",user.id).in("status",["accepted","driver_arriving","in_progress"]).order("created_at",{ascending:false}).limit(1).maybeSingle();
  if(q.error){$("#live-ride-status").textContent="تعذر تحديث موقع الرحلة الآن.";card.hidden=false;return;}
  if(!q.data){card.hidden=true;return;}
  card.hidden=false;
  const ride=q.data,req=ride.ride_requests||{};
  const labels={accepted:"تم قبول طلبك — السائق يتجه إلى نقطة الانطلاق",driver_arriving:"السائق وصل إلى الطريق إليك",in_progress:"رحلتك جارية — نتمنى لك رحلة آمنة"};
  $("#live-ride-status").textContent=labels[ride.status]||"رحلتك نشطة";
  if(!window.L)return;
  if(!liveRideMap){
   liveRideMap=L.map("customer-live-map",{zoomControl:true,scrollWheelZoom:false}).setView([36.263,6.693],12);
   L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(liveRideMap);
  }
  const loc=await supabaseClient.from("driver_locations").select("latitude,longitude,heading,updated_at").eq("driver_id",ride.driver_id).maybeSingle();
  if(loc.error){$("#live-driver-updated").textContent="بانتظار إتاحة موقع السائق…";return;}
  if(loc.data){
   const p=loc.data,point=[Number(p.latitude),Number(p.longitude)];
   if(Number.isFinite(point[0])&&Number.isFinite(point[1])){
    if(!liveDriverMarker)liveDriverMarker=L.marker(point).addTo(liveRideMap).bindPopup("موقع السائق");
    else liveDriverMarker.setLatLng(point);
    const age=Math.max(0,Math.round((Date.now()-new Date(p.updated_at).getTime())/1000));
    $("#live-driver-updated").textContent=age<45?"تم تحديث الموقع الآن":age<180?"آخر تحديث منذ "+age+" ثانية":"الموقع لم يتحدث منذ "+Math.floor(age/60)+" دقيقة";
    if(Number.isFinite(Number(p.heading)))liveDriverMarker.setRotationAngle?.(Number(p.heading));
    const dest=[Number(req.destination_lat),Number(req.destination_lng)];
    if(Number.isFinite(dest[0])&&Number.isFinite(dest[1])&&Math.abs(dest[0])<=90&&Math.abs(dest[1])<=180){
     if(!liveDestinationMarker)liveDestinationMarker=L.circleMarker(dest,{radius:8,color:"#c58b32",fillColor:"#f2c36c",fillOpacity:.9}).addTo(liveRideMap).bindPopup("الوجهة");
     else liveDestinationMarker.setLatLng(dest);
     const bounds=L.latLngBounds([point,dest]);if(!liveRouteLine)liveRouteLine=L.polyline([point,dest],{color:"#0d7664",weight:4,dashArray:"7 7"}).addTo(liveRideMap);else liveRouteLine.setLatLngs([point,dest]);
     liveRideMap.fitBounds(bounds.pad(.22));
    }else liveRideMap.setView(point,15);
   }
  }else $("#live-driver-updated").textContent="السائق لم يرسل موقعه بعد.";
  $("#live-driver-distance").textContent=ride.final_fare_dzd?Number(ride.final_fare_dzd).toLocaleString("ar-DZ")+" دج":"";
  setTimeout(()=>liveRideMap?.invalidateSize(),120);
 }catch(e){console.warn("Live ride tracking:",e);$("#live-ride-status").textContent="تعذر تحديث بيانات التتبع."}
 finally{liveRideBusy=false}
}

async function loadCustomerHistory(){
 const host=$("#customer-ride-history");if(!host)return;
 if(!user){host.innerHTML='<p class="history-empty">سجّل الدخول لعرض رحلاتك.</p>';return;}
 host.innerHTML='<p class="history-empty">جارٍ تحميل الرحلات…</p>';
 const r=await supabaseClient.from("ride_requests")
  .select("id,pickup_label,destination_label,status,created_at,estimated_fare_dzd,customer_offer_dzd,rides(id,status,final_fare_dzd,completed_at,driver_id)")
  .eq("customer_id",user.id).order("created_at",{ascending:false}).limit(12);
 if(r.error){host.innerHTML='<p class="history-empty">تعذر تحميل الرحلات الآن. اضغط تحديث للمحاولة مجدداً.</p>';return;}
 const rows=r.data||[];
 if(!rows.length){host.innerHTML='<p class="history-empty">لا توجد رحلات بعد. عندما تطلب أول رحلة ستظهر هنا.</p>';return;}
 const rideIds=rows.map(x=>(Array.isArray(x.rides)?x.rides[0]:x.rides)?.id).filter(Boolean);
 const ratings=rideIds.length?await supabaseClient.from("ride_ratings").select("ride_id,score").eq("customer_id",user.id).in("ride_id",rideIds):{data:[],error:null};
 const rated=new Set((ratings.data||[]).map(x=>x.ride_id));
 const labels={requested:"تم استلام الطلب",searching:"نبحث عن سائق",matched:"تم العثور على سائق",accepted:"تم قبول الرحلة",driver_arriving:"السائق في الطريق إليك",in_progress:"الرحلة جارية",completed:"مكتملة",cancelled:"ملغاة",expired:"انتهت المهلة"};
 host.innerHTML=rows.map(x=>{
  const ride=Array.isArray(x.rides)?x.rides[0]:x.rides;
  const status=ride?.status||x.status||"requested";
  const fare=ride?.final_fare_dzd??x.customer_offer_dzd??x.estimated_fare_dzd;
  const date=new Date(x.created_at).toLocaleString("ar-DZ",{dateStyle:"medium",timeStyle:"short"});
  const rating=ride?.status==="completed"&&ride?.driver_id&&!rated.has(ride.id)?'<div class="ride-rating-form"><label>قيّم السائق <select data-rating-score="'+ride.id+'"><option value="5">5 — ممتاز</option><option value="4">4 — جيد جداً</option><option value="3">3 — جيد</option><option value="2">2 — مقبول</option><option value="1">1 — ضعيف</option></select></label><input data-rating-comment="'+ride.id+'" maxlength="300" placeholder="تعليق اختياري"><button type="button" data-submit-rating="'+ride.id+'">إرسال التقييم</button></div>':ride?.status==="completed"&&rated.has(ride.id)?'<small class="rating-done">شكراً! تم تسجيل تقييمك ('+Number((ratings.data||[]).find(z=>z.ride_id===ride.id)?.score||0)+'/5)</small>':"";
  const cancel=ride?.id&&["accepted","driver_arriving"].includes(ride.status)?'<button type="button" class="cancel-ride-button" data-cancel-ride="'+ride.id+'">إلغاء الرحلة</button>':"";
  return '<article class="history-row"><div class="history-route"><strong>'+esc(x.pickup_label)+'</strong><span>←</span><strong>'+esc(x.destination_label)+'</strong></div><div class="history-meta"><span class="history-status '+(status==="completed"?"is-done":status==="cancelled"||status==="expired"?"is-closed":"")+'">'+(labels[status]||"قيد المتابعة")+'</span><span>'+date+'</span><strong>'+(fare!==null&&fare!==undefined?Number(fare).toLocaleString("ar-DZ")+" دج":"السعر قيد التحديد")+'</strong></div>'+rating+cancel+'</article>';
 }).join("");
 host.querySelectorAll("[data-cancel-ride]").forEach(button=>button.addEventListener("click",async()=>{
  const reason=prompt("سبب إلغاء الرحلة (اختياري):")||"إلغاء من الراكب";
  if(!confirm("هل تريد إلغاء الرحلة فعلاً؟"))return;
  button.disabled=true;
  const cancelled=await supabaseClient.rpc("customer_cancel_ride",{p_ride_id:button.dataset.cancelRide,p_reason:reason});
  if(cancelled.error){button.disabled=false;return notify("تعذر إلغاء الرحلة: "+cancelled.error.message);}
  notify("تم إلغاء الرحلة وإبلاغ النظام.");await loadCustomerHistory();await loadCustomerLiveRide();
 }));
 host.querySelectorAll("[data-submit-rating]").forEach(button=>button.addEventListener("click",async()=>{
  const rideId=button.dataset.submitRating,rideRow=rows.map(x=>Array.isArray(x.rides)?x.rides[0]:x.rides).find(x=>x?.id===rideId);
  if(!rideRow?.driver_id)return notify("تعذر تحديد السائق لهذه الرحلة.");
  const score=Number(host.querySelector('[data-rating-score="'+rideId+'"]').value),comment=host.querySelector('[data-rating-comment="'+rideId+'"]').value.trim();
  button.disabled=true;
  const saved=await supabaseClient.from("ride_ratings").insert({ride_id:rideId,customer_id:user.id,driver_id:rideRow.driver_id,score,comment:comment||null});
  if(saved.error){button.disabled=false;return notify("تعذر حفظ التقييم: "+saved.error.message);}
  notify("شكراً لك، تم إرسال تقييمك للسائق.");await loadCustomerHistory();
 }));
}
$("#refresh-history")?.addEventListener("click",loadCustomerHistory);

async function loadDriverStats(){
 const host=$(".earnings-card");if(!host||!user)return;
 const [r,ratingRows]=await Promise.all([
  supabaseClient.from("rides").select("final_fare_dzd,completed_at").eq("driver_id",user.id).eq("status","completed").order("completed_at",{ascending:false}).limit(500),
  supabaseClient.from("ride_ratings").select("score").eq("driver_id",user.id)
 ]);
 if(r.error){host.innerHTML='<div class="earnings-label"><span>ملخص نشاطك</span></div><p>تعذر تحميل الإحصائيات حالياً.</p>';return;}
 const scores=ratingRows.data||[],average=scores.length?scores.reduce((sum,x)=>sum+Number(x.score||0),0)/scores.length:Number(driver?.rating||0);
 const rows=r.data||[],start=new Date();start.setHours(0,0,0,0);
 const totalTrips=Number(driver?.completed_trips||rows.length);
 const totalEl=$("#driver-total-trips"),ratingEl=$("#driver-rating");
 if(totalEl)totalEl.textContent=totalTrips.toLocaleString("ar-DZ");
 if(ratingEl)ratingEl.textContent=average?average.toFixed(2)+" / 5":"—";
 const today=rows.filter(x=>x.completed_at&&new Date(x.completed_at)>=start);
 const sum=list=>list.reduce((n,x)=>n+Number(x.final_fare_dzd||0),0);
 host.innerHTML='<div class="earnings-label"><span>أرباح الرحلات المكتملة اليوم</span><span class="earnings-symbol">دج</span></div><strong>'+sum(today).toLocaleString("ar-DZ")+' <small>دج</small></strong><div class="earnings-meta"><span>'+today.length+' رحلات اليوم</span><span>'+rows.length+' إجمالي الرحلات المكتملة</span></div><div class="earnings-progress"><span style="width:'+Math.min(100,rows.length?100:0)+'%"></span></div><small class="goal-label">التقييم الحالي: '+average.toFixed(2)+' / 5 · '+scores.length+' تقييماً</small>';
}

function pendingDriver(status){const text={pending:"طلبك قيد مراجعة الإدارة",rejected:"تم رفض الطلب. تواصل مع الإدارة.",blocked:"تم إيقاف حساب السائق."};$(".request-card").innerHTML='<div class="ride-complete"><div class="dialog-success-icon">…</div><span class="section-kicker">حالة حساب السائق</span><h2>'+ (text[status]||text.pending)+'</h2><p class="heading-subtitle">لن تستقبل الرحلات حتى اعتماد السائق والمركبة.</p></div>';$("#online-toggle").disabled=true;$("#online-toggle").setAttribute("aria-pressed","false");$("#online-toggle").querySelector("span:nth-child(2)").textContent="بانتظار الاعتماد"}
async function loadDriver(){
 if(!user||profile?.account_role!=="driver")return;
 const d=await supabaseClient.from("driver_profiles").select("*").eq("user_id",user.id).maybeSingle();driver=d.data;
 if(!driver||driver.verification_status!=="approved"){stopTracking();pendingDriver(driver?.verification_status||"pending");return}
 ensureDriverSubscriptionPanel();await loadDriverSubscription();
 await loadDriverStats();
 $("#online-toggle").disabled=false;$("#online-toggle").setAttribute("aria-pressed",String(driver.is_online));$("#online-toggle").classList.toggle("off",!driver.is_online);$("#online-toggle").querySelector("span:nth-child(2)").textContent=driver.is_online?"متصل لاستقبال الطلبات":"غير متصل";if(driver.is_online)startTracking();else stopTracking();
 const vehicleInfo=await supabaseClient.from("vehicles").select("service_category,truck_size,payload_capacity_kg").eq("driver_id",user.id).maybeSingle();
 if(vehicleInfo.data?.service_category==="truck"){await loadTruckDriverRequests();if(poll)clearInterval(poll);poll=setInterval(()=>{if(driver?.is_online)loadTruckDriverRequests()},12000);return;}
 await loadActiveRide();if(!activeRide&&driver.is_online)await loadRequests();
 if(poll)clearInterval(poll);poll=setInterval(async()=>{if(driver?.is_online){await loadActiveRide();if(!activeRide)await loadRequests()}},12000);
}
async function loadRequests(){
 const r=await supabaseClient.from("ride_requests").select("id,pickup_label,destination_label,estimated_distance_km,estimated_duration_min,estimated_fare_dzd,service_type,pricing_mode,customer_offer_dzd").in("status",["requested","searching"]).order("created_at",{ascending:false}).limit(1);
 if(r.error)return notify("تعذر تحميل الطلبات: "+r.error.message);
 const card=$(".request-card");if(!r.data?.length){driverRequestsInitialized=true;lastAlertedRideRequestId=null;card.innerHTML='<div class="ride-complete"><span class="section-kicker">لا توجد طلبات حاليًا</span><h2>أنت متصل وجاهز</h2><p class="heading-subtitle">ستظهر طلبات الركاب هنا.</p></div>';return}
 const x=r.data[0],neg=x.pricing_mode==="negotiable";if(driverRequestsInitialized&&lastAlertedRideRequestId!==x.id&&window.SoulaNative?.notifyRideRequest){window.SoulaNative.notifyRideRequest("طلب سيارة جديد","من "+x.pickup_label+" إلى "+x.destination_label+" · "+Number((x.customer_offer_dzd||x.estimated_fare_dzd)||0).toLocaleString("ar-DZ")+" دج");}lastAlertedRideRequestId=x.id;driverRequestsInitialized=true;
 const existing=neg?await supabaseClient.from("ride_offers").select("id,status,offered_fare_dzd").eq("request_id",x.id).eq("driver_id",user.id).maybeSingle():{data:null,error:null};
 if(existing.error)return notify("تعذر التحقق من عرضك: "+existing.error.message);
 const offerUI=neg?(existing.data?'<p class="offers-empty">أرسلت عرضاً بقيمة '+Number(existing.data.offered_fare_dzd).toLocaleString("ar-DZ")+' دج. '+(existing.data.status==="pending"?"بانتظار رد الراكب.":"حالة العرض: "+existing.data.status)+'</p>':'<div class="driver-offer-box"><label>السعر الذي تعرضه (دج)<input id="driver-offer-price" type="number" min="50" max="100000" step="50" inputmode="numeric" value="'+Number(x.customer_offer_dzd||x.estimated_fare_dzd||0)+'"></label><button class="accept-button" id="send-offer" style="width:100%">إرسال عرض السعر</button></div>'):'<button class="accept-button" id="accept-live" style="width:100%">قبول الرحلة ←</button>';
 card.innerHTML='<div class="request-title"><div><span class="section-kicker">طلب رحلة حقيقي</span><h2>'+(neg?"الراكب يقترح سعراً":"طلب جديد")+'</h2></div><span class="request-timer">مباشر</span></div><div class="request-route"><div class="route-step"><span class="route-dot start"></span><span><small>الانطلاق</small><strong>'+esc(x.pickup_label)+'</strong></span></div><div class="request-route-line"></div><div class="route-step"><span class="route-dot end"></span><span><small>الوجهة</small><strong>'+esc(x.destination_label)+'</strong></span></div></div><div class="request-details"><span>'+Number(x.estimated_distance_km||0).toFixed(1)+' كم · '+(x.estimated_duration_min||"—")+' دقيقة</span><span>'+esc(carNames[x.service_type])+'</span></div><div class="request-price"><span>'+(neg?"سعر الراكب المقترح":"السعر التقديري")+'</span><strong>'+Number((neg?x.customer_offer_dzd:x.estimated_fare_dzd)||0).toLocaleString("ar-DZ")+' <small>دج</small></strong></div>'+offerUI;
 if(neg&&!existing.data)$("#send-offer").addEventListener("click",async()=>{const price=Number($("#driver-offer-price").value);if(!Number.isFinite(price)||price<50||price>100000)return notify("أدخل سعراً بين 50 و100000 دج.");const b=$("#send-offer");b.disabled=true;const a=await supabaseClient.from("ride_offers").insert({request_id:x.id,driver_id:user.id,offered_fare_dzd:price});b.disabled=false;if(a.error)return notify("تعذر إرسال العرض: "+a.error.message);notify("تم إرسال عرضك للراكب.");await loadRequests()});
 if(!neg)$("#accept-live").addEventListener("click",async()=>{const a=await supabaseClient.rpc("driver_accept_ride_request",{p_request_id:x.id});if(a.error)return notify("تعذر قبول الرحلة: "+a.error.message);notify("تم قبول الرحلة.");await loadActiveRide()});
}
async function loadActiveRide(){
 const r=await supabaseClient.from("rides").select("id,status,ride_requests(pickup_label,destination_label,estimated_fare_dzd)").eq("driver_id",user.id).in("status",["accepted","driver_arriving","in_progress"]).order("created_at",{ascending:false}).limit(1).maybeSingle();
 if(r.error)return;activeRide=r.data;if(!activeRide)return;
 const x=activeRide,req=x.ride_requests||{},steps={accepted:["توجه إلى الراكب","driver_arriving","وصلت إلى الراكب"],driver_arriving:["ابدأ الرحلة بعد صعود الراكب","in_progress","بدء الرحلة"],in_progress:["أكمل الرحلة عند الوصول","completed","إنهاء الرحلة"]},s=steps[x.status];
 $(".request-card").innerHTML='<div class="request-title"><div><span class="section-kicker">رحلة جارية</span><h2>'+s[0]+'</h2></div></div><div class="request-route"><div class="route-step"><span class="route-dot start"></span><span><small>الانطلاق</small><strong>'+esc(req.pickup_label)+'</strong></span></div><div class="request-route-line"></div><div class="route-step"><span class="route-dot end"></span><span><small>الوجهة</small><strong>'+esc(req.destination_label)+'</strong></span></div></div><div class="request-price"><span>السعر التقديري</span><strong>'+Number(req.estimated_fare_dzd||0).toLocaleString("ar-DZ")+' دج</strong></div><button class="accept-button" id="advance-ride" style="width:100%">'+s[2]+' ✓</button>';
 $("#advance-ride").addEventListener("click",async()=>{const u=await supabaseClient.rpc("driver_update_ride_status",{p_ride_id:x.id,p_new_status:s[1]});if(u.error)return notify("تعذر تحديث الرحلة: "+u.error.message);notify(s[1]==="completed"?"تم إنهاء الرحلة.":"تم تحديث حالة الرحلة.");activeRide=null;await loadDriver()});
}
$("#online-toggle").addEventListener("click",async()=>{
 if(!user||profile?.account_role!=="driver"||driver?.verification_status!=="approved")return notify("هذه الخاصية للسائقين المعتمدين فقط.");
 const next=$("#online-toggle").getAttribute("aria-pressed")!=="true";$("#online-toggle").disabled=true;
 const r=await supabaseClient.rpc("driver_set_availability",{p_online:next});$("#online-toggle").disabled=false;
 if(r.error)return notify("تعذر تغيير حالة الاتصال: "+r.error.message);
 if(next)startTracking();else stopTracking();await loadDriver();notify(next?"أنت متصل لاستقبال الرحلات.":"تم إيقاف استقبال الرحلات.");
});
function startTracking(){if(!navigator.geolocation||watch!==null)return;watch=navigator.geolocation.watchPosition(async p=>{if(!user||!driver?.is_online)return;const c=p.coords;const r=await supabaseClient.from("driver_locations").upsert({driver_id:user.id,latitude:c.latitude,longitude:c.longitude,heading:c.heading,updated_at:new Date().toISOString()});if(r.error)console.warn(r.error.message)},e=>notify("تعذر تحديث موقع السائق: "+e.message),{enableHighAccuracy:true,maximumAge:8000,timeout:15000})}
function stopTracking(){if(watch!==null&&navigator.geolocation)navigator.geolocation.clearWatch(watch);watch=null;if(poll)clearInterval(poll);poll=null}
$("#more-cars").addEventListener("click",()=>{$(".vehicle-list")?.scrollIntoView({behavior:"smooth",block:"center"});$(".vehicle-option")?.focus();});
$("[data-review]").forEach(b=>b.addEventListener("click",()=>{if(profile?.account_role!=="admin")return notify("هذه الخاصية للإدارة فقط.");loadDriverApprovalQueue();$("#soula-driver-approvals")?.scrollIntoView({behavior:"smooth"});}));

/* ISLAM DRIVE v0.3 service improvements */
let routeMap=null,pickMode="pickup",pickupMarker=null,destinationMarker=null,routeLine=null;
$(".map-expand")?.addEventListener("click",()=>{const card=$(".map-card");card?.classList.toggle("map-card-expanded");$(".map-expand").setAttribute("aria-pressed",String(card?.classList.contains("map-card-expanded")));card?.scrollIntoView({behavior:"smooth",block:"center"});});
$(".map-zoom button").forEach(b=>b.addEventListener("click",()=>{const art=b.closest(".map-art");const svg=art?.querySelector(".map-lines");if(!svg)return;let scale=Number(art.dataset.zoom||1);scale=Math.max(.8,Math.min(1.8,scale+(b.textContent.trim()==="+"?.1:-.1)));art.dataset.zoom=String(scale);svg.style.transform="scale("+scale+")";svg.style.transformOrigin="center";}));
let liveRideMap=null,liveDriverMarker=null,liveDestinationMarker=null,liveRouteLine=null,liveRidePoll=null,liveRideBusy=false;
function initRouteMap(){
 const el=$("#route-map");if(!el||!window.L||routeMap)return;
 routeMap=L.map(el,{zoomControl:true}).setView([36.263,6.693],12);
 L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:"© OpenStreetMap"}).addTo(routeMap);
 routeMap.on("click",async e=>{
  const {lat,lng}=e.latlng;const input=pickMode==="pickup"?$("#pickup"):$("#destination");
  input.dataset.lat=lat;input.dataset.lng=lng;input.value="موقع محدد على الخريطة";
  const marker=pickMode==="pickup"?pickupMarker:destinationMarker;
  if(marker)routeMap.removeLayer(marker);
  const fresh=L.marker([lat,lng]).addTo(routeMap).bindPopup(pickMode==="pickup"?"نقطة الانطلاق":"نقطة الوصول");
  if(pickMode==="pickup")pickupMarker=fresh;else destinationMarker=fresh;
  if(pickupMarker&&destinationMarker){if(routeLine)routeMap.removeLayer(routeLine);routeLine=L.polyline([pickupMarker.getLatLng(),destinationMarker.getLatLng()],{color:"#0d7664",weight:4}).addTo(routeMap);routeMap.fitBounds(routeLine.getBounds().pad(.2));}
  $("#map-pick-hint").textContent=pickMode==="pickup"?"تم تحديد الانطلاق. اختر الآن نقطة الوصول.":"تم تحديد الوصول. يمكنك إرسال الطلب.";
  try{const r=await fetch("https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat="+lat+"&lon="+lng,{headers:{"Accept-Language":"ar"}});const j=await r.json();if(j.display_name)input.value=j.display_name;}catch{}
 });
}
$$("[data-map-point]").forEach(b=>b.addEventListener("click",()=>{pickMode=b.dataset.mapPoint;$$("[data-map-point]").forEach(x=>x.classList.toggle("selected",x===b));$("#map-pick-hint").textContent=pickMode==="pickup"?"اضغط على الخريطة لتحديد الانطلاق":"اضغط على الخريطة لتحديد الوصول";initRouteMap();}));
const serviceNav=$(".role-switch");
if(serviceNav){
 const extra=document.createElement("button");extra.type="button";extra.className="role-button";extra.dataset.view="truck";extra.textContent="الشاحنات";serviceNav.append(extra);
 const market=document.createElement("button");market.type="button";market.className="role-button";market.dataset.view="market";market.textContent="بيع وشراء";serviceNav.append(market);
}
const mainEl=$("main");
if(mainEl){
 const truck=document.createElement("section");truck.className="view-panel";truck.dataset.panel="truck";truck.hidden=true;truck.innerHTML='<div class="page-heading"><div><p class="eyebrow">خدمة النقل</p><h1>اطلب <span class="heading-dot">شاحنة.</span></h1><p class="heading-subtitle">حدد الحمولة وموقعي التحميل والتفريغ، ثم تفاوض مع السائق.</p></div></div><section class="card service-form"><form id="truck-form"><label>مكان التحميل<input id="truck-pickup" required placeholder="البلدية والولاية"></label><label>مكان التفريغ<input id="truck-destination" required placeholder="البلدية والولاية"></label><div class="service-fields"><label>حجم الشاحنة<select id="truck-size"><option value="small">صغيرة</option><option value="medium">متوسطة</option><option value="large">كبيرة</option><option value="moving">شاحنة نقل أثاث</option></select></label><label>الحمولة بالكيلوغرام<input id="truck-capacity" type="number" min="100" max="50000" required></label></div><label>وصف الحمولة<textarea id="truck-cargo" required></textarea></label><label>موعد النقل<input id="truck-date" type="datetime-local" required></label><label>السعر الذي تقترحه (دج)<input id="truck-price" type="number" min="100" required></label><button class="primary-button" type="submit">انشر طلب الشاحنة</button></form><div id="truck-offers" class="offers-list"></div></section></section>';
 mainEl.append(truck);
 const marketPanel=document.createElement("section");marketPanel.className="view-panel";marketPanel.dataset.panel="market";marketPanel.hidden=true;marketPanel.innerHTML='<div class="page-heading"><div><p class="eyebrow">السوق المفتوح</p><h1>بيع وشراء <span class="heading-dot">بسهولة.</span></h1><p class="heading-subtitle">إعلانات يراجعها فريق الإدارة قبل ظهورها للجميع.</p></div></div><section class="card service-form"><form id="market-form"><label>نوع الإعلان<select id="market-type"><option value="sell">عرض للبيع</option><option value="buy">أبحث عن شراء</option></select></label><label>عنوان الإعلان<input id="market-title" maxlength="120" required></label><label>التصنيف<input id="market-category"></label><label>الوصف<textarea id="market-description"></textarea></label><label>السعر بالدينار<input id="market-price" type="number" min="0"></label><label>رقم الهاتف<input id="market-phone" type="tel"></label><label>صورة الإعلان (اختيارية)<input id="market-image" type="file" accept="image/jpeg,image/png,image/webp"></label><small>يمكن نشر الإعلان دون صورة. JPG أو PNG أو WEBP حتى 8 ميغابايت.</small><button class="primary-button" type="submit">إرسال الإعلان للمراجعة</button></form><div id="market-list" class="market-list"></div></section></section>';
 mainEl.append(marketPanel);
}
$$(".role-button").forEach(b=>{if(b.dataset.view==="truck"||b.dataset.view==="market")b.addEventListener("click",()=>{if(!user)return openAuth();panel(b.dataset.view);if(b.dataset.view==="market")loadMarketplace();});});
$("#truck-form")?.addEventListener("submit",async e=>{e.preventDefault();if(!user)return openAuth();if(profile?.account_status!=="active")return notify("حسابك بانتظار موافقة الإدارة.");const identity=await supabaseClient.from("customer_identity_verifications").select("status").eq("user_id",user.id).maybeSingle();if(identity.error)return notify(identity.error.message);if(identity.data?.status!=="approved")return notify("يجب اعتماد وثيقة الهوية قبل طلب النقل.");const p=await geocode($("#truck-pickup").value),d=await geocode($("#truck-destination").value);const r=await supabaseClient.from("truck_requests").insert({customer_id:user.id,pickup_label:$("#truck-pickup").value,pickup_lat:p.lat,pickup_lng:p.lng,destination_label:$("#truck-destination").value,destination_lat:d.lat,destination_lng:d.lng,truck_size:$("#truck-size").value,payload_capacity_kg:Number($("#truck-capacity").value),cargo_description:$("#truck-cargo").value,scheduled_at:new Date($("#truck-date").value).toISOString(),customer_offer_dzd:Number($("#truck-price").value)}).select("id").single();if(r.error)return notify("تعذر نشر الطلب: "+r.error.message);notify("تم نشر طلب الشاحنة. ستظهر عروض السائقين هنا.");loadTruckOffers(r.data.id);});
async function loadTruckOffers(id){const host=$("#truck-offers");const r=await supabaseClient.from("truck_offers").select("id,driver_id,offered_fare_dzd,message,status").eq("request_id",id).order("created_at",{ascending:false});if(r.error){host.textContent=r.error.message;return;}host.innerHTML="<h3>عروض السائقين</h3>"+(r.data||[]).map(o=>'<div class="offer-row"><strong>'+Number(o.offered_fare_dzd).toLocaleString("ar-DZ")+' دج</strong>'+(o.status==="pending"?'<button class="offer-accept" data-truck-offer="'+o.id+'">قبول العرض</button>':esc(o.status))+'</div>').join("");host.querySelectorAll("[data-truck-offer]").forEach(b=>b.onclick=async()=>{const a=await supabaseClient.rpc("customer_accept_truck_offer",{p_offer_id:b.dataset.truckOffer});if(a.error)return notify(a.error.message);notify("تم قبول عرض الشاحنة.");loadTruckOffers(id);});}
$("#market-form")?.addEventListener("submit",async e=>{
 e.preventDefault();if(!user)return openAuth();if(profile?.account_status!=="active")return notify("حسابك بانتظار موافقة الإدارة قبل نشر الإعلانات.");const b=e.currentTarget.querySelector("button[type=submit]");b.disabled=true;
 try{
  let imagePath=null;const file=$("#market-image")?.files?.[0];
  if(file){const paths=await uploadPublicImages([file],"soula-marketplace-images",1);imagePath=publicImageUrl("soula-marketplace-images",paths[0]);}
  const r=await supabaseClient.from("marketplace_ads").insert({owner_id:user.id,ad_type:$("#market-type").value,title:$("#market-title").value.trim(),category:$("#market-category").value.trim(),description:$("#market-description").value.trim(),price_dzd:$("#market-price").value?Number($("#market-price").value):null,contact_phone:$("#market-phone").value.trim()||profile?.phone,image_path:imagePath,status:"pending"});
  if(r.error)throw r.error;e.target.reset();notify("تم إرسال الإعلان للمراجعة قبل النشر.");
 }catch(err){notify("تعذر إرسال الإعلان: "+err.message)}finally{b.disabled=false}
});
async function loadMarketplace(){
 const r=await supabaseClient.from("marketplace_ads").select("id,owner_id,ad_type,title,description,category,price_dzd,contact_phone,image_path,created_at").eq("status","approved").order("created_at",{ascending:false}).limit(40);
 const host=$("#market-list");if(r.error){host.textContent="تعذر تحميل الإعلانات.";return;}
 const ids=[...new Set((r.data||[]).map(a=>a.owner_id))];
 const pr=ids.length?await supabaseClient.from("user_presence").select("user_id,is_online,last_seen_at").in("user_id",ids):{data:[]};
 const online=new Set((pr.data||[]).filter(x=>x.is_online&&Date.now()-new Date(x.last_seen_at).getTime()<90000).map(x=>x.user_id));
 host.innerHTML=(r.data||[]).map(a=>{
  const badge=online.has(a.owner_id)?"🟢 صاحب الإعلان متصل":"⚪ غير متصل حالياً";
  return "<article class='market-item'>"+(a.image_path?"<img class='market-photo' src='"+esc(a.image_path)+"' alt='صورة الإعلان' loading='lazy'>":"")+"<b>"+esc(a.title)+"</b><span>"+(a.ad_type==="sell"?"للبيع":"مطلوب للشراء")+"</span><small class='seller-presence'>"+badge+"</small><p>"+esc(a.description)+"</p><strong>"+(a.price_dzd?Number(a.price_dzd).toLocaleString("ar-DZ")+" دج":"السعر عند التواصل")+"</strong></article>";
 }).join("")||"<p>لا توجد إعلانات منشورة حالياً.</p>";
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)setPresence(false);else if(user)setPresence(true);});


/* Admin verification, marketplace moderation, advertisements and truck-driver inbox */
function setAccountAlert(level,title,message,actionLabel="مواصلة التسجيل"){
 const box=$("#account-completion-alert");if(!box)return;
 box.hidden=!title;box.dataset.level=level||"danger";
 $("#account-alert-title").textContent=title||"";
 $("#account-alert-message").textContent=message||"";
 $("#account-alert-action").textContent=actionLabel;
}
async function ensureIdentityWidget(){
 if(!user||profile?.account_role==="admin")return;
 const host=$("#auth-account-state");if(!host)return;
 host.textContent="جارٍ فحص بيانات الحساب والهوية…";host.hidden=false;
 const missingProfile=!profile?.full_name?.trim()||String(profile?.phone||"").replace(/\D/g,"").length<8;
 if(missingProfile){
  host.innerHTML='<strong>أكمل بياناتك الشخصية</strong><p>نحتاج الاسم الكامل ورقم هاتف صحيح حتى تتمكن من طلب الرحلات.</p><form id="profile-completion-form"><label>الاسم الكامل<input id="complete-full-name" maxlength="100" required></label><label>رقم الهاتف<input id="complete-phone" type="tel" maxlength="24" required></label><button class="primary-button" type="submit">حفظ البيانات</button></form>';
  $("#complete-full-name").value=profile?.full_name||"";
  $("#complete-phone").value=profile?.phone||"";
  setAccountAlert("danger","أكمل بيانات حسابك","الاسم الكامل ورقم الهاتف مطلوبان لمتابعة التسجيل.","إكمال البيانات");
  $("#profile-completion-form").addEventListener("submit",async e=>{
   e.preventDefault();const b=e.currentTarget.querySelector("button"),fullName=$("#complete-full-name").value.trim(),phone=$("#complete-phone").value.trim();
   if(fullName.length<2||phone.replace(/\D/g,"").length<8)return notify("أدخل الاسم الكامل ورقم هاتف صحيح.");
   b.disabled=true;b.textContent="جارٍ الحفظ…";
   const u=await supabaseClient.from("profiles").update({full_name:fullName,phone}).eq("id",user.id).select("id,full_name,phone,account_role,account_status,preferred_language").maybeSingle();
   b.disabled=false;b.textContent="حفظ البيانات";
   if(u.error)return notify("تعذر حفظ البيانات: "+u.error.message);
   if(!u.data)return notify("لم يتم حفظ البيانات. تحقق من رقم الهاتف أو تواصل مع الإدارة.");
   profile=u.data;await supabaseClient.rpc("activate_soula_customer_account");updateAccountUI();notify("تم حفظ بياناتك.");await ensureIdentityWidget();
  });
  return;
 }
 const r=await supabaseClient.from("customer_identity_verifications").select("status,document_type,review_note").eq("user_id",user.id).maybeSingle();
 if(r.error){
  host.textContent="تعذر تحميل حالة الوثيقة: "+r.error.message;
  setAccountAlert("danger","تعذر التحقق من الهوية","اضغط لمعاودة فتح الملف الشخصي ثم أعد المحاولة.");
  return;
 }
 if(r.data?.status==="approved"){
  host.innerHTML="<strong>تم التحقق من وثيقتك</strong><p>وثيقة الهوية معتمدة. يمكنك استخدام الخدمات المتاحة لحسابك.</p>";
  if(profile?.account_status!=="active")setAccountAlert("warning","حسابك قيد التفعيل","تم استلام بياناتك، لكن الحساب لم يصبح نشطاً بعد. راجع حالة البريد أو تواصل مع الإدارة.","عرض الحالة");
  else if(profile?.account_role==="driver"&&driver?.verification_status!=="approved")setAccountAlert("warning","طلب السائق قيد المراجعة","وثيقتك موجودة، لكن لا يمكنك استقبال الرحلات قبل اعتماد السائق والمركبة.","عرض الطلب");
  else setAccountAlert(null,null,null);
  return;
 }
 if(r.data?.status==="pending"){
  host.innerHTML="<strong>وثيقتك قيد المراجعة</strong><p>وصلت الوثيقة إلى الإدارة. ستتلقى إمكانية استخدام الخدمة بعد اعتمادها.</p>";
  setAccountAlert("warning","وثيقة الهوية قيد المراجعة","لا تحتاج إلى إعادة إرسالها. ستظهر لك الخدمات بعد اعتماد الوثيقة.","عرض الحالة");
  return;
 }
 const rejected=r.data?.status==="rejected";
 host.innerHTML='<strong>التحقق من الهوية مطلوب</strong><p>'+(rejected?"تم رفض الوثيقة. أرسل صورة جديدة وواضحة لإعادة المراجعة.":"أكمل التحقق من هويتك لمواصلة التسجيل وطلب الرحلات.")+'</p><form id="identity-self-form"><select id="identity-self-type"><option value="national_id">بطاقة التعريف الوطنية</option><option value="driver_license">رخصة السياقة</option></select><input id="identity-self-file" type="file" accept="image/jpeg,image/png,image/webp" required><button class="primary-button" type="submit">إرسال الوثيقة بأمان</button></form><small>الوثيقة خاصة ولا تظهر للسائقين؛ تراجعها الإدارة فقط.</small>';
 setAccountAlert("danger",rejected?"أعد إرسال وثيقة الهوية":"أكمل توثيق هويتك",rejected?"الوثيقة المرسلة غير مقبولة. أرسل صورة جديدة.":"لم ترفع بطاقة الهوية بعد. أكمل التسجيل قبل طلب رحلة.","إكمال التوثيق");
 $("#identity-self-form").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,file=$("#identity-self-file").files[0],button=form.querySelector("button");button.disabled=true;button.textContent="جارٍ رفع الوثيقة…";const err=await uploadIdentityDocument(file,$("#identity-self-type").value);button.disabled=false;button.textContent="إرسال الوثيقة بأمان";if(err)return notify(err);notify("تم إرسال الوثيقة بنجاح وهي الآن قيد المراجعة.");form.reset();await ensureIdentityWidget();});
}
$("#account-alert-action")?.addEventListener("click",async()=>{
 if(!user)return openAuth("login");
 openAuth();await ensureIdentityWidget();
 $("#auth-account-state")?.scrollIntoView({behavior:"smooth",block:"center"});
});
function ensureAdminPanels(){
 const admin=$('[data-panel="admin"]');if(!admin||$("#soula-admin-tools"))return;
 const wrap=document.createElement("section");wrap.id="soula-admin-tools";wrap.className="admin-content-grid";wrap.innerHTML='<section class="card admin-table-card"><div class="table-heading"><h2>التحقق من الهوية</h2><button class="text-button" id="refresh-identities">تحديث</button></div><div id="identity-queue">جارٍ التحميل…</div></section><aside class="admin-side"><section class="card pending-card"><h2>إضافة إعلان للتطبيق</h2><form id="admin-ad-form" class="service-form"><label>عنوان الإعلان<input id="admin-ad-title" required></label><label>صورة أو فيديو<input id="admin-ad-file" type="file" accept="image/jpeg,image/png,image/webp,video/mp4" required></label><label>رابط اختياري<input id="admin-ad-url" type="url"></label><button class="primary-button" type="submit">نشر الإعلان</button></form><div id="admin-ad-list"></div></section><section class="card pending-card"><h2>إعلانات البيع والشراء</h2><div id="market-review-queue">جارٍ التحميل…</div></section></aside>';
 admin.append(wrap);
 const rideQueue=document.createElement("section");rideQueue.id="soula-admin-ride-requests";rideQueue.className="card admin-table-card";rideQueue.innerHTML='<div class="table-heading"><div><h2>طلبات الرحلات الجديدة</h2><p class="heading-subtitle">طلبات الركاب التي تنتظر العثور على سائق.</p></div><button type="button" class="text-button" id="refresh-admin-ride-requests">تحديث الطلبات</button></div><div id="admin-ride-request-queue">جارٍ تحميل الطلبات…</div>';admin.append(rideQueue);$("#refresh-admin-ride-requests").onclick=loadAdminRideRequests;
 const approval=document.createElement("section");approval.id="soula-driver-approvals";approval.className="card admin-table-card";
 approval.innerHTML='<h2>الموافقة على حسابات السائقين والمركبات</h2><button class="text-button" id="refresh-driver-approvals">تحديث</button><div id="driver-approval-queue">جارٍ التحميل…</div><hr><h2>الحسابات المعلقة</h2><div id="account-approval-queue">جارٍ التحميل…</div>';
 admin.append(approval);$("#refresh-driver-approvals").onclick=()=>{loadDriverApprovalQueue();loadAccountApprovalQueue();};
 $("#refresh-identities").onclick=loadIdentityQueue;
 $("#admin-ad-form").onsubmit=publishAdminAd;
 const subs=document.createElement("section");subs.id="soula-subscription-admin";subs.className="card admin-table-card";
 subs.innerHTML='<h2>خطط اشتراك السائقين</h2><p class="heading-subtitle">حدد السعر بالدينار الجزائري لكل مدة، ثم احفظ.</p><div id="subscription-plan-editor">جارٍ التحميل…</div><hr><h2>طلبات تسديد الاشتراك</h2><button class="text-button" id="refresh-subscription-payments">تحديث</button><div id="subscription-payment-queue">جارٍ التحميل…</div>';
 admin.append(subs);$("#refresh-subscription-payments").onclick=loadSubscriptionAdmin;
 const fare=document.createElement("section");fare.id="soula-fare-admin";fare.className="card admin-table-card";
 fare.innerHTML='<h2>تسعيرة الرحلات والتخفيض</h2><p class="heading-subtitle">أدخل السعر المرجعي الذي تريد المقارنة به، وسيطبق النظام تخفيض 5% تلقائياً.</p><form id="fare-settings-form" class="fare-settings-grid"><label>السعر الأساسي (دج)<input id="fare-base" type="number" min="0" step="5" required></label><label>السعر لكل كيلومتر<input id="fare-km" type="number" min="0" step="1" required></label><label>السعر لكل دقيقة<input id="fare-minute" type="number" min="0" step=".5" required></label><label>الحد الأدنى للرحلة<input id="fare-minimum" type="number" min="0" step="5" required></label><label>التخفيض (%)<input id="fare-discount" type="number" min="0" max="50" step=".5" value="5" required></label><button class="primary-button" type="submit">حفظ التسعيرة</button></form><p id="fare-settings-status" class="heading-subtitle"></p>';
 admin.append(fare);$("#fare-settings-form").onsubmit=saveFareSettings;
}
async function loadSubscriptionAdmin(){
 const editor=$("#subscription-plan-editor"),queue=$("#subscription-payment-queue");if(!editor||!queue)return;
 const [plans,payments]=await Promise.all([
  supabaseClient.from("driver_subscription_plans").select("code,label,duration_months,price_dzd,is_active").order("duration_months",{ascending:true,nullsFirst:false}),
  supabaseClient.from("driver_subscription_payment_requests").select("id,driver_id,plan_code,amount_dzd,payment_method,transaction_reference,status,submitted_at").eq("status","pending").order("submitted_at").limit(40)
 ]);
 if(plans.error){editor.textContent="تعذر تحميل الخطط: "+plans.error.message;return;}
 editor.innerHTML="";
 for(const p of plans.data||[]){
  const row=document.createElement("div");row.className="subscription-plan-admin";
  row.innerHTML='<strong>'+esc(p.label)+'</strong><label>السعر (دج)<input type="number" min="0" step="50" value="'+Number(p.price_dzd)+'" data-plan-price="'+p.code+'"></label><label><input type="checkbox" data-plan-active="'+p.code+'" '+(p.is_active?"checked":"")+'> متاح</label><button class="offer-accept" data-save-plan="'+p.code+'">حفظ</button>';editor.append(row);
 }
 editor.querySelectorAll("[data-save-plan]").forEach(b=>b.onclick=async()=>{
  const code=b.dataset.savePlan,price=Number(editor.querySelector('[data-plan-price="'+code+'"]').value),active=editor.querySelector('[data-plan-active="'+code+'"]').checked;
  if(!Number.isFinite(price)||price<0)return notify("أدخل سعراً صحيحاً.");
  b.disabled=true;const u=await supabaseClient.from("driver_subscription_plans").update({price_dzd:price,is_active:active,updated_at:new Date().toISOString(),updated_by:user.id}).eq("code",code);
  b.disabled=false;if(u.error)return notify("تعذر حفظ الخطة: "+u.error.message);notify("تم حفظ سعر الخطة.");loadSubscriptionAdmin();
 });
 if(payments.error){queue.textContent="تعذر تحميل طلبات التسديد: "+payments.error.message;return;}
 queue.innerHTML="";
 if(!payments.data?.length){queue.textContent="لا توجد طلبات تسديد معلقة.";return;}
 const ids=[...new Set(payments.data.map(p=>p.driver_id))],profiles=await supabaseClient.from("profiles").select("id,full_name,phone").in("id",ids);
 for(const p of payments.data){
  const person=(profiles.data||[]).find(x=>x.id===p.driver_id)||{},row=document.createElement("article");row.className="offer-row";
  const info=document.createElement("div");info.innerHTML='<strong>'+esc(person.full_name||"سائق")+' · '+Number(p.amount_dzd).toLocaleString("ar-DZ")+' دج</strong><small>'+esc(p.plan_code)+' · '+esc(p.payment_method)+' · '+esc(p.transaction_reference)+'</small>';row.append(info);
  for(const [label,approved] of [["تأكيد التسديد",true],["رفض",false]]){
   const b=document.createElement("button");b.className=approved?"offer-accept":"decline-button";b.textContent=label;b.onclick=()=>reviewSubscriptionPayment(p,approved);row.append(b);
  }queue.append(row);
 }
}
async function reviewSubscriptionPayment(p,approved){
 if(approved){
  const plan=await supabaseClient.from("driver_subscription_plans").select("duration_months").eq("code",p.plan_code).single();
  if(plan.error)return notify(plan.error.message);
  const start=new Date(),expiry=plan.data.duration_months?new Date(start):null;
  if(expiry)expiry.setMonth(expiry.getMonth()+Number(plan.data.duration_months));
  const sub=await supabaseClient.from("driver_subscriptions").upsert({driver_id:p.driver_id,plan_code:p.plan_code,status:"active",started_at:start.toISOString(),expires_at:expiry?.toISOString()||null,is_exempt:false,updated_at:start.toISOString()},{onConflict:"driver_id"});
  if(sub.error)return notify("تعذر تفعيل الاشتراك: "+sub.error.message);
 }
 const u=await supabaseClient.from("driver_subscription_payment_requests").update({status:approved?"approved":"rejected",reviewed_at:new Date().toISOString(),reviewed_by:user.id,admin_note:approved?"تم تأكيد التسديد": "لم يتم تأكيد التسديد"}).eq("id",p.id).eq("status","pending");
 if(u.error)return notify("تعذر حفظ المراجعة: "+u.error.message);
 notify(approved?"تم تأكيد التسديد وتفعيل الاشتراك.":"تم رفض طلب التسديد.");loadSubscriptionAdmin();
}
function ensureDriverSubscriptionPanel(){
 const host=$('[data-panel="driver"]');if(!host||$("#driver-subscription-panel"))return;
 const card=document.createElement("section");card.id="driver-subscription-panel";card.className="card subscription-panel";
 card.innerHTML='<div class="table-heading"><div><span class="section-kicker">اشتراك السائق</span><h2>خطة التسديد والتفعيل</h2></div><span id="driver-subscription-status" class="subscription-status">جارٍ التحميل…</span></div><div id="driver-subscription-current"></div><div id="driver-subscription-plans">جارٍ تحميل الخطط…</div><form id="driver-subscription-form" class="service-form"><label>طريقة الدفع<select id="subscription-payment-method" required><option value="baridimob">بريدي موب</option><option value="ccp">تحويل CCP</option><option value="cash">نقدًا لدى الإدارة</option></select></label><label>رقم العملية أو مرجع التحويل<input id="subscription-payment-reference" required maxlength="100" placeholder="أدخل مرجع الدفع"></label><button class="primary-button" type="submit">إرسال طلب التسديد</button></form><div id="driver-subscription-history"></div>';
 host.append(card);
}
async function loadDriverSubscription(){
 const plans=await supabaseClient.from("driver_subscription_plans").select("code,label,duration_months,price_dzd").eq("is_active",true).order("duration_months",{ascending:true,nullsFirst:false});
 const current=await supabaseClient.from("driver_subscriptions").select("plan_code,status,expires_at,is_exempt").eq("driver_id",user.id).maybeSingle();
 const requests=await supabaseClient.from("driver_subscription_payment_requests").select("plan_code,amount_dzd,payment_method,status,submitted_at").eq("driver_id",user.id).order("submitted_at",{ascending:false}).limit(5);
 const status=$("#driver-subscription-status"),currentHost=$("#driver-subscription-current"),host=$("#driver-subscription-plans"),history=$("#driver-subscription-history");
 if(current.error||plans.error){status.textContent="تعذر تحميل الاشتراك";host.textContent=current.error?.message||plans.error?.message;return;}
 const sub=current.data;status.textContent=sub?.is_exempt?"معفى":sub?.status==="active"?"مفعل":sub?.status==="trial"?"تجريبي":"مجاني عند الإطلاق";
 currentHost.textContent=sub?.expires_at?"تاريخ الانتهاء: "+new Date(sub.expires_at).toLocaleDateString("ar-DZ"):"يمكنك اختيار خطة مدفوعة عند توفرها.";
 host.innerHTML="";
 if(!plans.data?.length){host.textContent="لا توجد خطط متاحة حالياً. تواصل مع الإدارة.";return;}
 for(const p of plans.data){
  const label=document.createElement("label");label.className="subscription-plan";
  label.innerHTML='<input type="radio" name="driver-plan" value="'+p.code+'" '+(p.code==="monthly"?"checked":"")+'><span><strong>'+esc(p.label)+'</strong><small>'+(p.duration_months?p.duration_months+" شهر":"مدى الحياة")+'</small></span><b>'+Number(p.price_dzd).toLocaleString("ar-DZ")+' دج</b>';host.append(label);
 }
 $("#driver-subscription-form").onsubmit=async e=>{
  e.preventDefault();const selected=host.querySelector('input[name="driver-plan"]:checked');if(!selected)return notify("اختر خطة الاشتراك.");
  const plan=plans.data.find(p=>p.code===selected.value);if(!plan||Number(plan.price_dzd)<=0)return notify("لم تحدد الإدارة سعر هذه الخطة بعد.");
  const reference=$("#subscription-payment-reference").value.trim();if(!reference)return notify("أدخل مرجع عملية الدفع.");
  const b=e.submitter;b.disabled=true;
  const ins=await supabaseClient.from("driver_subscription_payment_requests").insert({driver_id:user.id,plan_code:plan.code,amount_dzd:plan.price_dzd,payment_method:$("#subscription-payment-method").value,transaction_reference:reference});
  b.disabled=false;if(ins.error)return notify("تعذر إرسال طلب التسديد: "+ins.error.message);
  e.target.reset();notify("وصل طلب التسديد. سيُفعّل الاشتراك بعد مراجعة الإدارة.");loadDriverSubscription();
 };
 history.innerHTML="<h3>آخر طلبات التسديد</h3>"+(requests.data||[]).map(x=>'<div class="offer-row"><span>'+esc(x.plan_code)+' · '+Number(x.amount_dzd).toLocaleString("ar-DZ")+' دج</span><b>'+({pending:"قيد المراجعة",approved:"مقبول",rejected:"مرفوض"}[x.status]||x.status)+'</b></div>').join("");
}
let adminShowAllRides=false;
async function loadAdminOverview(){
 const metrics={rides:$('[data-admin-metric="rides"]'),drivers:$('[data-admin-metric="drivers"]'),revenue:$('[data-admin-metric="revenue"]'),active:$('[data-admin-metric="active"]')};
 if(!user||profile?.account_role!=="admin")return;
 const start=new Date();start.setHours(0,0,0,0);
 const [allRides,onlineDrivers,activeRides,todayRevenue,recent]=await Promise.all([
  supabaseClient.from("rides").select("id",{count:"exact",head:true}),
  supabaseClient.from("driver_profiles").select("user_id",{count:"exact",head:true}).eq("verification_status","approved").eq("is_online",true),
  supabaseClient.from("rides").select("id",{count:"exact",head:true}).in("status",["accepted","driver_arriving","in_progress"]),
  supabaseClient.from("rides").select("final_fare_dzd").eq("status","completed").gte("completed_at",start.toISOString()),
  supabaseClient.from("rides").select("id,status,final_fare_dzd,created_at,customer_id,driver_id,ride_requests(pickup_label,destination_label)").order("created_at",{ascending:false}).limit(adminShowAllRides?50:8)
 ]);
 if(metrics.rides)metrics.rides.textContent=allRides.error?"—":Number(allRides.count||0).toLocaleString("ar-DZ");
 if(metrics.drivers)metrics.drivers.textContent=onlineDrivers.error?"—":Number(onlineDrivers.count||0).toLocaleString("ar-DZ");
 if(metrics.active)metrics.active.textContent=activeRides.error?"—":Number(activeRides.count||0).toLocaleString("ar-DZ");
 if(metrics.revenue){const total=(todayRevenue.data||[]).reduce((sum,x)=>sum+Number(x.final_fare_dzd||0),0);metrics.revenue.innerHTML=(todayRevenue.error?"—":total.toLocaleString("ar-DZ"))+' <small>دج</small>';}
 const host=$("#admin-recent-rides");if(!host)return;
 if(recent.error){host.innerHTML='<tr><td colspan="6">تعذر تحميل الرحلات: '+esc(recent.error.message)+'</td></tr>';return;}
 const rows=recent.data||[];
 if(!rows.length){host.innerHTML='<tr><td colspan="6">لا توجد رحلات مسجلة بعد.</td></tr>';return;}
 const ids=[...new Set(rows.flatMap(x=>[x.customer_id,x.driver_id]).filter(Boolean))];
 const people=ids.length?await supabaseClient.from("profiles").select("id,full_name").in("id",ids):{data:[]};
 const names=new Map((people.data||[]).map(x=>[x.id,x.full_name||"—"]));
 const labels={accepted:"مقبولة",driver_arriving:"السائق في الطريق",in_progress:"جارية",completed:"مكتملة",cancelled:"ملغاة",requested:"جديدة",searching:"بحث عن سائق",expired:"منتهية"};
 host.innerHTML=rows.map(x=>{
  const req=Array.isArray(x.ride_requests)?x.ride_requests[0]:x.ride_requests||{};
  const status=x.status||"—";
  const fare=x.final_fare_dzd==null?"—":Number(x.final_fare_dzd).toLocaleString("ar-DZ")+" دج";
  return '<tr><td class="ride-id">#'+esc(String(x.id).slice(0,8))+'</td><td>'+esc(names.get(x.customer_id)||"—")+'</td><td>'+esc(names.get(x.driver_id)||"لم يُعيّن")+'</td><td>'+esc(req.destination_label||"—")+'</td><td>'+fare+'</td><td><span class="status-badge '+(status==="completed"?"complete":status==="cancelled"||status==="expired"?"cancelled":"progress")+'">'+(labels[status]||esc(status))+'</span></td></tr>';
 }).join("");
}
$("#admin-show-all-rides")?.addEventListener("click",async()=>{
 adminShowAllRides=!adminShowAllRides;
 const b=$("#admin-show-all-rides");
 b.innerHTML=adminShowAllRides?"عرض آخر 8 رحلات <span>←</span>":"عرض كل الرحلات <span>←</span>";
 await loadAdminOverview();
});
async function loadAdminRideRequests(){
 const host=$("#admin-ride-request-queue");if(!host||!user||profile?.account_role!=="admin")return;
 host.textContent="جارٍ تحديث طلبات الركاب…";
 const r=await supabaseClient.from("ride_requests").select("id,customer_id,pickup_label,destination_label,estimated_distance_km,estimated_fare_dzd,customer_offer_dzd,service_type,status,created_at").in("status",["requested","searching"]).order("created_at",{ascending:false}).limit(50);
 if(r.error){host.textContent="تعذر تحميل طلبات الرحلات: "+r.error.message;return;}
 const rows=r.data||[];if(!rows.length){host.textContent="لا توجد طلبات رحلات جديدة حالياً. ستظهر هنا تلقائياً عند إرسالها.";return;}
 const ids=[...new Set(rows.map(x=>x.customer_id).filter(Boolean))];const people=ids.length?await supabaseClient.from("profiles").select("id,full_name,phone").in("id",ids):{data:[],error:null};
 if(people.error){host.textContent="تعذر تحميل أسماء أصحاب الطلبات: "+people.error.message;return;}
 const names=new Map((people.data||[]).map(p=>[p.id,p]));host.innerHTML="";
 for(const x of rows){const p=names.get(x.customer_id)||{};const row=document.createElement("article");row.className="offer-row";const title=document.createElement("b");title.textContent=(p.full_name||"راكب")+(p.phone?" · "+p.phone:"");const route=document.createElement("p");route.textContent="من: "+(x.pickup_label||"غير محدد")+" — إلى: "+(x.destination_label||"غير محدد");const meta=document.createElement("small");meta.textContent=(x.service_type||"رحلة")+" · السعر المقترح: "+Number(x.customer_offer_dzd??x.estimated_fare_dzd??0).toLocaleString("ar-DZ")+" دج · "+new Date(x.created_at).toLocaleString("ar-DZ");row.append(title,route,meta);host.append(row);}
}
async function refreshAllAdminSections(){await Promise.allSettled([loadAdminOverview(),loadAdminRideRequests(),loadIdentityQueue(),loadAdminAds(),loadMarketReview(),loadDriverApprovalQueue(),loadAccountApprovalQueue(),loadSubscriptionAdmin(),loadFareAdmin()]);}
async function loadAdminTools(){ensureAdminPanels();await refreshAllAdminSections();if(!adminOverviewTimer)adminOverviewTimer=setInterval(refreshAllAdminSections,15000);}
async function loadIdentityQueue(){
 const host=$("#identity-queue");if(!host)return;
 const r=await supabaseClient.from("customer_identity_verifications").select("id,user_id,object_path,status,document_type,submitted_at").eq("status","pending").order("submitted_at",{ascending:true}).limit(30);
 if(r.error){host.textContent="تعذر تحميل طلبات الهوية: "+r.error.message;return;}
 if(!r.data?.length){host.textContent="لا توجد وثائق بانتظار المراجعة.";return;}
 host.innerHTML="";
 for(const item of r.data){
  const signed=await supabaseClient.storage.from("soula-identity-documents").createSignedUrl(item.object_path,180);
  const card=document.createElement("article");card.className="market-item";
  const title=document.createElement("b");title.textContent=(item.document_type==="driver_license"?"رخصة سياقة":"بطاقة تعريف")+" · "+item.user_id.slice(0,8);
  card.append(title);
  if(signed.data?.signedUrl){const img=document.createElement("img");img.src=signed.data.signedUrl;img.alt="وثيقة هوية للمراجعة الإدارية";img.style.cssText="width:100%;max-height:220px;object-fit:contain";card.append(img);}
  const actions=document.createElement("div");actions.className="service-fields";
  for(const [label,status] of [["قبول","approved"],["رفض","rejected"]]){const b=document.createElement("button");b.className="offer-accept";b.textContent=label;b.onclick=()=>reviewIdentity(item.id,status);actions.append(b);}
  card.append(actions);host.append(card);
 }
}
async function reviewIdentity(id,status){
 const note=status==="rejected"?(prompt("سبب الرفض (اختياري):")||""):null;
 const r=await supabaseClient.from("customer_identity_verifications").update({status,reviewed_at:new Date().toISOString(),reviewed_by:user.id,review_note:note}).eq("id",id);
 if(r.error)return notify("تعذر حفظ المراجعة: "+r.error.message);
 notify(status==="approved"?"تم اعتماد وثيقة الهوية.":"تم رفض الوثيقة.");loadIdentityQueue();
}
async function publishAdminAd(e){
 e.preventDefault();const title=$("#admin-ad-title").value.trim();const file=$("#admin-ad-file").files[0];
 if(!title)return notify("أدخل عنوان الإعلان.");if(!file)return notify("اختر صورة أو فيديو للإعلان.");
 if(file.size>10*1024*1024)return notify("حجم الملف يتجاوز 10 ميغابايت.");
 const ext=file.name.split(".").pop().toLowerCase(),path=Date.now()+"-"+Math.random().toString(36).slice(2)+"."+ext;
 const up=await supabaseClient.storage.from("soula-ad-media").upload(path,file,{upsert:false,contentType:file.type});if(up.error)return notify("تعذر رفع الإعلان: "+up.error.message);
 const url=supabaseClient.storage.from("soula-ad-media").getPublicUrl(path).data.publicUrl;
 const r=await supabaseClient.from("app_advertisements").insert({title,media_type:file.type.startsWith("video/")?"video":"image",media_path:url,target_url:$("#admin-ad-url").value.trim()||null,is_active:true,created_by:user.id});
 if(r.error){await supabaseClient.storage.from("soula-ad-media").remove([path]);return notify("تعذر تسجيل الإعلان: "+r.error.message);}
 e.target.reset();notify("تم نشر الإعلان بنجاح.");await loadAdminAds();await loadAdBanner();
}
function adStoragePath(url){
 try{const u=new URL(url);const marker="/storage/v1/object/public/soula-ad-media/";const i=u.pathname.indexOf(marker);return i>=0?decodeURIComponent(u.pathname.slice(i+marker.length)):null;}catch(_){return null;}
}
async function loadAdminAds(){
 const host=$("#admin-ad-list");if(!host)return;host.textContent="جارٍ تحميل الإعلانات…";
 const r=await supabaseClient.from("app_advertisements").select("id,title,is_active,media_type,media_path,target_url,sort_order,created_at").order("created_at",{ascending:false}).limit(50);
 if(r.error){host.textContent="تعذر تحميل الإعلانات: "+r.error.message;return;}
 if(!r.data?.length){host.textContent="لا توجد إعلانات حالياً.";return;}
 host.innerHTML=(r.data||[]).map(a=>'<div class="offer-row ad-admin-row" data-ad-row="'+a.id+'"><div class="ad-admin-info"><b>'+esc(a.title)+'</b><small>'+(a.media_type==="video"?"فيديو":"صورة")+" · "+(a.is_active?"نشط":"متوقف")+'</small></div><div class="ad-admin-actions"><button type="button" class="text-button" data-ad-edit="'+a.id+'">تعديل</button><button type="button" class="offer-accept" data-ad-toggle="'+a.id+'" data-active="'+a.is_active+'">'+(a.is_active?"إيقاف":"تفعيل")+'</button><button type="button" class="text-button danger-text" data-ad-delete="'+a.id+'">حذف</button></div></div>').join("");
 host.querySelectorAll("[data-ad-toggle]").forEach(b=>b.onclick=async()=>{
  const next=b.dataset.active!=="true";const u=await supabaseClient.from("app_advertisements").update({is_active:next}).eq("id",b.dataset.adToggle);
  if(u.error)return notify("تعذر تغيير حالة الإعلان: "+u.error.message);notify(next?"تم تفعيل الإعلان.":"تم إيقاف الإعلان.");await loadAdminAds();await loadAdBanner();
 });
 host.querySelectorAll("[data-ad-edit]").forEach(b=>b.onclick=()=>editAdminAd(b.dataset.adEdit,r.data.find(a=>a.id===b.dataset.adEdit)));
 host.querySelectorAll("[data-ad-delete]").forEach(b=>b.onclick=()=>deleteAdminAd(b.dataset.adDelete,r.data.find(a=>a.id===b.dataset.adDelete)));
}
function editAdminAd(id,ad){
 const row=$("#admin-ad-list [data-ad-row='"+id+"']");if(!row||!ad)return;
 row.innerHTML='<form class="ad-edit-form" data-ad-edit-form="'+id+'"><label>عنوان الإعلان<input name="title" maxlength="120" required value="'+esc(ad.title||"")+'"></label><label>رابط الإعلان<input name="target_url" type="url" value="'+esc(ad.target_url||"")+'" placeholder="https://…"></label><label>استبدال الصورة أو الفيديو (اختياري)<input name="media" type="file" accept="image/jpeg,image/png,image/webp,video/mp4"></label><small>اترك الملف فارغاً للاحتفاظ بالوسيط الحالي.</small><div class="ad-admin-actions"><button class="primary-button" type="submit">حفظ التعديلات</button><button class="text-button" type="button" data-ad-cancel="'+id+'">إلغاء</button></div></form>';
 const form=row.querySelector("form");form.onsubmit=async e=>{
  e.preventDefault();const title=form.elements.title.value.trim();const target=form.elements.target_url.value.trim()||null;const file=form.elements.media.files[0];
  if(!title)return notify("عنوان الإعلان مطلوب.");if(file&&file.size>10*1024*1024)return notify("حجم الملف يتجاوز 10 ميغابايت.");
  const save=form.querySelector("button[type=submit]");save.disabled=true;save.textContent="جارٍ الحفظ…";
  let media_path=ad.media_path,media_type=ad.media_type,newPath=null;
  if(file){
   const ext=file.name.split(".").pop().toLowerCase();newPath=Date.now()+"-"+Math.random().toString(36).slice(2)+"."+ext;
   const up=await supabaseClient.storage.from("soula-ad-media").upload(newPath,file,{upsert:false,contentType:file.type});
   if(up.error){save.disabled=false;save.textContent="حفظ التعديلات";return notify("تعذر رفع الوسيط الجديد: "+up.error.message);}
   media_path=supabaseClient.storage.from("soula-ad-media").getPublicUrl(newPath).data.publicUrl;media_type=file.type.startsWith("video/")?"video":"image";
  }
  const u=await supabaseClient.from("app_advertisements").update({title,target_url:target,media_path,media_type}).eq("id",id);
  if(u.error){if(newPath)await supabaseClient.storage.from("soula-ad-media").remove([newPath]);save.disabled=false;save.textContent="حفظ التعديلات";return notify("تعذر حفظ الإعلان: "+u.error.message);}
  if(newPath){const oldPath=adStoragePath(ad.media_path);if(oldPath)await supabaseClient.storage.from("soula-ad-media").remove([oldPath]);}
  notify("تم حفظ تعديلات الإعلان.");await loadAdminAds();await loadAdBanner();
 };
 row.querySelector("[data-ad-cancel]").onclick=()=>loadAdminAds();
}
async function deleteAdminAd(id,ad){
 if(!confirm("هل تريد حذف هذا الإعلان نهائياً؟"))return;
 const r=await supabaseClient.from("app_advertisements").delete().eq("id",id);if(r.error)return notify("تعذر حذف الإعلان: "+r.error.message);
 const path=adStoragePath(ad?.media_path);if(path)await supabaseClient.storage.from("soula-ad-media").remove([path]);
 notify("تم حذف الإعلان.");await loadAdminAds();await loadAdBanner();
}
async function loadAdBanner(){
 const slot=$("#soula-ad-slot");if(!slot)return;
 const r=await supabaseClient.from("app_advertisements").select("id,title,media_type,media_path,target_url").eq("is_active",true).order("sort_order",{ascending:true}).order("created_at",{ascending:false}).limit(1);
 if(r.error){console.warn("Ad banner:",r.error.message);slot.hidden=true;return;}
 if(!r.data?.length){slot.hidden=true;slot.innerHTML="";return;}
 const a=r.data[0];slot.hidden=false;slot.innerHTML="";
 const label=document.createElement("span");label.className="soula-ad-label";label.textContent="إعلان";
 const title=document.createElement("strong");title.className="soula-ad-title";title.textContent=a.title||"إعلان SOULA";
 const media=a.media_type==="video"?document.createElement("video"):document.createElement("img");
 media.src=a.media_path;media.alt=a.title||"إعلان";media.className="soula-ad-media";
 if(a.media_type==="video"){media.controls=true;media.muted=true;media.playsInline=true;media.preload="metadata";}
 media.onerror=()=>{slot.classList.add("ad-media-error");media.remove();const fallback=document.createElement("p");fallback.textContent="تعذر تحميل صورة الإعلان. يرجى مراجعة ملف الإعلان من لوحة الإدارة.";slot.append(fallback);};
 const body=document.createElement("div");body.className="soula-ad-content";body.append(label,title);
 if(a.target_url){try{const url=new URL(a.target_url,location.href);if(["https:","http:"].includes(url.protocol)){const link=document.createElement("a");link.href=url.href;link.target="_blank";link.rel="noopener noreferrer";link.className="soula-ad-link";link.addEventListener("click",e=>{e.preventDefault();if(window.SoulaNative?.openExternal)window.SoulaNative.openExternal(url.href);else window.open(url.href,"_blank","noopener");});link.append(media);body.append(link);}else body.append(media);}catch(_){body.append(media);}}
 else body.append(media);
 slot.append(body);
}
async function loadMarketReview(){
 const host=$("#market-review-queue");if(!host)return;const r=await supabaseClient.from("marketplace_ads").select("id,title,ad_type,price_dzd,owner_id,image_path").eq("status","pending").order("created_at").limit(20);
 if(r.error){host.textContent=r.error.message;return;}
 host.innerHTML=(r.data||[]).map(a=>'<article class="offer-row">'+(a.image_path?'<img class="admin-thumb" src="'+esc(a.image_path)+'" alt="صورة الإعلان">':'')+'<span>'+esc(a.title)+' · '+(a.ad_type==="sell"?"بيع":"شراء")+'</span><button class="offer-accept" data-market-approve="'+a.id+'">نشر</button> <button class="decline-button" data-market-reject="'+a.id+'">رفض</button></article>').join("")||"لا توجد إعلانات للمراجعة.";
 host.querySelectorAll("[data-market-approve]").forEach(b=>b.onclick=async()=>{const u=await supabaseClient.from("marketplace_ads").update({status:"approved"}).eq("id",b.dataset.marketApprove);if(u.error)return notify(u.error.message);notify("تم نشر الإعلان.");loadMarketReview();});
 host.querySelectorAll("[data-market-reject]").forEach(b=>b.onclick=async()=>{const u=await supabaseClient.from("marketplace_ads").update({status:"rejected"}).eq("id",b.dataset.marketReject);if(u.error)return notify(u.error.message);notify("تم رفض الإعلان.");loadMarketReview();});
}
async function loadDriverApprovalQueue(){
 const host=$("#driver-approval-queue");if(!host)return;
 const d=await supabaseClient.from("driver_profiles").select("user_id,license_number").eq("verification_status","pending").order("created_at").limit(30);
 if(d.error){host.textContent="تعذر تحميل الطلبات: "+d.error.message;return;}
 host.innerHTML="";
 if(!d.data?.length){host.textContent="لا توجد طلبات سائقين معلقة.";return;}
 const ids=d.data.map(x=>x.user_id);
 const [ps,vs]=await Promise.all([supabaseClient.from("profiles").select("id,full_name,phone").in("id",ids),supabaseClient.from("vehicles").select("driver_id,make,model,plate_number,service_category,photo_paths").in("driver_id",ids)]);
 if(ps.error||vs.error){host.textContent="تعذر تحميل تفاصيل الطلبات.";return;}
 for(const item of d.data){
  const p=(ps.data||[]).find(x=>x.id===item.user_id)||{},v=(vs.data||[]).find(x=>x.driver_id===item.user_id)||{};
  const card=document.createElement("article");card.className="offer-row";
  const title=document.createElement("b");title.textContent=(p.full_name||"سائق")+(p.phone?" · "+p.phone:"");card.append(title);
  const detail=document.createElement("p");detail.textContent=(v.service_category==="truck"?"شاحنة":"سيارة")+" · "+(v.make||"")+" "+(v.model||"")+" · "+(v.plate_number||"");card.append(detail);
  if(v.photo_paths?.length){const gallery=document.createElement("div");gallery.className="admin-photo-grid";v.photo_paths.forEach(path=>{const img=document.createElement("img");img.src=publicImageUrl("soula-vehicle-photos",path);img.alt="صورة المركبة";gallery.append(img)});card.append(gallery);}
  for(const [label,status] of [["موافقة","approved"],["رفض","rejected"]]){const b=document.createElement("button");b.className=status==="approved"?"offer-accept":"decline-button";b.textContent=label;b.onclick=()=>reviewDriverApplication(item.user_id,status);card.append(b);}
  host.append(card);
 }
}
async function reviewDriverApplication(id,status){
 if(status==="approved"){const identity=await supabaseClient.from("customer_identity_verifications").select("status").eq("user_id",id).maybeSingle();if(identity.error)return notify(identity.error.message);if(identity.data?.status!=="approved")return notify("يجب اعتماد وثيقة الهوية أولاً من قسم التحقق من الهوية.");}
 const d=await supabaseClient.from("driver_profiles").update({verification_status:status,is_online:false,is_available:false}).eq("user_id",id);
 if(d.error)return notify("تعذر تحديث السائق: "+d.error.message);
 const v=await supabaseClient.from("vehicles").update({verification_status:status}).eq("driver_id",id);
 if(v.error)return notify("تعذر تحديث المركبة: "+v.error.message);
 const p=await supabaseClient.from("profiles").update({account_role:status==="approved"?"driver":"customer",account_status:"active"}).eq("id",id);
 if(p.error)return notify("تعذر تحديث صلاحية الحساب: "+p.error.message);
 notify(status==="approved"?"تم اعتماد حساب السائق والمركبة.":"تم رفض طلب السائق.");await loadDriverApprovalQueue();
}
async function loadAccountApprovalQueue(){
 const host=$("#account-approval-queue");if(!host)return;
 const r=await supabaseClient.from("profiles").select("id,full_name,phone,account_role").eq("account_status","pending").order("created_at").limit(50);
 if(r.error){host.textContent="تعذر تحميل الحسابات: "+r.error.message;return;}
 host.innerHTML="";if(!r.data?.length){host.textContent="لا توجد حسابات معلقة.";return;}
 const ids=r.data.map(p=>p.id),drivers=await supabaseClient.from("driver_profiles").select("user_id").in("user_id",ids);
 if(drivers.error){host.textContent="تعذر فرز طلبات السائقين.";return;}
 const driverIds=new Set((drivers.data||[]).map(x=>x.user_id)),customers=r.data.filter(p=>!driverIds.has(p.id));
 if(!customers.length){host.textContent="طلبات السائقين تظهر في قسم اعتماد السائقين أعلاه.";return;}
 for(const p of customers){
  const row=document.createElement("div");row.className="offer-row";const label=document.createElement("b");label.textContent=(p.full_name||"حساب جديد")+" · "+(p.phone||"");row.append(label);
  for(const [text,status] of [["تفعيل","active"],["تعليق","suspended"]]){
   const btn=document.createElement("button");btn.className=status==="active"?"offer-accept":"decline-button";btn.textContent=text;
   btn.onclick=async()=>{
    if(status==="active"){const identity=await supabaseClient.from("customer_identity_verifications").select("status").eq("user_id",p.id).maybeSingle();if(identity.error)return notify(identity.error.message);if(identity.data?.status!=="approved")return notify("اعتمد وثيقة الهوية أولاً من قسم التحقق من الهوية.");}
    const u=await supabaseClient.from("profiles").update({account_status:status}).eq("id",p.id);if(u.error)return notify("تعذر تحديث الحساب: "+u.error.message);notify(status==="active"?"تم تفعيل الحساب.":"تم تعليق الحساب.");loadAccountApprovalQueue();
   };row.append(btn);
  }host.append(row);
 }
}
async function loadTruckDriverRequests(){
 const card=$(".request-card");if(!card)return;
 const r=await supabaseClient.from("truck_requests").select("id,pickup_label,destination_label,truck_size,payload_capacity_kg,cargo_description,scheduled_at,customer_offer_dzd").in("status",["requested","searching"]).order("created_at").limit(1);
 if(r.error){card.textContent="تعذر تحميل طلبات النقل: "+r.error.message;return;}
 if(!r.data?.length){card.innerHTML="<h2>لا توجد طلبات شاحنات حالياً</h2>";return;}
 const x=r.data[0],existing=await supabaseClient.from("truck_offers").select("id,status,offered_fare_dzd").eq("request_id",x.id).eq("driver_id",user.id).maybeSingle();
 card.innerHTML='<h2>طلب نقل جديد</h2><p>من: '+esc(x.pickup_label)+'</p><p>إلى: '+esc(x.destination_label)+'</p><p>الحمولة: '+Number(x.payload_capacity_kg).toLocaleString("ar-DZ")+' كغ · '+esc(x.truck_size)+'</p><p>الموعد: '+new Date(x.scheduled_at).toLocaleString("ar-DZ")+'</p><p>السعر المقترح: '+Number(x.customer_offer_dzd).toLocaleString("ar-DZ")+' دج</p>'+(existing.data?'<p>عرضك: '+Number(existing.data.offered_fare_dzd).toLocaleString("ar-DZ")+' دج</p>':'<label>عرضك بالسعر (دج)<input id="truck-driver-price" type="number" min="100" value="'+Number(x.customer_offer_dzd||0)+'"></label><button id="truck-send-offer" class="accept-button">إرسال العرض</button>');
 $("#truck-send-offer")?.addEventListener("click",async()=>{const price=Number($("#truck-driver-price").value);if(!Number.isFinite(price)||price<100)return notify("أدخل سعراً صحيحاً.");const a=await supabaseClient.from("truck_offers").insert({request_id:x.id,driver_id:user.id,offered_fare_dzd:price});if(a.error)return notify("تعذر إرسال العرض: "+a.error.message);notify("تم إرسال عرض الشاحنة.");loadTruckDriverRequests();});
}

async function loadFareAdmin(){
 const form=$("#fare-settings-form");if(!form)return;
 const r=await supabaseClient.from("fare_settings").select("id,base_fare,price_per_km,price_per_minute,minimum_fare,discount_percent").is("service_area_id",null).eq("is_active",true).order("created_at",{ascending:false}).limit(1).maybeSingle();
 if(r.error){$("#fare-settings-status").textContent="تعذر تحميل التسعيرة: "+r.error.message;return;}
 if(!r.data){$("#fare-settings-status").textContent="لا توجد تسعيرة نشطة.";return;}
 const x=r.data;form.dataset.fareId=x.id;
 $("#fare-base").value=x.base_fare;$("#fare-km").value=x.price_per_km;$("#fare-minute").value=x.price_per_minute;$("#fare-minimum").value=x.minimum_fare;$("#fare-discount").value=x.discount_percent??5;
 $("#fare-settings-status").textContent="التخفيض الحالي: "+Number(x.discount_percent??5)+"%";
}
async function saveFareSettings(e){
 e.preventDefault();const f=e.currentTarget,id=f.dataset.fareId;if(!id)return notify("لم يتم تحميل إعدادات التسعيرة.");
 const values={base_fare:Number($("#fare-base").value),price_per_km:Number($("#fare-km").value),price_per_minute:Number($("#fare-minute").value),minimum_fare:Number($("#fare-minimum").value),discount_percent:Number($("#fare-discount").value)};
 if(Object.values(values).some(x=>!Number.isFinite(x)||x<0)||values.discount_percent>50)return notify("تحقق من قيم التسعيرة والتخفيض.");
 const b=f.querySelector("button");b.disabled=true;
 const r=await supabaseClient.from("fare_settings").update(values).eq("id",id);
 b.disabled=false;if(r.error)return notify("تعذر حفظ التسعيرة: "+r.error.message);
 notify("تم حفظ التسعيرة وتطبيق التخفيض على الطلبات الجديدة.");loadFareAdmin();
}
