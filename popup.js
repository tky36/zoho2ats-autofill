document.getElementById("fetchBtn").addEventListener("click", async () => {
  const recordId = document.getElementById("recordId").value.trim();
  const atsName = document.getElementById("atsSelect").value;

  if (!recordId) {
    alert("レコードIDを入力してください");
    return;
  }

    if (!atsName) {
    alert("ATSが判別できません");
    return;
  }

  chrome.runtime.sendMessage(
    { action: "fetchFromZoho", recordId, atsName },
    (response) => {
      if (chrome.runtime.lastError) {
        alert("拡張機能の通信エラー: " + chrome.runtime.lastError.message);
        return;
      }
      if (response?.error) {
        alert("Zoho APIエラー: " + response.error);
      } else {
        alert("Zohoから取得成功: " + JSON.stringify(response));
      }
    }
  );
});

document.addEventListener("DOMContentLoaded", async () => {
  const atsSelect = document.getElementById("atsSelect");

  // 現在のタブURLを取得
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab.url || "";

  // console.log("現在のURL:", url);

  // URLに応じてATSを自動判定
  if (url.includes("rikunabi")) {
    atsSelect.value = "rikunabi";
  } else if (url.includes("hrmos")) {
    atsSelect.value = "HRMOS";
  } else {
    atsSelect.value = ""; // 判別できなければ空にする
  }
});