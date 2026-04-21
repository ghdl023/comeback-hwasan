// 화산귀환 - 휴식 타이머 Service Worker

let scheduledTimerId = null;
let scheduledNotifData = null; // { endTime, exerciseName, exerciseId, date }

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("message", (event) => {
  const { type } = event.data;

  if (type === "SCHEDULE_TIMER") {
    const { endTime, exerciseName, exerciseId, date } = event.data;

    if (scheduledTimerId !== null) {
      clearTimeout(scheduledTimerId);
      scheduledTimerId = null;
    }

    scheduledNotifData = { endTime, exerciseName, exerciseId, date };
    const delay = endTime - Date.now();

    if (delay <= 0) {
      showTimerNotification(scheduledNotifData);
      scheduledNotifData = null;
      return;
    }

    const notifyPromise = new Promise((resolve) => {
      scheduledTimerId = setTimeout(() => {
        showTimerNotification(scheduledNotifData);
        scheduledTimerId = null;
        scheduledNotifData = null;
        resolve();
      }, delay);
    });

    event.waitUntil(notifyPromise);
  }

  if (type === "CANCEL_TIMER") {
    if (scheduledTimerId !== null) {
      clearTimeout(scheduledTimerId);
      scheduledTimerId = null;
    }
    scheduledNotifData = null;
  }

  if (type === "GET_REMAINING") {
    if (scheduledNotifData?.endTime != null) {
      const remaining = Math.max(0, Math.ceil((scheduledNotifData.endTime - Date.now()) / 1000));
      event.source?.postMessage({ type: "REMAINING_TIME", remaining, endTime: scheduledNotifData.endTime });
    } else {
      event.source?.postMessage({ type: "REMAINING_TIME", remaining: null, endTime: null });
    }
  }
});

function showTimerNotification({ exerciseName, exerciseId, date }) {
  const title = "휴식 완료! 💪";
  const body = exerciseName ? `${exerciseName} - 다음 세트를 시작하세요` : "다음 세트를 시작하세요";

  self.registration.showNotification(title, {
    body,
    icon: "/icon-192x192.png",
    badge: "/favicon-32x32.png",
    image: "/images/good.png",
    vibrate: [200, 100, 200, 100, 200],
    tag: "rest-timer",
    renotify: true,
    requireInteraction: false,
    silent: false,
    data: { exerciseId, date }, // 클릭 시 세트 에디터 진입에 사용
  });
}

// ─── 알림 클릭 → 세트 에디터 바로 진입 ──────────────────────────────────────
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const { exerciseId, date } = event.notification.data || {};

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // 이미 앱이 열려있는 경우 (백그라운드) → 포커스 + 메시지로 세트 에디터 오픈
        for (const client of clientList) {
          client.postMessage({ type: "OPEN_SET_EDITOR", exerciseId, date });
          return client.focus();
        }

        // 앱이 완전히 닫혀있는 경우 → URL 파라미터로 세트 에디터 오픈
        const url = exerciseId && date
          ? `/?open_exercise=${encodeURIComponent(exerciseId)}&date=${encodeURIComponent(date)}`
          : "/";
        return self.clients.openWindow(url);
      })
  );
});
