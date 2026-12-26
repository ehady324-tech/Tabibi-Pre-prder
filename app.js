const ONESIGNAL_APP_ID = "b5186f35-9e0f-4388-985d-1b74f43ebe46";

const button = document.querySelector("#enable-notifications");
const statusLine = document.querySelector("#status");
const registerLinks = document.querySelectorAll("[data-register]");

let sdk = null;
let busy = false;

// أنيميشن ظهور العناصر
if (
  "IntersectionObserver" in window &&
  !matchMedia("(prefers-reduced-motion: reduce)").matches
) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      entry.target.classList.toggle(
        "visible",
        entry.isIntersecting
      );
    });
  }, { threshold: 0.08 });

  document.querySelectorAll(".reveal").forEach(el => {
    el.classList.add("ready");
    observer.observe(el);
  });
}

// تحديث حالة التسجيل
function updateButton() {
  const subscribed = Boolean(
    sdk?.User.PushSubscription.id &&
    sdk.User.PushSubscription.optedIn
  );

  button.disabled = busy || subscribed;

  button.textContent = subscribed
    ? "التسجيل مفعّل ✓"
    : "التسجيل المسبق ←";

  registerLinks.forEach(link => {
    if (subscribed) {
      link.textContent = "التسجيل مفعّل ✓";
    }
  });

  if (subscribed) {
    statusLine.textContent =
      "تم تفعيل إشعارات الإطلاق لهذا المتصفح.";
  }
}

// تحميل OneSignal على الموقع المنشور
if (window.isSecureContext && location.protocol === "https:") {
  window.OneSignalDeferred =
    window.OneSignalDeferred || [];

  window.OneSignalDeferred.push(async OneSignal => {
    try {
      const base = new URL("./", location.href);

      await OneSignal.init({
        appId: ONESIGNAL_APP_ID,

        serviceWorkerPath:
          base.pathname.slice(1) +
          "OneSignalSDKWorker.js",

        serviceWorkerParam: {
          scope: base.pathname
        },

        notifyButton: {
          enable: false
        },

        promptOptions: {
          slidedown: {
            prompts: [{
              type: "push",
              autoPrompt: false
            }]
          }
        }
      });

      sdk = OneSignal;

      sdk.User.PushSubscription.addEventListener(
        "change",
        updateButton
      );

      updateButton();
    } catch (error) {
      statusLine.textContent =
        "تعذّر تجهيز الإشعارات. حاول لاحقًا.";
      console.error(error);
    }
  });

  const script = document.createElement("script");

  script.src =
    "https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";

  script.defer = true;

  script.onerror = () => {
    statusLine.textContent =
      "تعذّر تحميل خدمة الإشعارات.";
  };

  document.head.appendChild(script);
}

// طلب الإذن عند ضغط التسجيل المسبق
async function registerForLaunch(event) {
  event.preventDefault();

  if (event.currentTarget.matches("[data-register]")) {
    document.querySelector("#notify")?.scrollIntoView({
      behavior: "smooth"
    });
  }

  if (busy) return;

  if (
    sdk?.User.PushSubscription.id &&
    sdk.User.PushSubscription.optedIn
  ) {
    updateButton();
    return;
  }

  if (location.protocol !== "https:") {
    statusLine.textContent =
      "افتح الموقع المنشور عبر HTTPS لتفعيل الإشعارات.";
    return;
  }

  if (!sdk) {
    statusLine.textContent =
      "الإشعارات غير جاهزة حاليًا. حاول بعد قليل.";
    return;
  }

  if (!sdk.Notifications.isPushSupported()) {
    statusLine.textContent =
      "المتصفح لا يدعم الإشعارات حاليًا.";
    return;
  }

  if (Notification.permission === "denied") {
    statusLine.textContent =
      "الإشعارات محظورة. فعّلها من إعدادات الموقع في المتصفح.";
    return;
  }

  busy = true;
  button.disabled = true;
  statusLine.textContent = "جارٍ طلب إذن الإشعارات…";

  try {
    await sdk.User.PushSubscription.optIn();

    if (
      !sdk.User.PushSubscription.id ||
      !sdk.User.PushSubscription.optedIn
    ) {
      statusLine.textContent =
        "لم يكتمل التفعيل بعد. تحقق من إذن الإشعارات.";
    }
  } catch (error) {
    statusLine.textContent =
      "تعذّر تفعيل الإشعارات. حاول مرة أخرى.";
    console.error(error);
  } finally {
    busy = false;
    updateButton();
  }
}

button?.addEventListener("click", registerForLaunch);

registerLinks.forEach(link => {
  link.addEventListener("click", registerForLaunch);
});
