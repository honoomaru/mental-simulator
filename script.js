/* ===== IDs & Default Values ===== */
const basicIds = ["mental_init", "current_mental", "target_percent"];
const damageIds = ["a1","a2","a3","b1","b2","b3"];
const healIds = ["c1","c2","c3","d1","d2","d3"];
const defaultValues = {
  mental_init: 3000, current_mental: 3000, target_percent: 1,
  a1:0,a2:0,a3:0, b1:1,b2:1,b3:1,
  c1:0,c2:0,c3:0, d1:1,d2:1,d3:1
};

/* ===== Save / Load Inputs ===== */
function saveInputs() {
  const allIds = [...basicIds, ...damageIds, ...healIds];
  const data = {};
  allIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) data[id] = el.value;
  });
  localStorage.setItem("mental_calc_data", JSON.stringify(data));
}

function loadInputs() {
  const saved = localStorage.getItem("mental_calc_data");
  if (!saved) return false;
  const data = JSON.parse(saved);
  Object.keys(data).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = data[id];
  });
  return true;
}

/* ===== Reset ===== */
function resetGroup(ids) {
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el && defaultValues.hasOwnProperty(id)) el.value = defaultValues[id];
  });
  saveInputs();
}
const resetBasic = () => resetGroup(basicIds);
const resetDamage = () => resetGroup(damageIds);
const resetHeal = () => resetGroup(healIds);

/* ===== Helpers ===== */
function syncCurrentMental() {
  const initEl = document.getElementById("mental_init");
  const curEl = document.getElementById("current_mental");
  if (!initEl || !curEl) return;
  curEl.value = Math.max(0, Number(initEl.value));
  saveInputs();
}

function setMental1() {
  const curEl = document.getElementById("current_mental");
  if (curEl) curEl.value = 1;
  saveInputs();
}

function preventNegativeInput(idList) {
  idList.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", () => {
      if (Number(el.value) < 0) el.value = 0;
    });
  });
}

/* ===== Main Calculation ===== */
let storedResults = [];
let displayCount = 10;

function calculate() {
  saveInputs();
  const mental_init = Number(document.getElementById("mental_init").value || 0);
  const current_mental = Number(document.getElementById("current_mental").value || 0);
  const target_percent = Number(document.getElementById("target_percent").value || 0);

  const a = [0, ...damageIds.filter((_,i)=>i<3).map(id=>Number(document.getElementById(id).value||0))];
  const b = [0, ...damageIds.filter((_,i)=>i>=3).map(id=>Number(document.getElementById(id).value||0))];
  const c = [0, ...healIds.filter((_,i)=>i<3).map(id=>Number(document.getElementById(id).value||0))];
  const d = [0, ...healIds.filter((_,i)=>i>=3).map(id=>Number(document.getElementById(id).value||0))];

  const damage_miss = 50 + Math.floor(mental_init / 20);
  const damage_bad  = 30 + Math.floor(mental_init * 3 / 100);
  const damage_mid  = 20 + Math.floor(mental_init * 2 / 100);

  let extra_damage=0, extra_heal=0, dmgParts=[], healParts=[];

  for(let i=1;i<=3;i++){
    if(a[i]>0&&b[i]>0){
      const val = Math.floor(mental_init*a[i]/100);
      dmgParts.push(`${val} , ${b[i]}回`);
      extra_damage += val*b[i];
    }
    if(c[i]>0&&d[i]>0){
      const val = Math.ceil(mental_init*c[i]/100);
      healParts.push(`${val} , ${d[i]}回`);
      extra_heal += val*d[i];
    }
  }

  const threshold = Math.max(1, Math.floor(mental_init*target_percent/100));
  const y = Math.max(1, current_mental + extra_heal - extra_damage);
  const min_total_needed = y - threshold;
  const max_total_damage = Math.max(min_total_needed, y-1);

  const max_miss = Math.floor(max_total_damage/damage_miss)+1;
  const max_bad  = Math.floor(max_total_damage/damage_bad)+1;
  const max_mid  = Math.floor(max_total_damage/damage_mid)+1;

  let results=[];
  for(let miss=0;miss<=max_miss;miss++){
    for(let bad=0;bad<=max_bad;bad++){
      for(let mid=0;mid<=max_mid;mid++){
        const total=miss*damage_miss + bad*damage_bad + mid*damage_mid;
        const final_mental = y-total;
        if(total<=y-1 && final_mental<=threshold) results.push({miss,bad,mid,final_mental});
      }
    }
  }

  results.sort((A,B)=>{
    if((A.bad===0)!==(B.bad===0)) return A.bad===0?-1:1;
    if(A.bad!==B.bad) return A.bad-B.bad;
    if(A.miss!==B.miss) return B.miss-A.miss;
    return A.mid-B.mid;
  });

  storedResults=results;
  displayCount=10;

  const resultInfoEl = document.getElementById("result-info");
  if(resultInfoEl){
    const extraDmgText = extra_damage>0 ? `${extra_damage}（${dmgParts.join(" / ")}）` : `${extra_damage}`;
    const extraHealText = extra_heal>0 ? `${extra_heal}（${healParts.join(" / ")}）` : `${extra_heal}`;
    resultInfoEl.innerHTML = `
<b>ダメージ量：</b>MISS ${damage_miss}, BAD ${damage_bad}, 中間 ${damage_mid}<br>
<b>追加ダメージ：</b>${extraDmgText}<br>
<b>追加回復：</b>${extraHealText}`;
  }

  renderTable();
}

/* ===== Table Rendering ===== */
function renderTable(){
  const tableArea = document.getElementById("result-table");
  const loadMoreBtn = document.getElementById("load-more");
  if(!tableArea) return;

  if(storedResults.length===0){
    tableArea.innerHTML="⚠ 条件を満たす組み合わせがありません";
    if(loadMoreBtn) loadMoreBtn.style.display="none";
    return;
  }

  let html=`<table>
<tr><th>MISS</th><th>BAD</th><th>中間</th><th class="final-mental">最終メンタル</th></tr>`;
  storedResults.slice(0,displayCount).forEach(r=>{
    html+=`<tr>
<td>${r.miss}</td>
<td>${r.bad}</td>
<td>${r.mid}</td>
<td class="final-mental">${r.final_mental}</td>
</tr>`;
  });
  html+="</table>";
  tableArea.innerHTML=html;
  if(loadMoreBtn) loadMoreBtn.style.display=displayCount<storedResults.length?"inline-block":"none";
}

function onLoadMoreClick(){ displayCount+=10; renderTable(); }

/* ===== Copy ===== */
function generateCopyText(){
  const gp=id=>(document.getElementById(id)?document.getElementById(id).value:"");
  const mental_init=Number(gp("mental_init"));

  const dmgVals=[{a:Number(gp("a1")),b:Number(gp("b1"))},{a:Number(gp("a2")),b:Number(gp("b2"))},{a:Number(gp("a3")),b:Number(gp("b3"))}];
  const healVals=[{a:Number(gp("c1")),b:Number(gp("d1"))},{a:Number(gp("c2")),b:Number(gp("d2"))},{a:Number(gp("c3")),b:Number(gp("d3"))}];

  let dmgParts=[], healParts=[], extraDmgTotal=0, extraHealTotal=0;

  dmgVals.forEach(v=>{
    if(v.a>0&&v.b>0){
      const amount=Math.floor(mental_init*v.a/100);
      dmgParts.push(`${amount} , ${v.b}回`);
      extraDmgTotal+=amount*v.b;
    }
  });
  healVals.forEach(v=>{
    if(v.a>0&&v.b>0){
      const amount=Math.ceil(mental_init*v.a/100);
      healParts.push(`${amount} , ${v.b}回`);
      extraHealTotal+=amount*v.b;
    }
  });

  const damage_miss=50+Math.floor(mental_init/20);
  const damage_bad=30+Math.floor(mental_init*3/100);
  const damage_mid=20+Math.floor(mental_init*2/100);

  let comboText="";
  if(storedResults.length===0){
    comboText="（条件を満たす組み合わせは存在しません）";
  } else {
    const r = storedResults[0];
    comboText=`■ダメージ組み合わせ（上位1件）
MISS：${r.miss}回
BAD：${r.bad}回
中間/黄色：${r.mid}回
最終メンタル：${r.final_mental}`;
  }

  const extraDmgText=extraDmgTotal>0?`${extraDmgTotal}（${dmgParts.join(" / ")}）`:`${extraDmgTotal}`;
  const extraHealText=extraHealTotal>0?`${extraHealTotal}（${healParts.join(" / ")}）`:`${extraHealTotal}`;

  return `
■入力データ
初期メンタル：${gp("mental_init")}
現在メンタル：${gp("current_mental")}
目標％：${gp("target_percent")}

追加ダメージ:
${dmgVals.map((v,i)=>v.a>0&&v.b>0?`${v.a}% × ${v.b}回`:"").filter(Boolean).join("\n")||"0"}

追加回復:
${healVals.map((v,i)=>v.a>0&&v.b>0?`${v.a}% × ${v.b}回`:"").filter(Boolean).join("\n")||"0"}

■計算結果
ダメージ量：MISS ${damage_miss}, BAD ${damage_bad}, 中間 ${damage_mid}
追加ダメージ：${extraDmgText}
追加回復：${extraHealText}

${comboText}`.trim();
}

/* ===== Init ===== */
window.addEventListener("DOMContentLoaded", ()=>{
  preventNegativeInput(basicIds);
  preventNegativeInput(damageIds);
  preventNegativeInput(healIds);

  const initEl = document.getElementById("mental_init");
  if(initEl) initEl.addEventListener("input", syncCurrentMental);

  const curEl = document.getElementById("current_mental");
  if(curEl) curEl.addEventListener("input", saveInputs);

  const loadMoreBtn = document.getElementById("load-more");
  if(loadMoreBtn) loadMoreBtn.addEventListener("click", onLoadMoreClick);

  const copyBtn = document.getElementById("copy-btn");
  if(copyBtn){
    copyBtn.style.position="relative";
    copyBtn.addEventListener("click", ()=>{
      const text = generateCopyText();
      navigator.clipboard.writeText(text).then(()=>{
        let existingLabel = copyBtn.querySelector(".copy-status-label");
        if(existingLabel) copyBtn.removeChild(existingLabel);

        const statusLabel=document.createElement("span");
        statusLabel.className="copy-status-label";
        statusLabel.textContent="コピーしました";
        statusLabel.style.cssText=`
          position:absolute;
          bottom:100%;
          left:50%;
          transform:translateX(-50%) translateY(-9px);
          font-size:0.8em;
          color:#90a4ae;
          opacity:0;
          transition:opacity 0.3s;
          pointer-events:none;
          white-space:nowrap;
        `;
        copyBtn.appendChild(statusLabel);
        requestAnimationFrame(()=>statusLabel.style.opacity="1");
        setTimeout(()=>{
          statusLabel.style.opacity="0";
          setTimeout(()=>statusLabel.parentNode?.removeChild(statusLabel),300);
        },1500);
      });
    });
  }

  if(!loadInputs()) calculate();
});
