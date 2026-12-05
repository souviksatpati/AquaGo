const { spawn } = require('child_process');
const fs = require('fs');

const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new',
  '--remote-debugging-port=9229',
  '--window-size=1280,950',
  '--hide-scrollbars',
  'http://localhost:5173'
]);

setTimeout(async () => {
  try {
    const res = await fetch('http://127.0.0.1:9229/json');
    const tabs = await res.json();
    const tab = tabs.find(t => t.url.includes('localhost:5173')) || tabs[0];
    const wsUrl = tab.webSocketDebuggerUrl;
    
    const ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      // 1. Skip loader
      ws.send(JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: {
          expression: `sessionStorage.setItem('aquago_sea_loaded', 'true');`
        }
      }));
    };

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id === 1) {
        // Wait 2.5s for initial render to finish
        setTimeout(() => {
          ws.send(JSON.stringify({
            id: 2,
            method: 'Page.captureScreenshot',
            params: { format: 'png' }
          }));
        }, 2500);
      } else if (msg.id === 2) {
        fs.writeFileSync('clean_desktop_home_v2.png', Buffer.from(msg.result.data, 'base64'));
        console.log('Saved clean_desktop_home_v2.png');

        // Go to Admin login
        ws.send(JSON.stringify({
          id: 3,
          method: 'Runtime.evaluate',
          params: { expression: `window.location.href = '/login/admin';` }
        }));
      } else if (msg.id === 3) {
        setTimeout(() => {
          ws.send(JSON.stringify({
            id: 4,
            method: 'Page.captureScreenshot',
            params: { format: 'png' }
          }));
        }, 1500);
      } else if (msg.id === 4) {
        fs.writeFileSync('clean_desktop_admin_v2.png', Buffer.from(msg.result.data, 'base64'));
        console.log('Saved clean_desktop_admin_v2.png');

        // Go to Partner login
        ws.send(JSON.stringify({
          id: 5,
          method: 'Runtime.evaluate',
          params: { expression: `window.location.href = '/login/partner';` }
        }));
      } else if (msg.id === 5) {
        setTimeout(() => {
          ws.send(JSON.stringify({
            id: 6,
            method: 'Page.captureScreenshot',
            params: { format: 'png' }
          }));
        }, 1500);
      } else if (msg.id === 6) {
        fs.writeFileSync('clean_desktop_partner.png', Buffer.from(msg.result.data, 'base64'));
        console.log('Saved clean_desktop_partner.png');

        // Go to Customer signup
        ws.send(JSON.stringify({
          id: 7,
          method: 'Runtime.evaluate',
          params: { expression: `window.location.href = '/register/customer';` }
        }));
      } else if (msg.id === 7) {
        setTimeout(() => {
          ws.send(JSON.stringify({
            id: 8,
            method: 'Page.captureScreenshot',
            params: { format: 'png' }
          }));
        }, 1500);
      } else if (msg.id === 8) {
        fs.writeFileSync('clean_desktop_customer_signup.png', Buffer.from(msg.result.data, 'base64'));
        console.log('Saved clean_desktop_customer_signup.png');

        chromeProc.kill();
        process.exit(0);
      }
    };
  } catch (err) {
    console.error('Error in recapture:', err);
    chromeProc.kill();
    process.exit(1);
  }
}, 2000);
