const roleButtons = [...document.querySelectorAll(".role-button")];
const panels = [...document.querySelectorAll(".view-panel")];
const toast = document.querySelector("#toast");
const rideDialog = document.querySelector("#ride-dialog");
const fareLabel = document.querySelector("#fare");
const paymentLabels = {
  cash: "نقدًا للسائق",
  baridimob: "بريدي موب",
  card: "بطاقة بنكية",
  wallet: "محفظة إلكترونية",
};
const vehiclePrices = { standard: 800, comfort: 1200, family: 1500 };
let chosenVehicle = "standard";
let chosenPayment = "cash";
let toastTimeout;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 2800);
}

roleButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const view = button.dataset.view;
    roleButtons.forEach((item) => item.classList.toggle("active", item === button));
    panels.forEach((panel) => {
      const active = panel.dataset.panel === view;
      panel.hidden = !active;
      panel.classList.toggle("active", active);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

document.querySelectorAll(".vehicle-option").forEach((button) => {
  button.addEventListener("click", () => {
    chosenVehicle = button.dataset.vehicle;
    document.querySelectorAll(".vehicle-option").forEach((option) => {
      const selected = option === button;
      option.classList.toggle("selected", selected);
      option.setAttribute("aria-pressed", String(selected));
    });
    fareLabel.innerHTML = `${vehiclePrices[chosenVehicle].toLocaleString("ar-DZ")} <small>دج</small>`;
  });
});

document.querySelectorAll(".payment-option").forEach((button) => {
  button.addEventListener("click", () => {
    chosenPayment = button.dataset.payment;
    document.querySelectorAll(".payment-option").forEach((option) => {
      const selected = option === button;
      option.classList.toggle("selected", selected);
      option.setAttribute("aria-pressed", String(selected));
    });
  });
});

document.querySelector("#ride-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;

  const destination = document.querySelector("#destination").value.trim();
  document.querySelector("#dialog-destination").textContent = destination;
  document.querySelector("#dialog-fare").textContent = `${vehiclePrices[chosenVehicle].toLocaleString("ar-DZ")} دج`;
  document.querySelector("#dialog-payment").textContent = paymentLabels[chosenPayment];
  rideDialog.showModal();
});

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => rideDialog.close());
});

rideDialog.addEventListener("click", (event) => {
  if (event.target === rideDialog) rideDialog.close();
});

document.querySelector("#online-toggle").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const isOnline = button.getAttribute("aria-pressed") === "true";
  button.setAttribute("aria-pressed", String(!isOnline));
  button.classList.toggle("off", isOnline);
  button.querySelector("span:nth-child(2)").textContent = isOnline ? "غير متصل" : "متصل لاستقبال الطلبات";
  showToast(isOnline ? "أنت الآن غير متصل." : "أنت متصل وجاهز لاستقبال الرحلات.");
});

document.querySelector("#accept-ride").addEventListener("click", () => {
  document.querySelector(".request-card").innerHTML = `
    <div class="request-title"><div><span class="section-kicker">تم قبول الرحلة</span><h2>الراكب بانتظارك</h2></div><span class="request-timer">جارٍ التوجه</span></div>
    <div class="request-rider"><span class="rider-avatar">ع</span><span><strong>عماد ق.</strong><small><span class="stars">★</span> 4.9 · 26 رحلة</small></span><span class="ride-distance">1.2 كم</span></div>
    <div class="request-route"><div class="route-step"><span class="route-dot start"></span><span><small>موقع الراكب</small><strong>ساحة الشهداء، باب الوادي</strong></span></div><div class="request-route-line"></div><div class="route-step"><span class="route-dot end"></span><span><small>الوجهة</small><strong>مطار هواري بومدين</strong></span></div></div>
    <div class="request-price"><span>أرباح الرحلة</span><strong>1,850 <small>دج</small></strong></div>
    <button class="accept-button" type="button" id="complete-ride" style="width:100%">إنهاء الرحلة <span>✓</span></button>`;
  document.querySelector("#complete-ride").addEventListener("click", () => {
    document.querySelector(".request-card").innerHTML = `
      <div class="ride-complete">
        <div class="dialog-success-icon">✓</div>
        <span class="section-kicker">رحلة مكتملة</span>
        <h2>أحسنت يا ياسين!</h2>
        <p class="heading-subtitle">تمت إضافة 1,850 دج إلى أرباحك.</p>
        <button class="accept-button" type="button" id="next-ride" style="width:100%;margin-top:19px">استقبال رحلة جديدة</button>
      </div>`;
    document.querySelector("#next-ride").addEventListener("click", () => window.location.reload());
    showToast("رحلة موفقة! تمت إضافة أرباحك.");
  });
  showToast("تم قبول الرحلة. توجه إلى موقع الراكب.");
});

document.querySelector("#decline-ride").addEventListener("click", () => {
  document.querySelector(".request-card").innerHTML = `
    <div class="ride-complete">
      <div class="dialog-success-icon">✓</div>
      <span class="section-kicker">لا توجد طلبات جديدة</span>
      <h2>ابقَ متصلاً</h2>
      <p class="heading-subtitle">سنرسل لك إشعارًا عند توفر رحلة قريبة.</p>
      <button class="accept-button" type="button" id="refresh-request" style="width:100%;margin-top:19px">عرض الطلبات</button>
    </div>`;
  document.querySelector("#refresh-request").addEventListener("click", () => window.location.reload());
  showToast("تم تخطي الطلب.");
});

document.querySelectorAll("[data-review]").forEach((button) => {
  button.addEventListener("click", () => {
    const driverName = button.dataset.review;
    button.textContent = "تمت المراجعة";
    button.disabled = true;
    button.setAttribute("aria-label", `تمت مراجعة طلب ${driverName}`);
    showToast(`تم فتح طلب السائق ${driverName} للمراجعة.`);
  });
});

document.querySelector("#more-cars").addEventListener("click", () => {
  showToast("جميع السيارات المتاحة ظاهرة أمامك.");
});

document.querySelector(".locate-button").addEventListener("click", () => {
  const pickupInput = document.querySelector("#pickup");
  if (!("geolocation" in navigator)) {
    showToast("تحديد الموقع غير مدعوم في هذا الجهاز.");
    return;
  }
  showToast("جارٍ تحديد موقعك الحالي…");
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude, accuracy } = position.coords;
      pickupInput.dataset.latitude = String(latitude);
      pickupInput.dataset.longitude = String(longitude);
      pickupInput.value = `موقعي الحالي (دقة ±${Math.round(accuracy)}م)`;
      showToast("تم تحديد موقعك. ربط الحجز الفعلي ما زال قيد التطوير.");
    },
    (error) => {
      const messages = {
        1: "اسمح للتطبيق بالوصول إلى الموقع من إعدادات الهاتف.",
        2: "تعذر تحديد الموقع. تحقق من GPS ثم أعد المحاولة.",
        3: "انتهت مهلة تحديد الموقع. حاول مرة أخرى."
      };
      showToast(messages[error.code] || "تعذر تحديد موقعك الحالي.");
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
  );
});

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((error) => {
      console.error("Service worker registration failed:", error);
    });
  });
}
