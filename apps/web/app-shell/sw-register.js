/* offline support: only where /sw.js is served (app.capitolreceipts.com, its Vercel previews and the phone app).
   The public pages on www.capitolreceipts.com come from the same code but that host has no /sw.js, so skip them. */
if('serviceWorker' in navigator&&!/localhost|127\.0\.0\.1/.test(location.hostname)&&!/^(www\.)?capitolreceipts\.com$/.test(location.hostname))addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
