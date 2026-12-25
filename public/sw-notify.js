// Service worker eki: sayfadan gelen bildirim isteğini göster
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'NOTIFY') {
    self.registration.showNotification(e.data.title, {
      body: e.data.body, icon: './icon-192.png', badge: './icon-192.png', vibrate: [200, 100, 200],
    });
  }
});
