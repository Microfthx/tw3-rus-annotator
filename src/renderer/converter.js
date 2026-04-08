(() => {
  const state = {
    tables: null,
    editorSex: 'female',
    dirty: false,
    lastConversion: null,
  };

  const els = {
    dataStatus: document.getElementById('dataStatus'),
    openAnnotatorBtn: document.getElementById('openAnnotatorBtn'),
    openAnnotatorHeroBtn: document.getElementById('openAnnotatorHeroBtn'),
    downloadTemplateBtn: document.getElementById('downloadTemplateBtn'),
    downloadTemplateHeroBtn: document.getElementById('downloadTemplateHeroBtn'),
    openDataDirBtn: document.getElementById('openDataDirBtn'),
    saveTablesBtn: document.getElementById('saveTablesBtn'),
    convertExcelBtn: document.getElementById('convertExcelBtn'),
    sourceLabel: document.getElementById('sourceLabel'),
    lastImportLabel: document.getElementById('lastImportLabel'),
    femaleRusStatus: document.getElementById('femaleRusStatus'),
    maleRusStatus: document.getElementById('maleRusStatus'),
    femaleScoreAgeStatus: document.getElementById('femaleScoreAgeStatus'),
    maleScoreAgeStatus: document.getElementById('maleScoreAgeStatus'),
    convertedRowsLabel: document.getElementById('convertedRowsLabel'),
    skippedRowsLabel: document.getElementById('skippedRowsLabel'),
    totalRowsLabel: document.getElementById('totalRowsLabel'),
    inputPathLabel: document.getElementById('inputPathLabel'),
    outputPathLabel: document.getElementById('outputPathLabel'),
    rusEditor: document.getElementById('rusEditor'),
    scoreAgeEditor: document.getElementById('scoreAgeEditor'),
    editorSexTabs: document.getElementById('editorSexTabs'),
  };

  function setStatus(message, dirty = state.dirty) {
    state.dirty = dirty;
    els.dataStatus.textContent = dirty ? `${message}（未保存）` : message;
  }

  function hasUsableTables(sex) {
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

  function renderSummary() {
    const meta = state.tables?.meta ?? {};
    els.sourceLabel.textContent = meta.source ?? '-';
    els.lastImportLabel.textContent = meta.last_import
      ? `${meta.last_import.sex} / ${meta.last_import.kind} / ${new Date(meta.last_import.imported_at).toLocaleString()}`
      : '-';

    els.femaleRusStatus.textContent = state.tables?.rus?.female?.bones?.length ? '已就绪' : '未导入';
    els.maleRusStatus.textContent = state.tables?.rus?.male?.bones?.length ? '已就绪' : '未导入';
    els.femaleScoreAgeStatus.textContent = state.tables?.scoreAge?.female?.scores?.length ? '已就绪' : '未导入';
    els.maleScoreAgeStatus.textContent = state.tables?.scoreAge?.male?.scores?.length ? '已就绪' : '未导入';
  }

  function renderConversionSummary() {
    const summary = state.lastConversion;
    els.convertedRowsLabel.textContent = summary ? String(summary.convertedRows) : '-';
    els.skippedRowsLabel.textContent = summary ? String(summary.skippedRows) : '-';
    els.totalRowsLabel.textContent = summary ? String(summary.totalRows) : '-';
    els.inputPathLabel.textContent = summary?.inputPath ?? '-';
    els.outputPathLabel.textContent = summary?.outputPath ?? '-';
  }

  function createHeaderCell(label) {
    const th = document.createElement('th');
    th.textContent = label;
    return th;
  }

  function createBodyCell(label, className) {
    const td = document.createElement('td');
    td.textContent = label;
    if (className) {
      td.className = className;
    }
    return td;
  }

  function renderEmpty(container, message) {
    container.replaceChildren();
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = message;
    container.appendChild(empty);
  }

  function renderRusEditor() {
    if (!hasUsableTables(state.editorSex)) {
      renderEmpty(els.rusEditor, '该性别的 RUS 表尚未导入，请通过顶部菜单“表格配置”导入。');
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
          setStatus('表格已修改', true);
        });
        cell.appendChild(input);
        row.appendChild(cell);
      });
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    els.rusEditor.replaceChildren(table);
  }

  function renderScoreAgeEditor() {
    if (!hasUsableTables(state.editorSex)) {
      renderEmpty(els.scoreAgeEditor, '该性别的分数骨龄表尚未导入，请通过顶部菜单“表格配置”导入。');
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
        setStatus('表格已修改', true);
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
        setStatus('表格已修改', true);
      });
      cell.appendChild(input);
      ageRow.appendChild(cell);
    });
    tbody.appendChild(ageRow);

    table.appendChild(tbody);
    els.scoreAgeEditor.replaceChildren(table);
  }

  function renderAll() {
    renderSummary();
    renderConversionSummary();
    renderRusEditor();
    renderScoreAgeEditor();
    if (hasUsableTables('female') || hasUsableTables('male')) {
      setStatus('配置已加载', state.dirty);
    } else {
      setStatus('未检测到可用表格，请先从菜单导入', state.dirty);
    }
  }

  async function loadTables() {
    try {
      setStatus('读取配置中');
      state.tables = await window.tw3rusAPI.getState();
      renderAll();
    } catch (error) {
      console.error(error);
      alert(error.message);
      setStatus('配置读取失败');
    }
  }

  async function handleConvert() {
    try {
      setStatus('正在转化 Excel');
      const result = await window.tw3rusAPI.convertExcel();
      if (result?.canceled) {
        setStatus('已取消');
        return;
      }
      if (result?.summary) {
        state.lastConversion = result.summary;
      }
      renderConversionSummary();
      setStatus('转化完成');
    } catch (error) {
      console.error(error);
      alert(error.message);
      setStatus('转化失败');
    }
  }

  async function handleDownloadTemplate() {
    try {
      setStatus('正在导出模板');
      const result = await window.tw3rusAPI.downloadTemplate();
      if (result?.canceled) {
        setStatus('已取消');
        return;
      }
      setStatus('模板已导出');
    } catch (error) {
      console.error(error);
      alert(error.message);
      setStatus('模板导出失败');
    }
  }

  function bindEvents() {
    els.convertExcelBtn.addEventListener('click', handleConvert);
    els.openAnnotatorBtn.addEventListener('click', () => window.tw3rusAPI.openAnnotatorWindow());
    els.openAnnotatorHeroBtn.addEventListener('click', () => window.tw3rusAPI.openAnnotatorWindow());
    els.downloadTemplateBtn.addEventListener('click', handleDownloadTemplate);
    els.downloadTemplateHeroBtn.addEventListener('click', handleDownloadTemplate);
    els.openDataDirBtn.addEventListener('click', () => window.tw3rusAPI.openDataDir());
    els.saveTablesBtn.addEventListener('click', async () => {
      if (!state.tables) {
        return;
      }
      await window.tw3rusAPI.saveState(state.tables);
      setStatus('表格已保存', false);
    });

    els.editorSexTabs.querySelectorAll('.segmented-btn').forEach((button) => {
      button.addEventListener('click', () => {
        state.editorSex = button.dataset.sex;
        els.editorSexTabs.querySelectorAll('.segmented-btn').forEach((item) => {
          item.classList.toggle('active', item.dataset.sex === state.editorSex);
        });
        renderRusEditor();
        renderScoreAgeEditor();
      });
    });
  }

  async function init() {
    bindEvents();
    if (window.tw3rusAPI.onStateUpdated) {
      window.tw3rusAPI.onStateUpdated((tables) => {
        state.tables = tables;
        renderAll();
      });
    }
    if (window.tw3rusAPI.onConversionCompleted) {
      window.tw3rusAPI.onConversionCompleted((summary) => {
        state.lastConversion = summary;
        renderConversionSummary();
        setStatus('转化完成');
      });
    }
    await loadTables();
  }

  init();
})();
