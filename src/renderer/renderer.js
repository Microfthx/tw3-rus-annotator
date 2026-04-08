(() => {
  const state = {
    tables: null,
    sex: 'female',
    editorSex: 'female',
    grading: {},
    dirty: false,
  };

  const els = {
    dataStatus: document.getElementById('dataStatus'),
    sourceLabel: document.getElementById('sourceLabel'),
    lastImportLabel: document.getElementById('lastImportLabel'),
    loadDefaultsBtn: document.getElementById('loadDefaultsBtn'),
    saveTablesBtn: document.getElementById('saveTablesBtn'),
    openDataDirBtn: document.getElementById('openDataDirBtn'),
    gradingTable: document.getElementById('gradingTable'),
    totalScoreLabel: document.getElementById('totalScoreLabel'),
    ageYearsLabel: document.getElementById('ageYearsLabel'),
    ageMonthsLabel: document.getElementById('ageMonthsLabel'),
    gradedCountLabel: document.getElementById('gradedCountLabel'),
    scoreBreakdown: document.getElementById('scoreBreakdown'),
    rusEditor: document.getElementById('rusEditor'),
    scoreAgeEditor: document.getElementById('scoreAgeEditor'),
    gradingRowTemplate: document.getElementById('gradingRowTemplate'),
    scoreRowTemplate: document.getElementById('scoreRowTemplate'),
    editorSexTabs: document.getElementById('editorSexTabs'),
  };

  function setStatus(message, isDirty = state.dirty) {
    state.dirty = isDirty;
    els.dataStatus.textContent = isDirty ? `${message}（未保存）` : message;
  }

  function hasUsableTables(sex = state.sex) {
    const rus = state.tables?.rus?.[sex];
    const scoreAge = state.tables?.scoreAge?.[sex];
    return Boolean(
      rus &&
        scoreAge &&
        Array.isArray(rus.bones) &&
        Array.isArray(rus.levels) &&
        rus.bones.length > 0 &&
        rus.levels.length > 0 &&
        Array.isArray(scoreAge.scores) &&
        Array.isArray(scoreAge.ages) &&
        scoreAge.scores.length > 0 &&
        scoreAge.ages.length > 0,
    );
  }

  function ensureGradingDefaults() {
    if (!state.tables || !hasUsableTables()) {
      return;
    }
    const table = state.tables.rus[state.sex];
    const defaultLevel = table.levels[0];
    table.bones.forEach((bone) => {
      if (!state.grading[bone]) {
        state.grading[bone] = defaultLevel;
      }
    });
  }

  function interpolateAge(totalScore, scoreAge) {
    const scores = scoreAge.scores;
    const ages = scoreAge.ages;
    if (scores.length === 0 || ages.length === 0) {
      return null;
    }
    if (totalScore <= scores[0]) {
      return ages[0];
    }
    if (totalScore >= scores[scores.length - 1]) {
      return ages[ages.length - 1];
    }
    for (let i = 0; i < scores.length - 1; i += 1) {
      const left = scores[i];
      const right = scores[i + 1];
      if (totalScore >= left && totalScore <= right) {
        const t = right === left ? 0 : (totalScore - left) / (right - left);
        return ages[i] + t * (ages[i + 1] - ages[i]);
      }
    }
    return ages[ages.length - 1];
  }

  function computeResult() {
    if (!state.tables || !hasUsableTables()) {
      return null;
    }
    const rus = state.tables.rus[state.sex];
    const scoreAge = state.tables.scoreAge[state.sex];
    let totalScore = 0;
    const breakdown = rus.bones.map((bone) => {
      const level = state.grading[bone];
      const score = rus.scores[level]?.[bone] ?? 0;
      totalScore += score;
      return { bone, level, score };
    });
    const ageYears = interpolateAge(totalScore, scoreAge);
    return { totalScore, ageYears, breakdown };
  }

  function renderMeta() {
    const meta = state.tables?.meta ?? {};
    els.sourceLabel.textContent = meta.source ?? '-';
    if (meta.last_import) {
      const info = meta.last_import;
      els.lastImportLabel.textContent = `${info.sex} ${info.kind} (${new Date(info.imported_at).toLocaleString()})`;
    } else {
      els.lastImportLabel.textContent = '-';
    }
  }

  function renderGradingTable() {
    els.gradingTable.replaceChildren();
    if (!state.tables) {
      return;
    }
    if (!hasUsableTables()) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = '默认表未加载，请先导入当前性别的 RUS 和分数-骨龄 Excel。';
      els.gradingTable.appendChild(empty);
      return;
    }
    const rus = state.tables.rus[state.sex];
    const levels = rus.levels;
    const fragment = document.createDocumentFragment();
    rus.bones.forEach((bone) => {
      const row = els.gradingRowTemplate.content.cloneNode(true);
      const boneName = row.querySelector('.bone-name');
      const select = row.querySelector('.grade-select');
      const scoreEl = row.querySelector('.bone-score');
      boneName.textContent = bone;
      select.replaceChildren(
        ...levels.map((level) => {
          const option = document.createElement('option');
          option.value = level;
          option.textContent = level;
          return option;
        }),
      );
      select.value = state.grading[bone] ?? levels[0];
      scoreEl.textContent = rus.scores[select.value]?.[bone] ?? 0;
      select.addEventListener('change', () => {
        state.grading[bone] = select.value;
        scoreEl.textContent = rus.scores[select.value]?.[bone] ?? 0;
        renderResults();
      });
      fragment.appendChild(row);
    });
    els.gradingTable.appendChild(fragment);
  }

  function renderResults() {
    const result = computeResult();
    if (!result) {
      els.totalScoreLabel.textContent = '鎬诲垎 -';
      els.ageYearsLabel.textContent = '-';
      els.ageMonthsLabel.textContent = '-';
      els.gradedCountLabel.textContent = '0';
      els.scoreBreakdown.replaceChildren();
      return;
    }
    const ageYears = result.ageYears;
    const hasAge = typeof ageYears === 'number' && Number.isFinite(ageYears);
    const ageMonths = hasAge ? Math.round(ageYears * 12) : null;
    els.totalScoreLabel.textContent = `总分 ${result.totalScore.toFixed(1)}`;
    els.ageYearsLabel.textContent = hasAge ? ageYears.toFixed(2) : '-';
    els.ageMonthsLabel.textContent = hasAge ? String(ageMonths) : '-';
    els.gradedCountLabel.textContent = String(result.breakdown.length);

    els.scoreBreakdown.replaceChildren();
    const fragment = document.createDocumentFragment();
    result.breakdown.forEach((item) => {
      const row = els.scoreRowTemplate.content.cloneNode(true);
      row.querySelector('.bone-name').textContent = `${item.bone} (${item.level})`;
      row.querySelector('.score-value').textContent = item.score;
      fragment.appendChild(row);
    });
    els.scoreBreakdown.appendChild(fragment);
  }

  function renderRusEditor() {
    els.rusEditor.replaceChildren();
    if (!state.tables) {
      return;
    }
    if (!hasUsableTables(state.editorSex)) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = '该性别的 RUS 表尚未导入。';
      els.rusEditor.appendChild(empty);
      return;
    }
    const rus = state.tables.rus[state.editorSex];
    const table = document.createElement('table');
    table.className = 'editor-table';
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    headerRow.appendChild(createHeaderCell('等级'));
    rus.bones.forEach((bone) => headerRow.appendChild(createHeaderCell(bone)));
    thead.appendChild(headerRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    rus.levels.forEach((level) => {
      const row = document.createElement('tr');
      row.appendChild(createBodyCell(level, 'level'));
      rus.bones.forEach((bone) => {
        const cell = document.createElement('td');
        const input = document.createElement('input');
        input.type = 'number';
        input.step = '0.1';
        input.value = rus.scores[level]?.[bone] ?? 0;
        input.addEventListener('input', () => {
          rus.scores[level][bone] = Number(input.value) || 0;
          setStatus('已更新表格', true);
          renderResults();
        });
        cell.appendChild(input);
        row.appendChild(cell);
      });
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    els.rusEditor.appendChild(table);
  }

  function renderScoreAgeEditor() {
    els.scoreAgeEditor.replaceChildren();
    if (!state.tables) {
      return;
    }
    if (!hasUsableTables(state.editorSex)) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = '该性别的分数-骨龄表尚未导入。';
      els.scoreAgeEditor.appendChild(empty);
      return;
    }
    const scoreAge = state.tables.scoreAge[state.editorSex];
    const table = document.createElement('table');
    table.className = 'editor-table';
    const tbody = document.createElement('tbody');

    const scoreRow = document.createElement('tr');
    scoreRow.appendChild(createBodyCell('分数', 'level'));
    scoreAge.scores.forEach((score, index) => {
      const cell = document.createElement('td');
      const input = document.createElement('input');
      input.type = 'number';
      input.step = '0.1';
      input.value = score;
      input.addEventListener('input', () => {
        scoreAge.scores[index] = Number(input.value) || 0;
        setStatus('已更新表格', true);
        renderResults();
      });
      cell.appendChild(input);
      scoreRow.appendChild(cell);
    });
    tbody.appendChild(scoreRow);

    const ageRow = document.createElement('tr');
    ageRow.appendChild(createBodyCell('骨龄', 'level'));
    scoreAge.ages.forEach((age, index) => {
      const cell = document.createElement('td');
      const input = document.createElement('input');
      input.type = 'number';
      input.step = '0.1';
      input.value = age;
      input.addEventListener('input', () => {
        scoreAge.ages[index] = Number(input.value) || 0;
        setStatus('已更新表格', true);
        renderResults();
      });
      cell.appendChild(input);
      ageRow.appendChild(cell);
    });
    tbody.appendChild(ageRow);
    table.appendChild(tbody);
    els.scoreAgeEditor.appendChild(table);
  }

  function createHeaderCell(label) {
    const th = document.createElement('th');
    th.textContent = label;
    return th;
  }

  function createBodyCell(label, className) {
    const td = document.createElement('td');
    td.textContent = label;
    td.className = className;
    return td;
  }

  function renderAll() {
    ensureGradingDefaults();
    renderMeta();
    renderGradingTable();
    renderResults();
    renderRusEditor();
    renderScoreAgeEditor();
    setStatus('已加载');
  }

  async function loadTables(loader, statusMessage) {
    try {
      setStatus(statusMessage);
      const data = await loader();
      if (data?.canceled) {
        setStatus('已取消');
        return;
      }
      state.tables = data?.tables ?? data;
      ensureGradingDefaults();
      renderAll();
    } catch (error) {
      console.error(error);
      alert(error.message);
      setStatus('加载失败');
    }
  }

  function bindEvents() {
    els.loadDefaultsBtn.addEventListener('click', () => loadTables(window.tw3rusAPI.loadDefaults, '载入默认数据中...'));
    els.saveTablesBtn.addEventListener('click', async () => {
      if (!state.tables) {
        return;
      }
      await window.tw3rusAPI.saveState(state.tables);
      setStatus('已保存', false);
    });
    els.openDataDirBtn.addEventListener('click', () => window.tw3rusAPI.openDataDir());

    document.querySelectorAll('button[data-kind]').forEach((button) => {
      button.addEventListener('click', () => {
        const kind = button.dataset.kind;
        const sex = button.dataset.sex;
        loadTables(() => window.tw3rusAPI.importExcel({ kind, sex }), '导入中...');
      });
    });

    document.querySelectorAll('.segmented-btn[data-sex]').forEach((button) => {
      button.addEventListener('click', () => {
        const sex = button.dataset.sex;
        if (button.closest('#editorSexTabs')) {
          state.editorSex = sex;
          updateSegmented(button.parentElement, sex);
          renderRusEditor();
          renderScoreAgeEditor();
          return;
        }
        state.sex = sex;
        ensureGradingDefaults();
        updateSegmented(button.parentElement, sex);
        renderGradingTable();
        renderResults();
      });
    });
  }

  function updateSegmented(container, activeSex) {
    container.querySelectorAll('.segmented-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.sex === activeSex);
    });
  }

  async function init() {
    bindEvents();
    if (window.tw3rusAPI.onStateUpdated) {
      window.tw3rusAPI.onStateUpdated((tables) => {
        state.tables = tables;
        ensureGradingDefaults();
        renderAll();
      });
    }
    await loadTables(window.tw3rusAPI.getState, '读取数据中...');
  }

  init();
})();
