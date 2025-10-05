function toHiragana(kana) {
  return kana.replace(/[\u30a1-\u30f6]/g, function (match) {
    // カタカナをひらがなに変換する
    const unicodeOffset = 0x60;
    const code = match.charCodeAt(0);
    return String.fromCharCode(code - unicodeOffset);
  });
}

function normalize(s) {
  return s.replace(/\s/g, ""); // すべての空白や改行を除去
}

// 要素を赤枠でハイライトしてスクロール（何度呼んでも安全）
function highlightElement(el) {
  if (!el) return;
  el.style.outline = "3px solid #f44336";
  el.style.outlineOffset = "2px";
  try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
}

// 既存のバナーがあれば削除して新規表示
function showWarningBanner(warnings) {
  if (!warnings || warnings.length === 0) return;

  // 既にあるバナーは除去
  const EXISTING_ID = "ats-warning-banner";
  const prev = document.getElementById(EXISTING_ID);
  if (prev) prev.remove();

  // メッセージ作成（フィールド名の一覧）
  const lines = warnings.map(w => `・${w.key}`);
  const message = `以下の項目にzohoデータが見つかりませんでした:\n` + lines.join("\n");

  // バナーDOM
  const banner = document.createElement("div");
  banner.id = EXISTING_ID;
  banner.style.position = "fixed";
  banner.style.top = "12px";
  banner.style.left = "50%";
  banner.style.transform = "translateX(-50%)";
  banner.style.zIndex = "2147483647";
  banner.style.background = "#fff8e1";
  banner.style.color = "#333";
  banner.style.border = "1px solid #ffd54f";
  banner.style.boxShadow = "0 3px 10px rgba(0,0,0,0.2)";
  banner.style.padding = "12px 16px";
  banner.style.borderRadius = "6px";
  banner.style.fontSize = "13px";
  banner.style.maxWidth = "90%";
  banner.style.whiteSpace = "pre-wrap";
  banner.style.lineHeight = "1.4";

  banner.textContent = message;

  // 閉じるボタン
  const btn = document.createElement("button");
  btn.textContent = "閉じる";
  btn.style.marginLeft = "12px";
  btn.style.padding = "4px 8px";
  btn.style.border = "none";
  btn.style.background = "#f44336";
  btn.style.color = "#fff";
  btn.style.borderRadius = "4px";
  btn.style.cursor = "pointer";

  btn.addEventListener("click", () => banner.remove());

  // バナーにボタンを追加（改行してから）
  const container = document.createElement("div");
  container.style.display = "flex";
  container.style.alignItems = "center";
  container.style.justifyContent = "space-between";
  container.style.gap = "12px";

  const msgDiv = document.createElement("div");
  msgDiv.style.flex = "1";
  msgDiv.style.whiteSpace = "pre-wrap";
  msgDiv.textContent = message;

  container.appendChild(msgDiv);
  container.appendChild(btn);

  banner.innerHTML = ""; // 初期テキストクリア
  banner.appendChild(container);

  document.body.appendChild(banner);
}


function setSelectValue(selectEl, val) {
  if (!selectEl) {
    // alert("❌ selectEl が null です。セレクタが正しいか確認してください。");
    return;
  }
  // alert("✅ selectEl を取得:", selectEl);

  // option一覧を出力
  // alert("📌 options:", Array.from(selectEl.options).map(o => ({
  //   value: o.value,
  //   text: o.textContent.trim()
  // })));

  let finalValue = null;

  // value でマッチ確認
  const hasValue = Array.from(selectEl.options).some(o => o.value == String(val));
  // alert("🔍 hasValue?", hasValue, "探している val=", val);

  if (hasValue) {
    finalValue = String(val);
  } else {
    const match = Array.from(selectEl.options).find(o => o.textContent.trim() == String(val));
    if (match) {
      finalValue = match.value;
      // alert("🔍 text マッチ:", val, "→ value=", match.value);
    } else {
      // alert("❌ val に一致する option が見つかりません");
      return;
    }
  }

  // setter を取得して実行
  const setter = Object.getOwnPropertyDescriptor(
    window.HTMLSelectElement.prototype,
    "value"
  ).set;
  // alert("✅ setter が存在する?", !!setter);

  setter.call(selectEl, finalValue);
  // alert("✅ 値をセットしました:", selectEl.value);

  // イベント発火
  selectEl.dispatchEvent(new Event("input", { bubbles: true }));
  selectEl.dispatchEvent(new Event("change", { bubbles: true }));
  console.log("📢 イベントを発火しました");
}

function setNativeValue(element, value) {
  const prototype = element instanceof HTMLTextAreaElement
    ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype;

  const setter = Object.getOwnPropertyDescriptor(prototype, "value").set;
  setter.call(element, value);

  element.dispatchEvent(new Event("input", { bubbles: true }));
}



// --- 汎用ヘルパー ---
function applyOrWarn(el, value, key, warnings) {
  if (el) {
    // value が存在するならセット。0 等を許容したい場合は value === 0 を許可している
    if (value || value === 0) {
      setNativeValue(el, value);
    } else {
      warnings.push({ key: key, el: el });
      // highlightElement(el);
      console.warn(`Warning pushed: ${key} (データなし)`);
    }
  } else {
    // 要素自体が見つからない場合も警告配列に入れておく（el は null）
    warnings.push({ key: key, el: null });
    console.warn(`Element not found for: ${key}`);
  }
}




// function setSelectValue(selectElement, value) {
//   // selectElementから、指定されたvalueを持つoptionを探す
//   const option = Array.from(selectElement.options).find(option => option.value === value);

//   // optionが見つかれば、そのオプションを選択
//   if (option) {
//     selectElement.value = option.value;
//     // 必要なら、inputイベントを発火して変更を反映させる
//     selectElement.dispatchEvent(new Event('input', { bubbles: true }));
//   }
// }

chrome.runtime.onMessage.addListener((req, sender, sendResponse) => {
  if (req.action === "fillATS") {
    const record = req.record;
    const atsName = req.atsName;
    const data = record.data && record.data[0];
    if (!data) {
      console.error("Zoho record is empty", record);
      return;
    }

    const warnings = [];
    try{
    if (atsName === "rikunabi") {
      
      // -------------- 置き換え用コード（rikunabi ブロック内に入れる） --------------
       // onMessage の中でまだ初期化していなければここで

      // 1) ページ要素を先に全部取得（const で）
      const nameInput = document.querySelector('input[name="name"]');
      const rubyInput = document.querySelector('input[name="ruby"]');
      const emailInput = document.querySelector('input[name="email"]');
      const companyInput = document.querySelector('input[name="company"]');
      const yearInput = document.querySelector('input[name="year"]');
      const monthInput = document.querySelector('input[name="month"]');
      const dayInput = document.querySelector('input[name="day"]');

      // 3) 順に適用（データが無ければ warnings に入れてハイライト）
      applyOrWarn(nameInput, data.Name, "氏名", warnings);
      applyOrWarn(rubyInput, data.kana, "フリガナ", warnings);
      applyOrWarn(emailInput, data.Email, "メールアドレス", warnings);
      applyOrWarn(companyInput, data.field50, "直近の会社名", warnings);

      // 生年月日はまとめて扱う（年/月/日 が見つからない or data.birth がない場合の警告）
      if (data.birth) {
        const [y, m, d] = data.birth.split("-");
        // それぞれの要素が存在すればセット、無ければ warnings に
        applyOrWarn(yearInput, y, "生年月日（年）", warnings);
        applyOrWarn(monthInput, m, "生年月日（月）", warnings);
        applyOrWarn(dayInput, d, "生年月日（日）", warnings);
      } else {
        // data.birth 自体が無ければ、該当要素があれば警告を出す（要素が無ければ要素未検出の警告）
        applyOrWarn(yearInput, null, "生年月日（年）", warnings);
        applyOrWarn(monthInput, null, "生年月日（月）", warnings);
        applyOrWarn(dayInput, null, "生年月日（日）", warnings);
      }

      // 4) 最後に warnings を確認してバナー表示等
      if (warnings.length > 0) {
        console.log("WARNINGS:", warnings);
        console.table(warnings.map(w => ({ key: w.key, hasEl: !!w.el })));
        showWarningBanner(warnings);
      } else {
        console.log("All fields processed. No warnings.");
      }

      console.log("ZohoデータをATSに入力しました");
    }else if(atsName=="HRMOS"){
      const activeCompany = document.querySelector('a.is-active span.normal')?.textContent.trim();
      console.log("現在選択中の企業:", activeCompany);
      

      // --- 先に要素をまとめて取得 ---
      const nameInput = document.querySelector('input[placeholder="例）田中 太郎"]');
      const rubyInput = document.querySelector('input[placeholder="例）たなか たろう"]');
      const zipInput = document.querySelector('input[placeholder="例）150-0002"]');
      const addr1Input = document.querySelector('input[placeholder="例）東京都渋谷区渋谷2-15-1"]');
      const addr2Input = document.querySelector('input[placeholder="例）クロスタワー12F"]');
      const emailInput = document.querySelector('input[placeholder="メールアドレス"]');
      const telInput = document.querySelector('input[placeholder="電話番号"]');
      const companyInput = document.querySelector('input[placeholder="例）株式会社ビズリーチ"]');
      const deptInput = document.querySelector('input[placeholder="例）人事部"]');
      const majorInput = document.querySelector('input[placeholder="例）経済学部経済学科、普通科など"]');
      // ... 必要なら他の要素も同様に列挙 ...

      // --- data 側の整形（例：フリガナをひらがなに） ---
      let kana = data.kana || "";
      if (/^[ァ-ヶー\s\u3000]+$/.test(kana)) {
        kana = toHiragana(kana);
      }

      // --- 順に適用（data が無ければ警告に飛ぶ） ---

      
      // --- 全項目に対して applyOrWarn を実行 ---
      applyOrWarn(nameInput, data.Name, "氏名", warnings);
      applyOrWarn(rubyInput, kana, "フリガナ", warnings);
      applyOrWarn(zipInput, data.field112, "郵便番号", warnings);
      applyOrWarn(addr1Input, data.field113, "住所（市区町村）", warnings);
      applyOrWarn(addr2Input, data.field114, "住所（建物等）", warnings);
      applyOrWarn(emailInput, data.Email, "メールアドレス", warnings);
      applyOrWarn(telInput, data.tel, "電話番号", warnings);
      applyOrWarn(companyInput, data.field50, "直近の会社名", warnings);
      applyOrWarn(deptInput, data.field86, "部署・役職名", warnings);
      applyOrWarn(majorInput, data.field117, "学部・学科", warnings);

      // --- （必要なら）最後に warnings の中身を出力して確認 ---
      // console.log("DEBUG warnings:", warnings);
      // console.table(warnings.map(w => ({ key: w.key, hasEl: !!w.el })));

      // const nameInput = document.querySelector('input[placeholder="例）田中 太郎"]');
      // if (nameInput) {
      //   setNativeValue(nameInput, data.Name);
      // }

      // // Zohoから取得した data.kana を処理
      // let kana = data.kana || "";

      // // カタカナとスペースのみならひらがなに変換
      // if (/^[ァ-ヶー\s\u3000]+$/.test(kana)) {
      //   kana = toHiragana(kana);
      // }

      // const rubyInput = document.querySelector('input[placeholder="例）たなか たろう"]');
      // if (rubyInput) {
      //   setNativeValue(rubyInput, kana);
      // }

      // if (data.field112) {
      //   const juusyo = document.querySelector('input[placeholder="例）150-0002"]');
      //   if (data.field112) setNativeValue(juusyo, data.field112);
      // }
      // if (data.field113) {
      //   const juusyo = document.querySelector('input[placeholder="例）東京都渋谷区渋谷2-15-1"]');
      //   if (data.field113) setNativeValue(juusyo, data.field113);
      // }
      // if (data.field114) {
      //   const juusyo = document.querySelector('input[placeholder="例）クロスタワー12F"]');
      //   if (data.field114) setNativeValue(juusyo, data.field114);
      // }


      //       // メールアドレス
      // if (data.Email) {
      //   const emailInput = document.querySelector('input[placeholder="メールアドレス"]');
      //   if (emailInput) setNativeValue(emailInput, data.Email);
      // }

      // if (data.tel) {
      //   const emailInput = document.querySelector('input[placeholder="電話番号"]');
      //   if (emailInput) setNativeValue(emailInput, data.tel);
      // }

      // // 直近の会社名
      // if (data.field50) {
      //   const companyInput = document.querySelector('input[placeholder="例）株式会社ビズリーチ"]');
      //   if (companyInput) setNativeValue(companyInput, data.field50);
      // }
      // if (data.field86) {
      //   // fillOrWarn('input[placeholder="例）人事部"]', data.field86, "部署名", warnings);
      //   const companyInput = document.querySelector('input[placeholder="例）人事部"]');
      //   if (companyInput){
      //      setNativeValue(companyInput, data.field86);
      //   }
      // }
      // if (data.field117) {
      //   const companyInput = document.querySelector('input[placeholder="例）経済学部経済学科、普通科など"]');
      //   if (companyInput) setNativeValue(companyInput, data.field117);
      // }
      

      const ths = document.querySelectorAll("th");
      let targetSelect = null;

      ths.forEach(th => {
          const text = normalize(th.textContent);
          // alert(text);

        if (text.includes("性別")) {
          // alert("b");
          const td = th.nextElementSibling;
          if (td) {
            const labels = document.querySelectorAll('label');
            if(data.field110){
            labels.forEach(label => {
              if (label.textContent.includes("男性")&&data.field110=="男性") {
                const input = label.querySelector('input[type="radio"]');
                if (input) input.click();
              }
              if (label.textContent.includes("女性")&&data.field110=="女性") {
                const input = label.querySelector('input[type="radio"]');
                if (input) input.click();
              }
            });
          }else{
            warnings.push({ key: "性別", el: td });
                // highlightElement(schoolname);
          }
          }
        }
        if (text.includes("現給与")) {
          // alert("b");
          const td = th.nextElementSibling;
          if (td) {
            salarySelect = td.querySelector("select");
            if (salarySelect) {
              // 例: 時給 (value="1")
              
              setSelectValue(salarySelect, "4: YAR");

              // 例: 表示テキスト「日給」で選択する場合
              // setSelectValue(targetSelect, "日給");
            }
          }
        }
        if (text.includes("会社名")) {
          // alert("a");
          const td = th.nextElementSibling;
          if (td) {
            companyname = td.querySelector("input");
            if (companyname) {
              // 例: 時給 (value="1")
              if(data.field50){
                setNativeValue(companyname, data.field50);
              }else{
                warnings.push({ key: "会社名", el: companyname });
                highlightElement(companyname);
              }

            }
          }
        }
        if (text.includes("部署・役職名")) {
          // alert("a");
          const td = th.nextElementSibling;
          if (td) {
            companyclass = td.querySelector("input");
            if (companyclass) {
              // 例: 時給 (value="1")
              if(data.field86){
                setNativeValue(companyclass, data.field86);
              }else{
                warnings.push({ key: "部署・役職名", el: companyclass });
                highlightElement(companyclass);
              }
            }
          }
        }
        if (text.includes("生年月日")) {
          const td = th.nextElementSibling;
            if (td) {
              if (data.birth) {
                const [year, monthRaw, dayRaw] = data.birth.split('-');
                // 先頭ゼロの扱い（option に合わせて 01 or 1 どちらでも拾えるよう、まずはそのまま）
                const month = String(Number(monthRaw)); // "04" → "4"
                const day   = String(Number(dayRaw));   // "07" → "7"
              td.querySelectorAll("span").forEach(span => {
                const label = span.textContent.trim();
                const select = span.previousElementSibling?.querySelector("select");
                if (select) {
                  if (label === "年") {
                    // alert("a");
                    setSelectValue(select, 2011-year+": "+year); // 1990年
                  } else if (label === "月") {
                    setSelectValue(select, month+": "+month); // 5月
                  } else if (label === "日") {
                    setSelectValue(select, day+": "+day); // 20日
                  }
                }
              });
            }else{
              warnings.push({ key: "生年月日", el: td });
              // highlightElement(schoolname);
            }
      }
        }
        if (text.includes("学校名")) {
          // alert("a");
          const td = th.nextElementSibling;
          if (td) {
            schoolname = td.querySelector("input");
            if (schoolname) {
              // 例: 時給 (value="1")
              if(data.field51){
                setNativeValue(schoolname, data.field51);
              }else{
                warnings.push({ key: "学校名", el: schoolname });
                highlightElement(schoolname);
              }
              

            }
          }
        }
        if (text.includes("現年収（単位：万円）")) {
          // alert("a");
          const td = th.nextElementSibling;
          if (td) {
            schoolname = td.querySelector("input");
            if (schoolname) {
              // 例: 時給 (value="1")
              if(data.field28){
                setNativeValue(schoolname, data.field28);
              }else{
                warnings.push({ key: "現年収", el: schoolname });
                highlightElement(schoolname);
              }
              

            }
          }
        }
        if (text.includes("経験社数")) {
          // alert("a");
          const td = th.nextElementSibling;
          if (td) {
            schoolname = td.querySelector("select");
            if (schoolname) {
              // 例: 時給 (value="1")
              if(data.field54){
                setNativeValue(schoolname, data.field54);
              }else{
                warnings.push({ key: "経験社数", el: schoolname });
                highlightElement(schoolname);
              }
              

            }
          }
        }
        if (text.includes("希望する勤務地（都道府県）")) {
          // alert("a");
          const td = th.nextElementSibling;
          if (td) {
            schoolname = td.querySelector("input");
            if (schoolname) {
              // 例: 時給 (value="1")
              if(data.field141){
                setNativeValue(schoolname, data.field141);
              }else{
                warnings.push({ key: "希望勤務地", el: schoolname });
                highlightElement(schoolname);
              }
              

            }
          }
        }
        if (text.includes("希望年収")) {
          // alert("a");
          const td = th.nextElementSibling;
          if (td) {
            schoolname = td.querySelector("input");
            if (schoolname) {
              // 例: 時給 (value="1")
              if(data.desired_first_year_salary){
                setNativeValue(schoolname, data.desired_first_year_salary);
              }else{
                warnings.push({ key: "希望年収", el: schoolname });
                highlightElement(schoolname);
              }
              

            }
          }
        }
        if (text.includes("最低希望年収")||text.includes("最低希望年収（最低限キープしたい金額")) {
          // alert("a");
          const td = th.nextElementSibling;
          if (td) {
            schoolname = td.querySelector("input");
            if (schoolname) {
              // 例: 時給 (value="1")
              if(data.field102){
                setNativeValue(schoolname, data.field102);
              }else{
                warnings.push({ key: "最低希望年収", el: schoolname });
                highlightElement(schoolname);
              }

              

            }
          }
        }
        if (text.includes("直近の年収")||text.includes("現在の年収")) {
          // alert("a");
          const td = th.nextElementSibling;
          if (td) {
            salaryarea = td.querySelector("input");
            if (salaryarea) {
              // 例: 時給 (value="1")
              if(data.field28){
                setNativeValue(salaryarea, data.field28);
              }else{
                warnings.push({ key: "現年収", el: salaryarea });
                highlightElement(salaryarea);
              }

            }
          }
        }
        if (text.includes("希望記入欄")) {
          // alert("a");
          const td = th.nextElementSibling;
          if (td) {
            textarea = td.querySelector("textarea");
            if (textarea) {
              // 例: 時給 (value="1")
              if(data.field141){
                if(data.field102){
                  input_text = "希望勤務地："+data.field141+"\n最低希望年収："+data.field102+"万円";
                  setNativeValue(textarea, input_text);
                }else{
                warnings.push({ key: "最低希望年収", el: textarea });
                highlightElement(textarea);
              }
              }else{
                warnings.push({ key: "希望勤務地", el: textarea });
                highlightElement(textarea);
              }

            }
          }
        }
      });

      // もし見つかったら、希望の値をセットする

      const hrm_card_titles = document.querySelectorAll("hrm-card-title");

      hrm_card_titles.forEach(hrm_card_title => {
          const text = normalize(hrm_card_title.textContent);
          if (text.includes("職歴")) {
            const table=hrm_card_title.nextElementSibling;
            
              if (table) {
                const spans = table.querySelectorAll("span");
                const firstSpan = spans[0];
                const secondSpan =spans[1];
                if (firstSpan) {
                  const label = firstSpan.textContent.trim();
                  const select = firstSpan.previousElementSibling?.querySelector("select");
                  if (select) {
                    // console.log("値あり:", data.field123); 
                    if (data.field116) {
                      const [year, monthRaw, dayRaw] = data.field116.split('-');//field116
                      // 先頭ゼロの扱い（option に合わせて 01 or 1 どちらでも拾えるよう、まずはそのまま）
                      const month = String(Number(monthRaw)); // "04" → "4"
                      const day   = String(Number(dayRaw));   // "07" → "7"
                    if (label === "年") {
                      setSelectValue(select, 2026 - year + ": " + year);
                    } else if (label === "月") {
                      setSelectValue(select, month + ": " + month);
                    }
                  }else {
                    // console.log("値なし:", data.field123); 
                  warnings.push({ key: "入社年月", el: firstSpan });
                  // highlightElement(firstSpan);
                }
                }
                
                }
                if (secondSpan) {
                  const label = secondSpan.textContent.trim();
                  const select = secondSpan.previousElementSibling?.querySelector("select");
                  if (select) {
                    // console.log("値あり:", data.field123); 
                    if (data.field116) {
                      const [year, monthRaw, dayRaw] = data.field116.split('-');//field116
                      // 先頭ゼロの扱い（option に合わせて 01 or 1 どちらでも拾えるよう、まずはそのまま）
                      const month = String(Number(monthRaw)); // "04" → "4"
                      const day   = String(Number(dayRaw));   // "07" → "7"
                    if (label === "年") {
                      setSelectValue(select, 2026 - year + ": " + year);
                    } else if (label === "月") {
                      setSelectValue(select, month + ": " + month);
                    }
                  }else {
                    // console.log("値なし:", data.field123); 
                  // warnings.push({ key: "入社年月", el: firstSpan });
                  // highlightElement(secondSpan);
                }
                }
                
                }
                
                  const checkbox = table.querySelector('input[type="checkbox"]');
                if (checkbox && !checkbox.checked) {
                  checkbox.click();
                }
                };
              }
          if (text.includes("学歴")) {
            const table=hrm_card_title.nextElementSibling;              
              if (table) {
                const spans = table.querySelectorAll("span");
                const Span1=spans[0];
                const Span2=spans[1];
                const Span3=spans[3];
                const Span4=spans[4];
                if (Span1) {
                  
                  const label = Span1.textContent.trim();
                  const select = Span1.previousElementSibling?.querySelector("select");
                  if (select) {
                    if (data.field123) {
                      const [year, monthRaw, dayRaw] = data.field123.split('-');//入学　123
                      // 先頭ゼロの扱い（option に合わせて 01 or 1 どちらでも拾えるよう、まずはそのまま）
                      const month = String(Number(monthRaw)); // "04" → "4"
                      // const day   = String(Number(dayRaw));   // "07" → "7"
                      if (label === "年") {
                        setSelectValue(select, 2026 - year + ": " + year);
                      } 
                      // else if (label === "月") {
                      //   setSelectValue(select, month + ": " + month);
                      // }
                    }else {
                  warnings.push({ key: "入学年月", el: select });
                  // highlightElement(select);
                }
                  }
                }
                if (Span2) {
                  
                  const label = Span2.textContent.trim();
                  const select = Span2.previousElementSibling?.querySelector("select");
                  if (select) {
                    if (data.field123) {
                      const [year, monthRaw, dayRaw] = data.field123.split('-');//入学　123
                      // 先頭ゼロの扱い（option に合わせて 01 or 1 どちらでも拾えるよう、まずはそのまま）
                      const month = String(Number(monthRaw)); // "04" → "4"
                      // const day   = String(Number(dayRaw));   // "07" → "7"
                      if (label === "月") {
                        setSelectValue(select, month + ": " + month);
                      }
                    }else {
                  // warnings.push({ key: "入学年月", el: Span2 });
                  // highlightElement(select);
                }
                  }
                }
                if (Span3) {
                  const label = Span3.textContent.trim();
                  const select = Span3.previousElementSibling?.querySelector("select");
                  if (select) {
                    if (data.field129) {
                      // console.log("値あり:", data.field129); 
                      const [year, monthRaw, dayRaw] = data.field129.split('-');//卒業 129
                      // 先頭ゼロの扱い（option に合わせて 01 or 1 どちらでも拾えるよう、まずはそのまま）
                      const month = String(Number(monthRaw)); // "04" → "4"
                      // const day   = String(Number(dayRaw));   // "07" → "7"
                      
                      if (label === "年") {
                        setSelectValue(select, 2036 - year + ": " + year);
                      } else if (label === "月") {
                        setSelectValue(select, month + ": " + month);
                      }
                    }else {
                  // console.log("値なし:", data.field129); 
                  warnings.push({ key: "卒業年月", el: select });
                  // highlightElement(select);
                }
                  }
                }
                
                if (Span4) {
                  const label = Span4.textContent.trim();
                  const select = Span4.previousElementSibling?.querySelector("select");
                  if (select) {
                    if (data.field129) {
                      // console.log("値あり:", data.field129); 
                      const [year, monthRaw, dayRaw] = data.field129.split('-');//卒業 129
                      // 先頭ゼロの扱い（option に合わせて 01 or 1 どちらでも拾えるよう、まずはそのまま）
                      const month = String(Number(monthRaw)); // "04" → "4"
                      // const day   = String(Number(dayRaw));   // "07" → "7"
                      
                      if (label === "年") {
                        setSelectValue(select, 2026 - year + ": " + year);
                      } else if (label === "月") {
                        setSelectValue(select, month + ": " + month);
                      }
                    }else {
                  // console.log("値なし:", data.field129); 
                  // warnings.push({ key: "卒業年月", el: select });
                  // highlightElement(select);
                }
                  }
                }
                
                }
                  
                };
            });


      // if (data.field28) {
      //   const companyInput = document.querySelector('input[placeholder="例）30万円"]');
      //   if (companyInput) setNativeValue(companyInput, data.field28+"万円");
      // }

      const salaryin = document.querySelector('input[placeholder="例）30万円"]');
      if (salaryin) {
        if (data.field28){setNativeValue(salaryin, data.field28+"万円");}
        else{
          warnings.push({ key: "現年収", el: salaryin });
          highlightElement(salaryin);
        }
      }


    }
    if(warnings.length > 0){
      showWarningBanner(warnings);
      console.table(warnings.map(w => ({key: w.key, el: !!w.el})));
    } else {
      console.log("No warnings to show.");
    }
  }catch (err) {
    console.error("Error during fillATS processing:", err);
  }
  }
});
