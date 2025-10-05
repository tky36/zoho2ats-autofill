// Zoho API設定
const CLIENT_ID = "1000.C18ZMYP6JHOEL5WI97PUF0MJA5SN6C";
const CLIENT_SECRET = "462f710957810aadcd7a2bea2aaeb25f5db2806070";
const REFRESH_TOKEN = "1000.f192af113f15996d2f3969a3be540425.5b179c828a5962327e026288d176168f";
const ZOHO_DOMAIN = "https://www.zohoapis.jp";

async function getAccessToken() {
  const url = `https://accounts.zoho.jp/oauth/v2/token`;
  const params = new URLSearchParams({
    refresh_token: REFRESH_TOKEN,
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    grant_type: "refresh_token"
  });

  const res = await fetch(url, { method: "POST", body: params });
  const data = await res.json();
  return data.access_token;
}

async function fetchJobSeeker(recordId) {
  const accessToken = await getAccessToken();
  const url = `${ZOHO_DOMAIN}/crm/v2/jobSeeker/${recordId}`;

  const res = await fetch(url, {
    headers: { Authorization: `Zoho-oauthtoken ${accessToken}` }
  });

  const data = await res.json();
  return data; // 1件返ってくる想定
}

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.action === "fetchFromZoho") {
    (async () => {
      try {
        const record = await fetchJobSeeker(req.recordId);

        // ATS画面に送信
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        // content.js を確実に注入
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["content.js"]
        });

        // ATS名を含めてメッセージ送信
        chrome.tabs.sendMessage(tab.id, { action: "fillATS", record, atsName: req.atsName });

        sendResponse({ success: true, record });
      } catch (err) {
        console.error("Zoho取得エラー", err);
        sendResponse({ success: false, error: err.message });
      }
    })();
    return true;
  }
});
