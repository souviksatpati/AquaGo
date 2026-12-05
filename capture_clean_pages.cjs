const { spawn } = require('child_process');
const fs = require('fs');

const chromeProc = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  '--headless=new',
  '--remote-debugging-port=9228',
  '--window-size=1280,900',
  '--hide-scrollbars',
  'http://localhost:5173'
]);

setTimeout(async () => {
  try {
    const res = await fetch('http://127.0.0.1:9228/json');
    const tabs = await res.json();
    const tab = tabs.find(t => t.url.includes('localhost:5173')) || tabs[0];
    const wsUrl = tab.webSocketDebuggerUrl;
    
    const ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      // 1. Skip loader and reload to home
      ws.send(JSON.stringify({
        id: 1,
        method: 'Runtime.evaluate',
        params: {
          expression: `sessionStorage.setItem('aquago_sea_loaded', 'true'); window.location.href = 'http://localhost:5173/';`
        }
      }));
    };

    let step = 1;
    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id === 1) {
        // Wait 1.5s after load
        setTimeout(() => {
          ws.send(JSON.stringify({
            id: 2,
            method: 'Page.captureScreenshot',
            params: { format: 'png' }
          }));
        }, 1500);
      } else if (msg.id === 2) {
        fs.writeFileSync('clean_desktop_home.png', Buffer.from(msg.result.data, 'base64'));
        console.log('Saved clean_desktop_home.png');

        // Emulate Mobile 390x844
        ws.send(JSON.stringify({
          id: 3,
          method: 'Emulation.setDeviceMetricsOverride',
          params: { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }
        }));
      } else if (msg.id === 3) {
        setTimeout(() => {
          ws.send(JSON.stringify({
            id: 4,
            method: 'Page.captureScreenshot',
            params: { format: 'png' }
          }));
        }, 600);
      } else if (msg.id === 4) {
        fs.writeFileSync('clean_mobile_home.png', Buffer.from(msg.result.data, 'base64'));
        console.log('Saved clean_mobile_home.png');

        // Reset to desktop and navigate to /login/customer
        ws.send(JSON.stringify({
          id: 5,
          method: 'Emulation.setDeviceMetricsOverride',
          params: { width: 1280, height: 850, deviceScaleFactor: 1, mobile: false }
        }));
      } else if (msg.id === 5) {
        ws.send(JSON.stringify({
          id: 6,
          method: 'Runtime.evaluate',
          params: { expression: `window.location.href = 'http://localhost:5173/login/customer';` }
        }));
      } else if (msg.id === 6) {
        setTimeout(() => {
          ws.send(JSON.stringify({
            id: 7,
            method: 'Page.captureScreenshot',
            params: { format: 'png' }
          }));
        }, 1200);
      } else if (msg.id === 7) {
        fs.writeFileSync('clean_desktop_auth_customer.png', Buffer.from(msg.result.data, 'base64'));
        console.log('Saved clean_desktop_auth_customer.png');

        // Emulate Mobile Customer Auth
        ws.send(JSON.stringify({
          id: 8,
          method: 'Emulation.setDeviceMetricsOverride',
          params: { width: 390, height: 844, deviceScaleFactor: 1, mobile: true }
        }));
      } else if (msg.id === 8) {
        setTimeout(() => {
          ws.send(JSON.stringify({
            id: 9,
            method: 'Page.captureScreenshot',
            params: { format: 'png' }
          }));
        }, 600);
      } else if (msg.id === 9) {
        fs.writeFileSync('clean_mobile_auth_customer.png', Buffer.from(msg.result.data, 'base64'));
        console.log('Saved clean_mobile_auth_customer.png');

        // Navigate to /login/admin
        ws.send(JSON.stringify({
          id: 10,
          method: 'Emulation.setDeviceMetricsOverride',
          params: { width: 1280, height: 850, deviceScaleFactor: 1, mobile: false }
        }));
      } else if (msg.id === 10) {
        ws.send(JSON.stringify({
          id: 11,
          method: 'Runtime.evaluate',
          params: { expression: `window.location.href = 'http://localhost:5173/login/admin';` }
        }));
      } else if (msg.id === 11) {
        setTimeout(() => {
          ws.send(JSON.stringify({
            id: 12,
            method: 'Page.captureScreenshot',
            params: { format: 'png' }
          }));
        }, 1200);
      } else if (msg.id === 12) {
        fs.writeFileSync('clean_desktop_auth_admin.png', Buffer.from(msg.result.data, 'base64'));
        console.log('Saved clean_desktop_auth_admin.png');

        chromeProc.kill();
        process.exit(0);
      }
    };
  } catch (err) {
    console.error('Error in capture:', err);
    chromeProc.kill();
    process.exit(1);
  }
}, 2000);
