// v926：建築一律顯示 RO 建築圖（assets/icons/buildings/<iconFile>.webp），不再用 emoji。
// iconFile 定義在 data-jobs.js 的 BUILDINGS／HOME_BUILDING_DEFS，這裡是唯一顯示入口。
function buildingIconHtml(id, small) { const def = HOME_BUILDING_DEFS.find(d => d.id === id) || BUILDINGS[id]; const f = def && def.iconFile; return f ? `<img class="building-icon${small ? ' building-icon-sm' : ''}" src="../assets/icons/buildings/${f}.webp" alt="">` : ''; }
// v902 模組化第6段：資源/建築 UI 渲染（自 home.js 拆出，行為不變）
function renderResources() {
  const cap = resourceCap();
  const shown = Object.entries(state.resources)
    .filter(([k, v]) => v > 0 || ['food', 'wood', 'stone', 'iron', 'coin'].includes(k))
    .map(([k]) => k);
  const shownSet = new Set(shown);
  const group = (key, label, ids) => {
    const list = ids.filter(k => shownSet.has(k));
    if (!list.length) return '';
    const chips = list.map(k => resourceChip(k, state.resources[k] || 0, cap)).join('');
    return `<div class="res-group" data-kind="${key}"><span class="res-group-head">${label}</span><div class="res-group-row">${chips}</div></div>`;
  };
  const known = RESOURCE_GROUPS.flatMap(g => g.ids).concat(['coin']);
  const rest = shown.filter(k => !known.includes(k));
  const parts = RESOURCE_GROUPS.map(g => group(g.key, g.label, g.ids));
  if (shownSet.has('coin')) parts.push(group('coin', '通貨', ['coin']));
  if (rest.length) parts.push(group('other', '其他', rest));
  document.getElementById('resources').innerHTML = parts.join('');
}

function buildingFunctionText(id){return {farm:'生產：產食物',lumbercamp:'生產：產木材',quarry:'生產：產石頭',mine:'生產：產鐵礦',workshop:'生產：加工材料',wall:'防禦：吸收攻城傷害',tower:'防禦：守城遠程攻擊',barracks:'輔助：上場名額＋治療＋戰力',warehouse:'倉儲：提高資源上限',trap:'防禦：開場傷害攻城怪'}[id]||'家園建築';}
function renderBuildings() {
  const list = document.getElementById('buildingList');
  const trapUnlocked = isUnlocked('trap');
  let homeGrid = '', workshop = '', quest = '';
  // 這裡的數字要跟卡片按鈕一致（按鈕是「未領取 + 前置已領取 + check 通過」才可按）。
  // 只算 check 會出現 summary 寫「4 可領取」但四張卡全是「未達成／等待前一任務」，玩家會以為壞了。
  const claimable = claimableMilestoneList().length;
  const tracker = nextStepsTrackerHtml();
  // v800：一鍵升級生產建築（貪婪：先升等級最低的，付不起就停）
  const batchBar = document.getElementById('buildBatchBar');
  if (batchBar) {
    const plan = buildingBatchPlan();
    // 左欄很窄，icon＋Lv 排成一行會折成三行；改成建築圖＋Lv 的短碼，花費換行寫。
    // v832：原本是「生產建築（emoji）1 …」＋「花費 木材 198、石頭 132、鐵礦 44、精製木材 3、砌石 3」
    // 兩行灰字，看不出哪個圖示是哪座、也看不出哪一項還缺。改成 2 欄建築晶片＋花費膠囊（足夠綠／不足紅）。
    // v875：未放置的建築不能再顯示成「Lv.1」。實玩第 6 天五座全心都是 null，
    // 玩家看到 Lv.1 條以為家園在生產，實際產量是 0。
    const levelChips = productionBuildingIds().map(id => {
      const def = BUILDINGS[id];
      const plot = state.buildings[id].plot;
      return plot
        ? `<span class="pb-chip" title="${def.name} Lv.${state.buildings[id].level}（${plotLabel(plot)}）"><i>${buildingIconHtml(id)}</i><b>${def.name} Lv.${state.buildings[id].level}</b></span>`
        : `<span class="pb-chip is-unplaced" title="${def.name}：還沒放上空地，不產出"><i>${buildingIconHtml(id)}</i><b>${def.name} 未放置</b></span>`;
    }).join('');
    const costChips = Object.entries(plan.spend || {}).map(([key, value]) => {
      const have = state.resources[key] || 0;
      const ok = have >= value;
      return `<span class="cost-chip ${ok ? 'is-ok' : 'is-short'}">${RESOURCE_LABELS[key] || key}<b>${value}</b><em>/${have}</em></span>`;
    }).join('');
    const todo = unplacedProductionIds();
    const placeCost = productionPlaceSetCost(todo);
    const placeEnough = Object.entries(placeCost).every(([key, value]) => (state.resources[key] || 0) >= value);
    const placeChips = Object.entries(placeCost).map(([key, value]) => {
      const have = state.resources[key] || 0;
      return `<span class="cost-chip ${have >= value ? 'is-ok' : 'is-short'}">${RESOURCE_LABELS[key] || key}<b>${value}</b><em>/${have}</em></span>`;
    }).join('');
    const placeRow = todo.length
      ? `<div class="batch-place">`
        + `<button class="small place-btn ${placeEnough ? 'ready' : 'is-short'}" data-action="place-production-set">${buildingIconHtml('farm', true)} 一鍵鋪設生產建築 ${todo.length} 座</button>`
        + `<div class="batch-cost"><span class="cost-label">鋪設花費</span><span class="cost-chips">${placeChips}</span></div>`
        + `<div class="cost-hint building-sub">已放置 ${productionBuildingIds().filter(id=>state.buildings[id].plot).length} 座｜待鋪設 ${todo.length} 座</div><details class="building-desc"><summary>說明</summary><div class="muted">未放置的建築不產出，也不能升級：先鋪到空地，再派同伴上班。</div></details>`
        + `</div>`
      : '';
    batchBar.innerHTML = `<div class="batch-head"><span class="batch-levels">生產建築</span><span class="pb-chips">${levelChips}</span></div>`
      + (plan.steps.length
        ? `<button class="small batch-btn" data-action="upgrade-all-buildings">一鍵升級 ${plan.steps.length} 級</button>`
          + `<div class="batch-cost"><span class="cost-label">花費</span><span class="cost-chips">${costChips}</span></div>`
        : (todo.length === productionIdList().length
          ? ''
          : `<div class="batch-cost"><span class="cost-hint">資源還不夠升下一級（木材 18×等級／石頭 12×等級／鐵 4×等級）</span></div>`))
      + placeRow;
  }

  PLOT_IDS.forEach(plotId => {
    const occupant = buildingAtPlot(plotId);
    if (!occupant) {
      homeGrid += `<button class="home-plot empty" data-action="place-building" data-plot="${plotId}"><span>＋ ${plotLabel(plotId)}${isFrontlinePlot(plotId) ? '・前線' : ''}</span></button>`;
      return;
    }
    const b = homeBuildingState(occupant.id);
    const hero = occupant.kind === 'production' ? heroById(b.worker) : null;
    let meta = '';
    if (occupant.kind === 'production') meta = hero ? `生產 ${buildingWorkerTickText(occupant.id, hero)}/tick` : '尚未指派';
    else if (occupant.id === 'wall') meta = `耐久 ${Math.max(0, Math.round(b.hp))}/${b.maxHp}`;
    else if (occupant.id === 'tower') meta = `戰力 ${b.power}`;
    else if (occupant.id === 'barracks') meta = `上場 ${fieldCap()} 人／名冊 ${rosterCap()} 格｜戰力 +${(b.level - 1) * 5}%`;
    else if (occupant.id === 'warehouse') meta = `資源上限 ${resourceCap()}`;
    else meta = `陷阱傷害 ${b.level * 8}${trapUnlocked ? '' : ' · 未解鎖'}`;
    const adjBonus = buildingAdjacencyBonus(occupant.id);
    const tags = [adjBonus ? `相鄰+${Math.round(adjBonus * 100)}%` : '', isFrontlinePlot(b.plot) && ['tower','trap','wall'].includes(occupant.id) ? '前線+30%' : '', buildingDamaged(occupant.id) ? '受損產量減半' : ''].filter(Boolean).join('｜');
    homeGrid += `<button class="home-plot occupied" data-action="building-detail" data-id="${occupant.id}" title="點開查看配置、升級與移動">
      <div class="plot-card">
        <div class="plot-icon">${buildingIconHtml(occupant.id)}</div>
        <strong>${occupant.name}</strong>
        <span class="plot-meta building-goal">Lv.${b.level}｜${buildingFunctionText(occupant.id)}｜${meta}${tags ? `｜${tags}` : ''}</span>
      </div>
    </button>`;
  });

  const unplaced = HOME_BUILDING_DEFS.filter(d => !homeBuildingState(d.id).plot);
  const unplacedText = unplaced.length ? `<span class="unplaced-label">未放置 ${unplaced.length} 座</span><span class="unplaced-chips">${unplaced.map(d => `<span class="unplaced-chip building-goal">${buildingIconHtml(d.id, true)}${d.name}｜${buildingFunctionText(d.id)}</span>`).join('')}</span>` : '所有建設都已配置。';
  const globalRepBonus = bestReputationBonus();
  const reputationDiscountText = globalRepBonus.craftDiscount > 0
    ? `配方折扣 ${Math.round(globalRepBonus.craftDiscount * 100)}%`
    : '配方折扣 0%';
  workshop += `<div class="stat-line muted">${reputationDiscountText}</div>`;

  RECIPES.forEach(recipe => {
    const recipeState = recipeCostState(recipe.cost);
    const preview = recipePreview(recipe);
    const costText = resourceEntriesText(recipeState.cost, { sep: ' / ' });
    workshop += `<div class="building-card">
      <div class="building-head"><strong>${recipe.name}</strong><span class="building-meta">${costText}</span></div>
      <p class="building-goal">配方：${recipe.name}｜${recipe.desc}</p><details class="building-desc" ${state.ui?.buildingOpen?.[recipe.id]?'open':''} ontoggle="state.ui.buildingOpen=state.ui.buildingOpen||{};state.ui.buildingOpen['${recipe.id}']=this.open"><summary>說明</summary><div class="muted">${preview.text}</div><div class="muted">材料：${recipeState.hint}</div></details>
      <div class="building-actions"><button data-action="craft" data-id="${recipe.id}" ${recipeState.enough ? '' : 'disabled'}>製作｜${recipeState.hint}</button>`
        + ` <button data-action="craft-batch" data-id="${recipe.id}" ${recipeState.enough ? '' : 'disabled'}>×5 一鍵加工</button></div>
    </div>`;
  });

  workshop += `<div class="building-card craft-style-card"><div class="building-head"><strong>鍛造詞條流派</strong><span class="building-meta">目前：${AFFIX_STYLES[state.ui?.craftStyle || 'assault'].name}</span></div><p class="building-goal">鍛造裝備時詞條照選的流派產出，同流派2件啟動流派加成。</p><div class="building-actions">${Object.entries(AFFIX_STYLES).map(([key, st]) => `<button data-action="craft-style" data-dir="${key}" class="${(state.ui?.craftStyle || 'assault') === key ? 'active' : ''}"><img class="style-icon" src="${st.icon}" alt="">${st.name}</button>`).join('')}</div></div>`;
  workshop += setCollectionHtml();
  EQUIP_CRAFT.forEach(recipe => {
    const recipeState = recipeCostState(recipe.cost);
    const preview = recipePreview(recipe);
    const costText = resourceEntriesText(recipeState.cost, { sep: ' / ' });
    const equipTemplate = EQUIPMENT_POOL.find(e => e.id === recipe.equip);
    const locked = equipTemplate?.quality === 'holo' && !isUnlocked('holo-craft');
    const disabled = locked || !recipeState.enough;
    const statusText = locked ? '尚未解鎖' : recipeState.hint;
    workshop += `<div class="building-card">
      <div class="building-head"><strong>${recipe.name}</strong><span class="building-meta">${locked ? '未解鎖' : costText}</span></div>
      <details class="building-desc" ${state.ui?.buildingOpen?.[recipe.id]?'open':''} ontoggle="state.ui.buildingOpen=state.ui.buildingOpen||{};state.ui.buildingOpen['${recipe.id}']=this.open"><summary>說明</summary><div class="muted">${recipe.desc}${locked ? '（擊退 5 波怪物後解鎖）' : ''}</div><div class="muted">${preview.text}</div><div class="muted">材料：${statusText}</div></details>
      <div class="building-actions"><button data-action="craft" data-id="${recipe.id}" ${disabled ? 'disabled' : ''}>${locked ? '尚未解鎖' : `鍛造｜${recipeState.hint}`}</button></div>
    </div>`;
  });

  const guideId = activeGuideMilestoneId();
  MILESTONES.forEach(milestone => {
    const claimed = Boolean(state.milestones.claimed[milestone.id]);
    const prev = milestone.requires ? MILESTONES.find(m => m.id === milestone.requires) : null;
    const unlocked = !prev || Boolean(state.milestones.claimed[prev.id]);
    const done = unlocked && milestone.check(state);
    const rewardText = resourceEntriesText(milestone.reward);
    const grantText = (milestone.grant || []).map(jobId => {
      const job = JOBS.find(j => j.id === jobId);
      return job ? `同伴 ${job.name}` : '';
    }).filter(Boolean).join('、');
    const guideStep = guideId === milestone.id ? GUIDE_STEPS[milestone.id] : '';
    const progressText = milestoneProgressText(milestone);
    const status = claimed ? '已完成' : !unlocked ? `未解鎖：先完成「${prev?.name || ''}」` : done ? '可領取' : '進行中';
    quest += `<div class="building-card quest-card${unlocked ? '' : ' locked'}${guideStep ? ' guide-quest' : ''}">
      <div class="building-head"><strong>${milestone.name}</strong><span class="building-meta">${status}${progressText ? `｜${progressText}` : ''}</span></div>
      <details class="building-desc" ${state.ui?.buildingOpen?.[milestone.id]?'open':''} ontoggle="state.ui.buildingOpen=state.ui.buildingOpen||{};state.ui.buildingOpen['${milestone.id}']=this.open"><summary>說明</summary><div class="muted">${milestone.desc}</div><div class="quest-hint">${milestone.hint || ''}</div>${guideStep ? `<div class="guide-step">${guideStep}</div>` : ''}</details>
      <div class="muted">獎勵：${[rewardText, grantText].filter(Boolean).join('、')}</div>
      <div class="building-actions"><button data-action="claim-milestone" data-id="${milestone.id}" ${claimed || !done ? 'disabled' : ''}>${claimed ? '已領取' : !unlocked ? '等待前一任務' : done ? '領取獎勵' : '未達成'}</button></div>
    </div>`;
  });

  const layout = homeLayoutInfo();
  const layoutClaimed = (Number(state.home?.layoutClaimDay) || 0) === state.day;
  const damagedNames = layout.damagedIds.map(id => HOME_BUILDING_DEFS.find(d => d.id === id)?.name || id);
  const layoutPanel = `<section class="home-group home-layout-panel">
      <h3>家園佈置評分 ${layout.score}/100｜遠征加成 +${Math.round(layout.expeditionBonus * 100)}%</h3>
      <div class="panel-note building-goal">白天遠征拿材料→晚上守城保生產→建築升級→遠征更遠｜相鄰加成 ${layout.adjacencyCount} 處（生產靠倉庫+20%、塔/陷阱靠城牆+20%）｜前線防禦 ${layout.frontlineCount} 座（最下排前線+30%）</div>
      <div class="panel-note building-goal">遠征隊 ${layout.expeditionCount}/5 人｜駐守隊 ${layout.defenseCount} 人${layout.defenseCount === 0 ? '｜注意：守軍 0 人，今晚擋不住' : ''}${layout.borrowedCount ? `｜借遠征隊 ${layout.borrowedCount} 人駐守，遠征加成打折一半` : ''}${damagedNames.length ? `｜受損：${damagedNames.join('、')}（產量減半）` : ''}</div>
      <div class="building-actions"><button data-action="claim-layout-reward" ${layoutClaimed || !layout.score ? 'disabled' : ''}>${layoutClaimed ? '佈置獎勵今日已領' : `領取佈置獎勵（金幣 ${layout.score}）`}</button>${layout.damagedIds.map(id => `<button data-action="repair-building" data-id="${id}">修復${HOME_BUILDING_DEFS.find(d => d.id === id)?.name || id}</button>`).join('')}</div>
    </section>`;
  list.innerHTML = `
    ${layoutPanel}
    <section class="home-group">
      <h3>下一步追蹤</h3>
      ${tracker}
    </section>
    <section class="home-group">
      <h3>${buildingIconHtml('farm', true)} 我的家園配置</h3>
      <div class="panel-note unplaced-note"><span class="building-sub">已放置 ${Object.values(state.buildings).filter(b=>b.plot).length + Object.values(state.defense||{}).filter(b=>b.plot).length + Object.values(state.facilities||{}).filter(b=>b.plot).length} 座</span>${unplacedText}</div>
      <div class="home-grid">${homeGrid}</div>
    </section>
    <details class="home-group home-craft" ${state.ui.homeCraftOpen ? 'open' : ''}>
      <summary>製作與鍛造</summary>
      <div class="group-grid">${workshop}</div>
    </details>
    <details class="home-group home-quest" ${state.ui.homeQuestOpen ? 'open' : ''}>
      <summary>引導任務${guideId ? '（引導中）' : ''}${claimable ? `（${claimable} 可領取）` : ''}</summary>
      <div class="group-grid">${quest}</div>
    </details>`;

  const craftBox = typeof list.querySelector === 'function' ? list.querySelector('.home-craft') : null;
  if (craftBox?.addEventListener) craftBox.addEventListener('toggle', () => { state.ui.homeCraftOpen = craftBox.open; saveState(); });
  const questBox = typeof list.querySelector === 'function' ? list.querySelector('.home-quest') : null;
  if (questBox?.addEventListener) questBox.addEventListener('toggle', () => { state.ui.homeQuestOpen = questBox.open; saveState(); });
  const trackerBox = typeof list.querySelector === 'function' ? list.querySelector('.tracker-detail') : null;
  if (trackerBox?.addEventListener) trackerBox.addEventListener('toggle', () => { state.ui.trackerDetailOpen = trackerBox.open; saveState(); });
}

function openPlaceModal(plotId) {
  // 主頁的「建城防／建兵營」按鈕沒有 data-plot，dataset.plot 是 undefined，
  // 舊寫法直接塞進 data-plot="undefined"。玩家點下去＝「配置到空地 undefined」：
  // 建材照扣、建築沒有真的落在任何格子，重新整理就消失（存檔測試 E2E 抓到）。
  const freePlot = PLOT_IDS.find(p => !buildingAtPlot(p)) || PLOT_IDS[0];
  plotId = PLOT_IDS.includes(plotId) ? plotId : freePlot;
  const unplaced = HOME_BUILDING_DEFS.filter(d => !homeBuildingState(d.id).plot);
  const options = unplaced.length
    ? unplaced.map(d => {
        const placement = placementState(d);
        return `<button data-action="place-building" data-id="${d.id}" data-plot="${plotId}" ${placement.disabled ? 'disabled' : ''}>${buildingIconHtml(d.id)} ${d.name}｜${buildingFunctionText(d.id)}｜${resourceEntriesText(placement.cost, { sep: ' / ' })}｜${placement.hint}</button>`;
      }).join('')
    : '<p class="muted">目前沒有未放置的建設。</p>';
  openModal(`<h2>放置到 ${plotLabel(plotId)}</h2><p class="building-goal">建築｜功能短句預設可見</p><details class="building-desc"><summary>說明</summary><div class="muted">放置後可升級、移動；生產建築需指派同伴。</div></details><div class="card-row">${options}</div><div class="unit-actions"><button data-close>關閉</button></div>`);
}

function openMoveBuildingModal(buildingId) {
  const def = HOME_BUILDING_DEFS.find(d => d.id === buildingId);
  if (!def) return;
  const current = homeBuildingState(buildingId).plot;
  const placement = placementState(def);
  const options = PLOT_IDS.filter(p => p === current || !buildingAtPlot(p, buildingId))
    .map(p => `<button data-action="place-building" data-id="${buildingId}" data-plot="${p}">${plotLabel(p)}${p === current ? '（目前）' : ''}｜${placement.hint}</button>`).join('');
  openModal(`<h2>移動 ${buildingIconHtml(def.id)} ${def.name}</h2><p class="building-goal">${def.name}｜${buildingFunctionText(def.id)}</p><details class="building-desc"><summary>說明</summary><div class="muted">移動不改變等級與功能。</div></details><div class="card-row">${options}</div><div class="unit-actions"><button data-close>關閉</button></div>`);
}

function openBuildingModal(buildingId) {
  const def = HOME_BUILDING_DEFS.find(d => d.id === buildingId);
  const b = def && homeBuildingState(def.id);
  if (!def || !b) return;
  const hero = def.kind === 'production' ? heroById(b.worker) : null;
  // 城牆／箭塔／兵營／倉庫／陷阱不是生產建築，BUILDINGS 沒有對應資料。
  // 原本這裡無條件呼叫 workerTickEstimate，玩家點這些建設的「詳情」會直接
  // 噴 TypeError（Cannot read properties of undefined (reading 'resource')），彈窗整片空白。
  const isProduction = def.kind === 'production';
  const emptyEstimate = isProduction ? workerTickEstimate(def.id, null) : { text: '非生產建築：不需要指派工人' };
  const options = !isProduction ? '' : [`<option value="">${emptyEstimate.text}</option>`].concat(
    state.roster.filter(h => h.assignment === 'idle' || h.uid === b.worker)
      .map(h => {
        const estimate = workerTickEstimate(def.id, h);
        const heroLabel = h.isPlayer ? `主角：${h.name}` : `${h.name}`;
        return `<option value="${h.uid}" ${h.uid === b.worker ? 'selected' : ''}>${heroLabel}｜${estimate.text}</option>`;
      })
  ).join('');
  const upgradeAction = def.kind === 'production' ? 'upgrade-building' : def.kind === 'defense' ? 'upgrade-defense' : 'upgrade-facility';
  const upgrade = homeUpgradeState(def);
  const preview = homeUpgradePreview(def);
  const upgradeDisabled = upgrade.disabled ? 'disabled' : '';
  let meta = '';
  if (def.kind === 'production') meta = hero ? `生產 ${buildingWorkerTickText(def.id, hero)}/tick` : '尚未指派主角或同伴。';
  else if (def.id === 'wall') meta = `耐久 ${Math.max(0, Math.round(b.hp))}/${b.maxHp}`;
  else if (def.id === 'tower') meta = `戰力 ${b.power}；未放置時不提供塔戰力。`;
  else if (def.id === 'barracks') {
    const capNow = rosterCap();
    const baseCap = 3 + b.level * 2;
    meta = `同伴名額 ${capNow}${capNow > baseCap ? `（兵營 Lv${b.level} 只提供 ${baseCap}，差額來自新手福利）` : ''}；英雄戰力 +${(b.level - 1) * 5}%。`;
  }
  else if (def.id === 'warehouse') meta = `資源上限 ${resourceCap()}；未放置時使用基礎上限。`;
  else meta = `陷阱傷害 ${b.level * 8}${isUnlocked('trap') ? '' : '，守住第 1 晚後解鎖'}。`;
  const assignable = state.roster.filter(h => h.assignment === 'idle' || h.uid === b.worker);
  const busyNote = def.kind === 'production' && assignable.length === 0 && !b.worker
    ? `<div class="muted">目前沒有空閒同伴：${state.roster.map(h => `${h.name}（${h.assignment === 'defense' ? '駐守防守' : h.assignment === 'world' ? '遠征' : h.assignment === 'outpost' ? '駐守採集點' : h.assignment === 'rest' ? '休養' : Object.keys(state.buildings || {}).includes(h.assignment) ? '生產' : '待命'}）`).join('、')}。要派人來這裡生產，先到「👥 同伴」把其中一位改成「空閒」，或先建箭塔／城牆讓守軍撐得住。</div>`
    : '';
  const workerSelect = def.kind === 'production'
    ? `${busyNote}<label class="muted">指派工作者（主角或同伴）<select data-action="assign-building" data-building="${def.id}">${options}</select></label>`
    : '';
  const adjBonus = buildingAdjacencyBonus(def.id);
  const layoutTags = [adjBonus ? `相鄰+${Math.round(adjBonus * 100)}%` : '', isFrontlinePlot(b.plot) && ['tower','trap','wall'].includes(def.id) ? '前線（進攻路線）+30%' : '', buildingDamaged(def.id) ? '受損：產量減半，修復少量木材/石頭或隔天自動修好' : ''].filter(Boolean).join('｜');
  openModal(`<h2>${buildingIconHtml(def.id)} ${def.name}</h2>
    <p class="building-goal">${def.name}｜${buildingFunctionText(def.id)}｜${meta}${layoutTags ? `｜${layoutTags}` : ''}｜升級｜${resourceEntriesText(upgrade.cost, { sep: ' / ' })}｜${upgrade.hint}｜Lv6起升級加金幣（Lv9→10 6400金）</p><details class="building-desc"><summary>說明</summary><div class="muted">預覽：${preview.text}。Lv6起升級加金幣成本 400×(等級-5)²（Lv6→7 400金、Lv7→8 1600金、Lv8→9 3600金、Lv9→10 6400金；兵營/倉庫另加原金幣），Lv5以下不收金幣。</div></details>
    ${workerSelect}
    <div class="unit-actions">
      ${buildingDamaged(def.id) ? `<button data-action="repair-building" data-id="${def.id}">修復建築</button>` : ''}
      <button data-action="${upgradeAction}" data-id="${def.id}" ${upgradeDisabled}>升級</button>
      <button data-action="move-building" data-id="${def.id}">移動位置</button>
      <button data-close>關閉</button>
    </div>`);
  activeModal = { view: 'building', id: def.id };
}

