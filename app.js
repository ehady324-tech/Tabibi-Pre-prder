// ضع معرّف تطبيق OneSignal العام هنا بعد إعداد Web Push.
const ONESIGNAL_APP_ID = "";

if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      entry.target.classList.toggle("visible", entry.isIntersecting);
    }
  }, { threshold: 0.08 });
  document.querySelectorAll(".reveal").forEach(el => {
    el.classList.add("ready");
    observer.observe(el);
  });
}

const button = document.querySelector("#enable-notifications");
const statusLine = document.querySelector("#status");
let sdk = null;
let busy = false;

function updateButton() {
  const subscribed = Boolean(sdk?.User.PushSubscription.id && sdk.User.PushSubscription.optedIn);
  button.disabled = busy || subscribed;
  button.textContent = subscribed ? "التسجيل مفعّل ✓" : "التسجيل المسبق ←";
  document.querySelectorAll("[data-register]").forEach(link => {
    if (subscribed) link.textContent = "التسجيل مفعّل ✓";
  });
  if (subscribed) statusLine.textContent = "تم تفعيل إشعارات الإطلاق لهذا المتصفح.";
}

if (ONESIGNAL_APP_ID && window.isSecureContext) {
  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(async OneSignal => {
    try {
      const base = new URL("./", location.href);
      await OneSignal.init({
        appId: ONESIGNAL_APP_ID,
        serviceWorkerPath: base.pathname.slice(1) + "OneSignalSDKWorker.js",
        serviceWorkerParam: { scope: base.pathname },
        notifyButton: { enable: false },
        promptOptions: { slidedown: { prompts: [{ type: "push", autoPrompt: false }] } }
      });
      sdk = OneSignal;
      sdk.User.PushSubscription.addEventListener("change", updateButton);
      updateButton();
    } catch {
      statusLine.textContent = "تعذّر تجهيز الإشعارات الآن.";
    }
  });
  const script = document.createElement("script");
  script.src = "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";
  script.defer = true;
  script.onerror = () => { statusLine.textContent = "تعذّر تحميل خدمة الإشعارات."; };
  document.head.appendChild(script);
}

async function registerForLaunch(event) {
  event.preventDefault();
  if (event.currentTarget.matches("[data-register]")) {
    document.querySelector("#notify").scrollIntoView({ behavior: "smooth" });
  }
  if (busy) return;
  if (sdk?.User.PushSubscription.id && sdk.User.PushSubscription.optedIn) {
    updateButton();
    return;
  }
  if (!window.isSecureContext) {
    statusLine.textContent = "افتح الموقع عبر HTTPS لتفعيل الإشعارات.";
    return;
  }
  if (!ONESIGNAL_APP_ID || !sdk) {
    statusLine.textContent = "إشعارات الإطلاق غير متاحة بعد. يرجى العودة لاحقًا.";
    return;
  }
  if (!sdk.Notifications.isPushSupported()) {
    statusLine.textContent = "هذا المتصفح لا يدعم الإشعارات. على iPhone قد تحتاج لإضافة الموقع إلى الشاشة الرئيسية أولًا.";
    return;
  }
  if (Notification.permission === "denied") {
    statusLine.textContent = "الإشعارات محظورة. يمكنك السماح بها من إعدادات الموقع في المتصفح.";
    return;
  }
  busy = true;
  updateButton();
  statusLine.textContent = "جارٍ طلب الإذن…";
  try {
    await sdk.User.PushSubscription.optIn();
    if (!sdk.User.PushSubscription.optedIn || !sdk.User.PushSubscription.id) {
      statusLine.textContent = "لم يكتمل التفعيل بعد. تحقّق من إذن الإشعارات.";
    }
  } catch {
    statusLine.textContent = "تعذّر تفعيل الإشعارات. حاول لاحقًا.";
  } finally {
    busy = false;
    updateButton();
  }
}

button.addEventListener("click", registerForLaunch);
document.querySelectorAll("[data-register]").forEach(link => {
  link.addEventListener("click", registerForLaunch);
});
