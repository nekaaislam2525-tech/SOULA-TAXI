import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.89.0/+esm";
const supabase=createClient("https://rvwasrkvjtnikpaxkumv.supabase.co","sb_publishable_Q0Ca_FTiJsgQRqtwb9KsUQ_xCCpYRzm",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const toast=$("#toast"), auth=$("#auth-dialog"), rideDialog=$("#ride-dialog");
let user=null,profile=null,driver=null,vehicle="standard",payment="cash",pricingMode="fixed",poll=null,watch=null,activeRide=null,activeRequestId=null,offerPoll=null;
const payNames={cash:"نقدًا للسائق",baridimob:"بريدي موب",card:"بطاقة بنكية",wallet:"محفظة إلكترونية"};
const carNames={standard:"سولا عادي",comfort:"سولا كومفورت",family:"سولا عائلية"};
function notify(s){toast.textContent=s;toast.classList.add("show");clearTimeout(window._soulaToast);window._soulaToast=setTimeout(()=>toast.classList.remove("show"),3800)}
function panel(v){$$(".role-button").forEach(b=>b.classList.toggle("active",b.dataset.view===v));$$(".view-panel").forEach(p=>{p.hidden=p.dataset.panel!==v;p.classList.toggle("active",p.dataset.panel===v)});window.scrollTo({top:0,behavior:"smooth"})}
function authMode(v){$$("[data-auth-mode]").forEach(b=>b.classList.toggle("active",b.dataset.authMode===v));$("#login-form").hidden=v!=="login";$("#signup-form").hidden=v!=="signup";$("#auth-title").textContent=v==="login"?"مرحبًا بعودتك":"أنشئ حسابك"}
function openAuth(v="login"){authMode(v);if(!auth.open)auth.showModal()}
function updateAccountUI(){
 const name=profile?.full_name||user?.email||"تسجيل الدخول";
 $("#profile-button .profile-name").textContent=name;$("#profile-button .avatar").textContent=name.charAt(0)||"؟";
 $("#auth-account-state").hidden=!user;$("#logout-button").hidden=!user;
 $("#login-form").hidden=!!user;$("#signup-form").hidden=!!user;$(".auth-tabs").hidden=!!user;
 $("#driver-application-form").hidden=!user||profile?.account_role==="driver"||!!driver;
 if(user)$("#auth-account-state").textContent=profile?.account_role==="driver"?"حساب سائق معتمد. يمكنك استقبال الرحلات.":driver?"طلب السائق قيد مراجعة الإدارة.":"حساب راكب. الحجز متاح بعد ضبط أسعار الرحلات.";
 const admin=$('.role-button[data-view="admin"]'), drv=$('.role-button[data-view="driver"]');
 admin.hidden=profile?.account_role!=="admin";drv.hidden=profile?.account_role!=="driver"&&!driver;
}
async function refreshAccount(session){
 user=session?.user||null;profile=null;driver=null;activeRide=null;
 if(!user){updateAccountUI();panel("rider");stopTracking();return}
 const p=await supabase.from("profiles").select("id,full_name,phone,account_role,account_status,preferred_language").eq("id",user.id).maybeSingle();
 if(p.error){notify("تعذر تحميل الحساب: "+p.error.message);return}
 profile=p.data;
 if(!profile){updateAccountUI();notify("تم تسجيل الدخول، لكن لم يتم العثور على ملف الحساب. تواصل مع الإدارة.");return}
 const d=await supabase.from("driver_profiles").select("user_id,verification_status,is_online,is_available,rating,completed_trips").eq("user_id",user.id).maybeSingle();
 driver=d.data;updateAccountUI();
 if(profile.account_role==="admin")panel("admin");else if(profile.account_role==="driver"){panel("driver");await loadDriver()}else panel("rider");
}
supabase.auth.onAuthStateChange((_e,s)=>setTimeout(()=>refreshAccount(s),0));
supabase.auth.getSession().then(({data})=>refreshAccount(data.session));
$("#profile-button").addEventListener("click",()=>openAuth());
$$("[data-auth-mode]").forEach(b=>b.addEventListener("click",()=>authMode(b.dataset.authMode)));
$$("[data-close-auth]").forEach(b=>b.addEventListener("click",()=>auth.close()));
auth.addEventListener("click",e=>{if(e.target===auth)auth.close()});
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
  if(!v.email?.trim()||!v.password)throw new Error("أدخل البريد الإلكتروني وكلمة المرور.");
  const {data,error}=await supabase.auth.signInWithPassword({email:v.email.trim().toLowerCase(),password:v.password});
  if(error)throw error;
  if(!data.session)throw new Error("لم يتم إنشاء جلسة دخول. تحقق من تأكيد البريد الإلكتروني.");
  await refreshAccount(data.session);
  auth.close();notify("تم تسجيل الدخول بنجاح. مرحبًا بك في SOULA TAXI.");
 }catch(err){
  const msg=err?.message||"تعذر الاتصال بخدمة تسجيل الدخول.";
  notify(msg.includes("Invalid login credentials")?"البريد الإلكتروني أو كلمة المرور غير صحيحة. إذا كان الحساب جديدًا فأنشئه أولًا من «حساب جديد».":msg.includes("Failed to fetch")?"تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة.":"تعذر الدخول: "+msg);
 }finally{b.disabled=false;b.textContent=original;}
});
$("#signup-form").addEventListener("submit",async e=>{
 e.preventDefault();
 const f=e.currentTarget;if(!f.reportValidity())return;
 const b=f.querySelector('[type="submit"]'),original=b.textContent;
 if(b.disabled)return;b.disabled=true;b.textContent="جارٍ إنشاء الحساب…";
 try{
  const v=Object.fromEntries(new FormData(f));
  const {data,error}=await supabase.auth.signUp({email:v.email.trim().toLowerCase(),password:v.password,options:{data:{full_name:v.full_name.trim(),phone:v.phone.trim(),preferred_language:"ar"}}});
  if(error)throw error;
  if(!data.user)throw new Error("لم يصل رد من خدمة إنشاء الحساب.");
  if(!data.session){notify("تم إرسال طلب إنشاء الحساب. افتح رسالة التأكيد في بريدك ثم ارجع لتسجيل الدخول.");authMode("login");return;}
  await refreshAccount(data.session);
  if(v.account_type==="driver"){const err=await applyDriver(v);if(err)notify(err);else notify("تم إنشاء الحساب وإرسال طلب السائق للمراجعة.");}
  else notify("تم إنشاء حساب الراكب بنجاح.");
  auth.close();
 }catch(err){
  const msg=err?.message||"تعذر إنشاء الحساب.";
  notify(msg.includes("Failed to fetch")?"تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة.":"تعذر إنشاء الحساب: "+msg);
 }finally{b.disabled=false;b.textContent=original;}
});
async function applyDriver(v){
 if(!v.license_number?.trim()||!v.make?.trim()||!v.model?.trim()||!v.plate_number?.trim())return "أكمل معلومات الرخصة والسيارة.";
 const existing=await supabase.from("driver_profiles").select("user_id").eq("user_id",user.id).maybeSingle();
 if(!existing.data){const r=await supabase.from("driver_profiles").insert({user_id:user.id,license_number:v.license_number.trim(),license_expiry:v.license_expiry||null,national_id_last4:v.national_id_last4||null});if(r.error)return "تعذر حفظ طلب السائق: "+r.error.message}
 const existingVehicle=await supabase.from("vehicles").select("id").eq("driver_id",user.id).maybeSingle();
 if(!existingVehicle.data){const r=await supabase.from("vehicles").insert({driver_id:user.id,make:v.make.trim(),model:v.model.trim(),color:v.color||null,plate_number:v.plate_number.trim(),seats:Number(v.seats||4),vehicle_year:v.vehicle_year?Number(v.vehicle_year):null});if(r.error)return "حُفظ طلب السائق لكن المركبة لم تحفظ: "+r.error.message}
 const d=await supabase.from("driver_profiles").select("*").eq("user_id",user.id).maybeSingle();driver=d.data;updateAccountUI();return null;
}
$("#driver-application-form").addEventListener("submit",async e=>{e.preventDefault();if(!e.currentTarget.reportValidity())return;const b=e.currentTarget.querySelector("button");b.disabled=true;b.textContent="جارٍ إرسال الطلب…";const values=Object.fromEntries(new FormData(e.currentTarget));const err=await applyDriver(values);b.disabled=false;b.textContent="إرسال طلب السائق";if(err)return notify(err);notify("تم إرسال طلب السائق والمركبة للمراجعة.");});
$("#logout-button").addEventListener("click",async()=>{const r=await supabase.auth.signOut();if(r.error)return notify(r.error.message);auth.close();await refreshAccount(null);notify("تم تسجيل الخروج.")});
$$(".vehicle-option").forEach(b=>b.addEventListener("click",()=>{vehicle=b.dataset.vehicle;$$(".vehicle-option").forEach(x=>{x.classList.toggle("selected",x===b);x.setAttribute("aria-pressed",String(x===b))});$("#fare").innerHTML=({standard:800,comfort:1200,family:1500}[vehicle]).toLocaleString("ar-DZ")+" <small>دج</small>"}));
$(".payment-option").forEach(b=>b.addEventListener("click",()=>{payment=b.dataset.payment;$(".payment-option").forEach(x=>{x.classList.toggle("selected",x===b);x.setAttribute("aria-pressed",String(x===b))})}));
$(".pricing-option").forEach(b=>b.addEventListener("click",()=>{
 pricingMode=b.dataset.pricingMode;
 $(".pricing-option").forEach(x=>{x.classList.toggle("selected",x===b);x.setAttribute("aria-pressed",String(x===b))});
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
$("#pickup").addEventListener("input",e=>{delete e.target.dataset.lat;delete e.target.dataset.lng});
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
  const pickup=await pickupCoords();
  const dest=await geocode($("#destination").value.trim());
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
  const r=await supabase.from("ride_requests").insert(payload)
   .select("id,estimated_fare_dzd,estimated_distance_km,estimated_duration_min").single();
  if(r.error)throw r.error;
  $("#dialog-destination").textContent=$("#destination").value.trim();
  $("#dialog-fare").textContent=Number(r.data.estimated_fare_dzd).toLocaleString("ar-DZ")+" دج";
  $("#dialog-payment").textContent=payNames[payment];
  activeRequestId=r.data.id;
  $(".dialog-message").textContent=pricingMode==="negotiable"
   ?"تم نشر طلبك. انتظر عروض السائقين واختر السعر المناسب."
   :"تم تسجيل طلبك. نبحث عن سائق متاح قريب منك.";
  $("#offers-list").hidden=pricingMode!=="negotiable";
  $("#offers-list").innerHTML="";
  rideDialog.showModal();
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
$("[data-close-dialog]").forEach(b=>b.addEventListener("click",()=>{rideDialog.close();stopOfferPolling()}));
rideDialog.addEventListener("click",e=>{if(e.target===rideDialog){rideDialog.close();stopOfferPolling()}});

function stopOfferPolling(){if(offerPoll)clearInterval(offerPoll);offerPoll=null}
async function startOfferPolling(){
 stopOfferPolling();await loadCustomerOffers();offerPoll=setInterval(loadCustomerOffers,8000);
}
async function loadCustomerOffers(){
 if(!activeRequestId)return;
 const r=await supabase.from("ride_offers").select("id,driver_id,offered_fare_dzd,message,status,created_at").eq("request_id",activeRequestId).order("created_at",{ascending:false});
 if(r.error){notify("تعذر تحميل عروض السائقين: "+r.error.message);return}
 const host=$("#offers-list");if(!host)return;
 const offers=r.data||[];
 if(!offers.length){host.innerHTML='<p class="offers-empty">لم تصل عروض بعد. سنبحث تلقائياً كل عدة ثوانٍ.</p>';return}
 host.innerHTML='<h3>عروض السائقين</h3>'+offers.map(o=>'<div class="offer-row"><div><strong>'+Number(o.offered_fare_dzd).toLocaleString("ar-DZ")+' دج</strong><small>سائق معتمد · '+(o.status==="pending"?"بانتظار اختيارك":o.status==="accepted"?"تم قبول العرض":"غير متاح")+'</small></div>'+(o.status==="pending"?'<button type="button" class="offer-accept" data-offer-id="'+o.id+'">اختر هذا العرض</button>':'')+'</div>').join("");
 host.querySelectorAll("[data-offer-id]").forEach(b=>b.addEventListener("click",async()=>{
  b.disabled=true;const a=await supabase.rpc("customer_accept_ride_offer",{p_offer_id:b.dataset.offerId});
  if(a.error){b.disabled=false;notify("تعذر قبول العرض: "+a.error.message);return}
  stopOfferPolling();host.innerHTML='<p class="offers-empty">تم قبول العرض! السائق سيبدأ بالتوجه إليك.</p>';notify("تم تأكيد الرحلة بالسعر المتفق عليه.");
 }));
}
function esc(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function pendingDriver(status){const text={pending:"طلبك قيد مراجعة الإدارة",rejected:"تم رفض الطلب. تواصل مع الإدارة.",blocked:"تم إيقاف حساب السائق."};$(".request-card").innerHTML='<div class="ride-complete"><div class="dialog-success-icon">…</div><span class="section-kicker">حالة حساب السائق</span><h2>'+ (text[status]||text.pending)+'</h2><p class="heading-subtitle">لن تستقبل الرحلات حتى اعتماد السائق والمركبة.</p></div>';$("#online-toggle").disabled=true;$("#online-toggle").setAttribute("aria-pressed","false");$("#online-toggle").querySelector("span:nth-child(2)").textContent="بانتظار الاعتماد"}
async function loadDriver(){
 if(!user||profile?.account_role!=="driver")return;
 const d=await supabase.from("driver_profiles").select("*").eq("user_id",user.id).maybeSingle();driver=d.data;
 if(!driver||driver.verification_status!=="approved"){pendingDriver(driver?.verification_status||"pending");return}
 $("#online-toggle").disabled=false;$("#online-toggle").setAttribute("aria-pressed",String(driver.is_online));$("#online-toggle").classList.toggle("off",!driver.is_online);$("#online-toggle").querySelector("span:nth-child(2)").textContent=driver.is_online?"متصل لاستقبال الطلبات":"غير متصل";
 await loadActiveRide();if(!activeRide&&driver.is_online)await loadRequests();
 if(poll)clearInterval(poll);poll=setInterval(async()=>{if(driver?.is_online){await loadActiveRide();if(!activeRide)await loadRequests()}},12000);
}
async function loadRequests(){
 const r=await supabase.from("ride_requests").select("id,pickup_label,destination_label,estimated_distance_km,estimated_duration_min,estimated_fare_dzd,service_type,pricing_mode,customer_offer_dzd").in("status",["requested","searching"]).order("created_at").limit(1);
 if(r.error)return notify("تعذر تحميل الطلبات: "+r.error.message);
 const card=$(".request-card");if(!r.data?.length){card.innerHTML='<div class="ride-complete"><span class="section-kicker">لا توجد طلبات حاليًا</span><h2>أنت متصل وجاهز</h2><p class="heading-subtitle">ستظهر طلبات الركاب هنا.</p></div>';return}
 const x=r.data[0],neg=x.pricing_mode==="negotiable";
 const existing=neg?await supabase.from("ride_offers").select("id,status,offered_fare_dzd").eq("request_id",x.id).eq("driver_id",user.id).maybeSingle():{data:null,error:null};
 if(existing.error)return notify("تعذر التحقق من عرضك: "+existing.error.message);
 const offerUI=neg?(existing.data?'<p class="offers-empty">أرسلت عرضاً بقيمة '+Number(existing.data.offered_fare_dzd).toLocaleString("ar-DZ")+' دج. '+(existing.data.status==="pending"?"بانتظار رد الراكب.":"حالة العرض: "+existing.data.status)+'</p>':'<div class="driver-offer-box"><label>السعر الذي تعرضه (دج)<input id="driver-offer-price" type="number" min="50" max="100000" step="50" inputmode="numeric" value="'+Number(x.customer_offer_dzd||x.estimated_fare_dzd||0)+'"></label><button class="accept-button" id="send-offer" style="width:100%">إرسال عرض السعر</button></div>'):'<button class="accept-button" id="accept-live" style="width:100%">قبول الرحلة ←</button>';
 card.innerHTML='<div class="request-title"><div><span class="section-kicker">طلب رحلة حقيقي</span><h2>'+(neg?"الراكب يقترح سعراً":"طلب جديد")+'</h2></div><span class="request-timer">مباشر</span></div><div class="request-route"><div class="route-step"><span class="route-dot start"></span><span><small>الانطلاق</small><strong>'+esc(x.pickup_label)+'</strong></span></div><div class="request-route-line"></div><div class="route-step"><span class="route-dot end"></span><span><small>الوجهة</small><strong>'+esc(x.destination_label)+'</strong></span></div></div><div class="request-details"><span>'+Number(x.estimated_distance_km||0).toFixed(1)+' كم · '+(x.estimated_duration_min||"—")+' دقيقة</span><span>'+esc(carNames[x.service_type])+'</span></div><div class="request-price"><span>'+(neg?"سعر الراكب المقترح":"السعر التقديري")+'</span><strong>'+Number((neg?x.customer_offer_dzd:x.estimated_fare_dzd)||0).toLocaleString("ar-DZ")+' <small>دج</small></strong></div>'+offerUI;
 if(neg&&!existing.data)$("#send-offer").addEventListener("click",async()=>{const price=Number($("#driver-offer-price").value);if(!Number.isFinite(price)||price<50||price>100000)return notify("أدخل سعراً بين 50 و100000 دج.");const b=$("#send-offer");b.disabled=true;const a=await supabase.from("ride_offers").insert({request_id:x.id,driver_id:user.id,offered_fare_dzd:price});b.disabled=false;if(a.error)return notify("تعذر إرسال العرض: "+a.error.message);notify("تم إرسال عرضك للراكب.");await loadRequests()});
 if(!neg)$("#accept-live").addEventListener("click",async()=>{const a=await supabase.rpc("driver_accept_ride_request",{p_request_id:x.id});if(a.error)return notify("تعذر قبول الرحلة: "+a.error.message);notify("تم قبول الرحلة.");await loadActiveRide()});
}
async function loadActiveRide(){
 const r=await supabase.from("rides").select("id,status,ride_requests(pickup_label,destination_label,estimated_fare_dzd)").eq("driver_id",user.id).in("status",["accepted","driver_arriving","in_progress"]).order("created_at",{ascending:false}).limit(1).maybeSingle();
 if(r.error)return;activeRide=r.data;if(!activeRide)return;
 const x=activeRide,req=x.ride_requests||{},steps={accepted:["توجه إلى الراكب","driver_arriving","وصلت إلى الراكب"],driver_arriving:["ابدأ الرحلة بعد صعود الراكب","in_progress","بدء الرحلة"],in_progress:["أكمل الرحلة عند الوصول","completed","إنهاء الرحلة"]},s=steps[x.status];
 $(".request-card").innerHTML='<div class="request-title"><div><span class="section-kicker">رحلة جارية</span><h2>'+s[0]+'</h2></div></div><div class="request-route"><div class="route-step"><span class="route-dot start"></span><span><small>الانطلاق</small><strong>'+esc(req.pickup_label)+'</strong></span></div><div class="request-route-line"></div><div class="route-step"><span class="route-dot end"></span><span><small>الوجهة</small><strong>'+esc(req.destination_label)+'</strong></span></div></div><div class="request-price"><span>السعر التقديري</span><strong>'+Number(req.estimated_fare_dzd||0).toLocaleString("ar-DZ")+' دج</strong></div><button class="accept-button" id="advance-ride" style="width:100%">'+s[2]+' ✓</button>';
 $("#advance-ride").addEventListener("click",async()=>{const u=await supabase.rpc("driver_update_ride_status",{p_ride_id:x.id,p_new_status:s[1]});if(u.error)return notify("تعذر تحديث الرحلة: "+u.error.message);notify(s[1]==="completed"?"تم إنهاء الرحلة.":"تم تحديث حالة الرحلة.");activeRide=null;await loadDriver()});
}
$("#online-toggle").addEventListener("click",async()=>{
 if(!user||profile?.account_role!=="driver"||driver?.verification_status!=="approved")return notify("هذه الخاصية للسائقين المعتمدين فقط.");
 const next=$("#online-toggle").getAttribute("aria-pressed")!=="true";$("#online-toggle").disabled=true;
 const r=await supabase.rpc("driver_set_availability",{p_online:next});$("#online-toggle").disabled=false;
 if(r.error)return notify("تعذر تغيير حالة الاتصال: "+r.error.message);
 if(next)startTracking();else stopTracking();await loadDriver();notify(next?"أنت متصل لاستقبال الرحلات.":"تم إيقاف استقبال الرحلات.");
});
function startTracking(){if(!navigator.geolocation||watch!==null)return;watch=navigator.geolocation.watchPosition(async p=>{if(!user||!driver?.is_online)return;const c=p.coords;const r=await supabase.from("driver_locations").upsert({driver_id:user.id,latitude:c.latitude,longitude:c.longitude,heading:c.heading});if(r.error)console.warn(r.error.message)},e=>notify("تعذر تحديث موقع السائق: "+e.message),{enableHighAccuracy:true,maximumAge:8000,timeout:15000})}
function stopTracking(){if(watch!==null&&navigator.geolocation)navigator.geolocation.clearWatch(watch);watch=null;if(poll)clearInterval(poll);poll=null}
$("#more-cars").addEventListener("click",()=>notify("اختر فئة السيارة من القائمة."));
$$("[data-review]").forEach(b=>b.addEventListener("click",()=>notify("مراجعة السائق تتطلب حساب إدارة معتمدًا.")));
