(() => {
  const state = {
    tables: null,
    editorSex: 'female',
    dirty: false,
    lastConversion: null,
    dicomProgress: null,
    dicomBusy: false,
    currentLanguage: localStorage.getItem('appLanguage') || 'zh',
  };

  const els = {
    dataStatus: document.getElementById('dataStatus'),
    openAnnotatorBtn: document.getElementById('openAnnotatorBtn'),
    openAnnotatorHeroBtn: document.getElementById('openAnnotatorHeroBtn'),
    convertDicomBtn: document.getElementById('convertDicomBtn'),
    convertDicomHeroBtn: document.getElementById('convertDicomHeroBtn'),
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
    dicomProcessedLabel: document.getElementById('dicomProcessedLabel'),
    dicomSuccessLabel: document.getElementById('dicomSuccessLabel'),
    dicomFailedLabel: document.getElementById('dicomFailedLabel'),
    dicomProgressText: document.getElementById('dicomProgressText'),
    dicomProgressPercent: document.getElementById('dicomProgressPercent'),
    dicomProgressFill: document.getElementById('dicomProgressFill'),
    dicomCurrentFileLabel: document.getElementById('dicomCurrentFileLabel'),
    dicomOutputDirLabel: document.getElementById('dicomOutputDirLabel'),
    dicomProgressModal: document.getElementById('dicomProgressModal'),
    dicomProgressModalCloseBtn: document.getElementById('dicomProgressModalCloseBtn'),
    modalDicomProcessedLabel: document.getElementById('modalDicomProcessedLabel'),
    modalDicomSuccessLabel: document.getElementById('modalDicomSuccessLabel'),
    modalDicomFailedLabel: document.getElementById('modalDicomFailedLabel'),
    modalDicomProgressText: document.getElementById('modalDicomProgressText'),
    modalDicomProgressPercent: document.getElementById('modalDicomProgressPercent'),
    modalDicomProgressFill: document.getElementById('modalDicomProgressFill'),
    modalDicomCurrentFileLabel: document.getElementById('modalDicomCurrentFileLabel'),
    modalDicomOutputDirLabel: document.getElementById('modalDicomOutputDirLabel'),
    rusEditor: document.getElementById('rusEditor'),
    scoreAgeEditor: document.getElementById('scoreAgeEditor'),
    editorSexTabs: document.getElementById('editorSexTabs'),
    langTabs: document.getElementById('langTabs'),
  };

  const TRANSLATIONS = {
    zh: {
      kickerLabel: 'TW3-RUS 骨龄工具',
      pageTitle: 'Excel、DICOM和表格编辑器',
      pageSubtitle: '批量转换Excel文件、DICOM转PNG及编辑TW3-RUS表格。',
      sourceLabel: '表格来源',
      lastImportLabel: '最后导入',
      femaleRusLabel: '女性RUS表',
      maleRusLabel: '男性RUS表',
      femaleScoreAgeLabel: '女性分数-骨龄表',
      maleScoreAgeLabel: '男性分数-骨龄表',
      rusTableNotImported: '该性别的RUS表尚未导入，请通过顶部菜单"表格配置"导入。',
      scoreAgeTableNotImported: '该性别的分数-骨龄表尚未导入，请通过顶部菜单"表格配置"导入。',
      tableModified: '表格已修改',
      unsaved: '（未保存）',
      ready: '已就绪',
      notImported: '未导入',
      level: '等级',
      conversionComplete: '转化完成',
      canceled: '已取消',
      conversionFailed: '转化失败',
      downloadingTemplate: '正在导出模板',
      tablesNotFound: '未找到表格',
      loadingConfig: '读取配置中',
      configReadFailed: '配置读取失败',
      convertingExcel: '正在转化Excel',
      configLoaded: '配置已加载',
      noTablesDetected: '未检测到可用表格，请先从菜单导入',
      tablesSaved: '表格已保存',
      score: '分数',
      boneAge: '骨龄',
      convertingDicom: '正在转换DICOM',
      dicomConversionFailed: 'DICOM转换失败',
      openAnnotator: '图像标注工具',
      convertDicom: 'DICOM转PNG',
      downloadTemplate: '下载模板',
      openDataDir: '打开数据目录',
      saveTables: '保存表格',
      convertExcel: '转换Excel',
      batchDicom: '批量DICOM转PNG',
      importExcel: '一步导入Excel并转换',
      importExcelDesc: '选择一个包含TW3-RUS数据的Excel文件，应用程序将自动导入并执行转换。',
      summaryTitle: '当前表格',
      femaleRusLabel: '女性RUS',
      maleRusLabel: '男性RUS',
      femaleScoreAgeLabel: '女性分数-骨龄',
      maleScoreAgeLabel: '男性分数-骨龄',
      dataDirLabel: '数据目录',
      lastImportText: '最后导入',
      lastExcelTitle: '最后Excel转换',
      convertedLabel: '已转换',
      skippedLabel: '已跳过',
      totalLabel: '总数',
      inputLabel: '输入',
      outputLabel: '输出',
      tableEditorTitle: '表格编辑器',
      female: '女性',
      male: '男性',
      rusTableTitle: 'RUS 表格',
      scoreAgeTableTitle: '分数-骨龄表格',
      dicomProgressTitle: 'DICOM 进度',
      processedLabel: '已处理',
      succeededLabel: '成功',
      failedLabel: '失败',
      waitingToStart: '等待开始',
    },
    en: {
      kickerLabel: 'TW3-RUS BONE AGE TOOL',
      pageTitle: 'Excel, DICOM, and Table Editor',
      pageSubtitle: 'Batch convert Excel files, convert DICOM to PNG, and edit TW3-RUS tables.',
      sourceLabel: 'Source',
      lastImportLabel: 'Last Import',
      femaleRusLabel: 'Female RUS Table',
      maleRusLabel: 'Male RUS Table',
      femaleScoreAgeLabel: 'Female Score-Age Table',
      maleScoreAgeLabel: 'Male Score-Age Table',
      rusTableNotImported: 'The RUS table for this gender has not been imported. Please import it from the "Table Configuration" menu.',
      scoreAgeTableNotImported: 'The Score-Age table for this gender has not been imported. Please import it from the "Table Configuration" menu.',
      tableModified: 'Table modified',
      unsaved: ' (unsaved)',
      ready: 'Ready',
      notImported: 'Not imported',
      level: 'Level',
      conversionComplete: 'Conversion complete',
      canceled: 'Canceled',
      conversionFailed: 'Conversion failed',
      downloadingTemplate: 'Exporting template',
      tablesNotFound: 'Tables not found',
      loadingConfig: 'Loading config',
      configReadFailed: 'Config read failed',
      convertingExcel: 'Converting Excel',
      configLoaded: 'Config loaded',
      noTablesDetected: 'No tables detected. Please import from menu.',
      tablesSaved: 'Tables saved',
      score: 'Score',
      boneAge: 'Bone Age',
      convertingDicom: 'Converting DICOM',
      dicomConversionFailed: 'DICOM conversion failed',
      openAnnotator: 'Image Annotator',
      convertDicom: 'DICOM to PNG',
      downloadTemplate: 'Download Template',
      openDataDir: 'Open Data Dir',
      saveTables: 'Save Tables',
      convertExcel: 'Convert Excel',
      batchDicom: 'Batch DICOM to PNG',
      importExcel: 'Import Excel and convert in one step',
      importExcelDesc: 'Select an Excel file containing TW3-RUS data, and the application will automatically import and perform the conversion.',
      summaryTitle: 'Current Tables',
      femaleRusLabel: 'Female RUS',
      maleRusLabel: 'Male RUS',
      femaleScoreAgeLabel: 'Female Score-Age',
      maleScoreAgeLabel: 'Male Score-Age',
      dataDirLabel: 'Data dir',
      lastImportText: 'Last import',
      lastExcelTitle: 'Last Excel Conversion',
      convertedLabel: 'Converted',
      skippedLabel: 'Skipped',
      totalLabel: 'Total',
      inputLabel: 'Input',
      outputLabel: 'Output',
      tableEditorTitle: 'Table Editor',
      female: 'Female',
      male: 'Male',
      rusTableTitle: 'RUS Table',
      scoreAgeTableTitle: 'Score-Age Table',
      dicomProgressTitle: 'DICOM Progress',
      processedLabel: 'Processed',
      succeededLabel: 'Succeeded',
      failedLabel: 'Failed',
      waitingToStart: 'Waiting to start',
    },
  };

  function t(key, ...args) {
    const template = TRANSLATIONS[state.currentLanguage][key] || TRANSLATIONS['zh'][key] || key;
    return formatMessage(template, ...args);
  }

  function formatMessage(template, ...args) {
    return template.replace(/{(\d+)}/g, (match, index) => {
      return typeof args[index] !== 'undefined' ? args[index] : match;
    });
  }

  function setStatus(message, dirty = state.dirty) {
    state.dirty = dirty;
    els.dataStatus.textContent = dirty ? `${message}${t('unsaved')}` : message;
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

  function applyTranslations() {
    document.getElementById('kickerLabel').textContent = t('kickerLabel');
    document.getElementById('pageTitle').textContent = t('pageTitle');
    document.getElementById('pageSubtitle').textContent = t('pageSubtitle');
    if (els.openAnnotatorBtn) els.openAnnotatorBtn.textContent = t('openAnnotator');
    if (els.openAnnotatorHeroBtn) els.openAnnotatorHeroBtn.textContent = t('openAnnotator');
    if (els.convertDicomBtn) els.convertDicomBtn.textContent = t('convertDicom');
    if (els.convertDicomHeroBtn) els.convertDicomHeroBtn.textContent = t('batchDicom');
    if (els.downloadTemplateBtn) els.downloadTemplateBtn.textContent = t('downloadTemplate');
    if (els.downloadTemplateHeroBtn) els.downloadTemplateHeroBtn.textContent = t('downloadTemplate');
    if (els.openDataDirBtn) els.openDataDirBtn.textContent = t('openDataDir');
    if (els.saveTablesBtn) els.saveTablesBtn.textContent = t('saveTables');
    if (els.convertExcelBtn) els.convertExcelBtn.textContent = t('convertExcel');
    const heroTitle = document.getElementById('heroTitle');
    const heroDesc = document.getElementById('heroDescription');
    if (heroTitle) heroTitle.textContent = t('importExcel');
    if (heroDesc) heroDesc.textContent = t('importExcelDesc');

    // New translation keys for complete Chinese localization
    const summaryTitle = document.getElementById('summaryTitle');
    if (summaryTitle) summaryTitle.textContent = t('summaryTitle');

    const femaleRusLabel = document.getElementById('femaleRusLabel');
    if (femaleRusLabel) femaleRusLabel.textContent = t('femaleRusLabel');

    const maleRusLabel = document.getElementById('maleRusLabel');
    if (maleRusLabel) maleRusLabel.textContent = t('maleRusLabel');

    const femaleScoreAgeLabel = document.getElementById('femaleScoreAgeLabel');
    if (femaleScoreAgeLabel) femaleScoreAgeLabel.textContent = t('femaleScoreAgeLabel');

    const maleScoreAgeLabel = document.getElementById('maleScoreAgeLabel');
    if (maleScoreAgeLabel) maleScoreAgeLabel.textContent = t('maleScoreAgeLabel');

    const dataDirLabel = document.getElementById('dataDirLabel');
    if (dataDirLabel) dataDirLabel.textContent = t('dataDirLabel');

    const lastImportText = document.getElementById('lastImportText');
    if (lastImportText) lastImportText.textContent = t('lastImportText');

    const lastExcelTitle = document.getElementById('lastExcelTitle');
    if (lastExcelTitle) lastExcelTitle.textContent = t('lastExcelTitle');

    const convertedLabel = document.getElementById('convertedLabel');
    if (convertedLabel) convertedLabel.textContent = t('convertedLabel');

    const skippedLabel = document.getElementById('skippedLabel');
    if (skippedLabel) skippedLabel.textContent = t('skippedLabel');

    const totalLabel = document.getElementById('totalLabel');
    if (totalLabel) totalLabel.textContent = t('totalLabel');

    const inputLabel = document.getElementById('inputLabel');
    if (inputLabel) inputLabel.textContent = t('inputLabel');

    const outputLabel = document.getElementById('outputLabel');
    if (outputLabel) outputLabel.textContent = t('outputLabel');

    const tableEditorTitle = document.getElementById('tableEditorTitle');
    if (tableEditorTitle) tableEditorTitle.textContent = t('tableEditorTitle');

    const femaleTab = document.getElementById('femaleTab');
    if (femaleTab) femaleTab.textContent = t('female');

    const maleTab = document.getElementById('maleTab');
    if (maleTab) maleTab.textContent = t('male');

    const rusTableTitle = document.getElementById('rusTableTitle');
    if (rusTableTitle) rusTableTitle.textContent = t('rusTableTitle');

    const scoreAgeTableTitle = document.getElementById('scoreAgeTableTitle');
    if (scoreAgeTableTitle) scoreAgeTableTitle.textContent = t('scoreAgeTableTitle');

    const dicomProgressTitle = document.getElementById('dicomProgressTitle');
    if (dicomProgressTitle) dicomProgressTitle.textContent = t('dicomProgressTitle');

    const processedLabel = document.getElementById('processedLabel');
    if (processedLabel) processedLabel.textContent = t('processedLabel');

    const succeededLabel = document.getElementById('succeededLabel');
    if (succeededLabel) succeededLabel.textContent = t('succeededLabel');

    const failedLabel = document.getElementById('failedLabel');
    if (failedLabel) failedLabel.textContent = t('failedLabel');

    const modalDicomProgressText = document.getElementById('modalDicomProgressText');
    if (modalDicomProgressText && modalDicomProgressText.textContent === 'Waiting to start') {
      modalDicomProgressText.textContent = t('waitingToStart');
    }
  }

  function bindLanguageSwitcher() {
    if (!els.langTabs) return;
    els.langTabs.querySelectorAll('.segmented-btn').forEach((button) => {
      button.addEventListener('click', () => {
        const newLang = button.dataset.lang;
        if (!newLang || newLang === state.currentLanguage) return;
        state.currentLanguage = newLang;
        localStorage.setItem('appLanguage', newLang);
        els.langTabs.querySelectorAll('.segmented-btn').forEach((item) => {
          item.classList.toggle('active', item.dataset.lang === newLang);
        });
        applyTranslations();
        renderSummary();
        renderRusEditor();
        renderScoreAgeEditor();
      });
    });
  }

  function renderSummary() {
    const meta = state.tables?.meta ?? {};
    els.sourceLabel.textContent = meta.source ?? '-';
    els.lastImportLabel.textContent = meta.last_import
      ? `${meta.last_import.sex} / ${meta.last_import.kind} / ${new Date(meta.last_import.imported_at).toLocaleString()}`
      : '-';

    els.femaleRusStatus.textContent = state.tables?.rus?.female?.bones?.length ? t('ready') : t('notImported');
    els.maleRusStatus.textContent = state.tables?.rus?.male?.bones?.length ? t('ready') : t('notImported');
    els.femaleScoreAgeStatus.textContent = state.tables?.scoreAge?.female?.scores?.length ? t('ready') : t('notImported');
    els.maleScoreAgeStatus.textContent = state.tables?.scoreAge?.male?.scores?.length ? t('ready') : t('notImported');
  }

  function renderConversionSummary() {
    const summary = state.lastConversion;
    els.convertedRowsLabel.textContent = summary ? String(summary.convertedRows) : '-';
    els.skippedRowsLabel.textContent = summary ? String(summary.skippedRows) : '-';
    els.totalRowsLabel.textContent = summary ? String(summary.totalRows) : '-';
    els.inputPathLabel.textContent = summary?.inputPath ?? '-';
    els.outputPathLabel.textContent = summary?.outputPath ?? '-';
  }

  function setBusyButtons(disabled) {
    [
      els.convertDicomBtn,
      els.convertDicomHeroBtn,
      els.convertExcelBtn,
      els.downloadTemplateBtn,
      els.downloadTemplateHeroBtn,
      els.openAnnotatorBtn,
      els.openAnnotatorHeroBtn,
      els.saveTablesBtn,
    ].forEach((button) => {
      if (button) {
        button.disabled = disabled;
      }
    });
  }

  function showDicomProgressModal() {
    if (els.dicomProgressModal) {
      els.dicomProgressModal.classList.remove('hidden');
    }
  }

  function hideDicomProgressModal() {
    if (els.dicomProgressModal) {
      els.dicomProgressModal.classList.add('hidden');
    }
  }

  function renderDicomProgress() {
    const progress = state.dicomProgress;
    if (!progress) {
      hideDicomProgressModal();
      return;
    }

    showDicomProgressModal();
    
    els.modalDicomProcessedLabel.textContent = `${progress.processedFiles}/${progress.totalFiles}`;
    els.modalDicomSuccessLabel.textContent = String(progress.convertedFiles ?? 0);
    els.modalDicomFailedLabel.textContent = String(progress.failedFiles ?? 0);
    els.modalDicomProgressText.textContent =
      progress.phase === 'completed'
        ? `转换完成，成功 ${progress.convertedFiles ?? 0} 个`
        : `正在处理 ${progress.processedFiles}/${progress.totalFiles}`;
    els.modalDicomProgressPercent.textContent = `${progress.percent ?? 0}%`;
    els.modalDicomProgressFill.style.width = `${progress.percent ?? 0}%`;
    els.modalDicomCurrentFileLabel.textContent = progress.currentFile || '-';
    els.modalDicomOutputDirLabel.textContent = progress.outputDir || '-';
    
    if (progress.phase === 'completed') {
      setTimeout(hideDicomProgressModal, 1500);
    }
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
      renderEmpty(els.rusEditor, t('rusTableNotImported'));
      return;
    }

    const rus = state.tables.rus[state.editorSex];
    const table = document.createElement('table');
    table.className = 'editor-table';
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    headerRow.appendChild(createHeaderCell(t('level')));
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
          setStatus(t('tableModified'), true);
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
      renderEmpty(els.scoreAgeEditor, t('scoreAgeTableNotImported'));
      return;
    }

    const scoreAge = state.tables.scoreAge[state.editorSex];
    const table = document.createElement('table');
    table.className = 'editor-table';
    const tbody = document.createElement('tbody');

    const scoreRow = document.createElement('tr');
    scoreRow.appendChild(createBodyCell(t('score'), 'level'));
    scoreAge.scores.forEach((score, index) => {
      const cell = document.createElement('td');
      const input = document.createElement('input');
      input.type = 'number';
      input.step = '0.1';
      input.value = score;
      input.addEventListener('input', () => {
        scoreAge.scores[index] = Number(input.value) || 0;
        setStatus(t('tableModified'), true);
      });
      cell.appendChild(input);
      scoreRow.appendChild(cell);
    });
    tbody.appendChild(scoreRow);

    const ageRow = document.createElement('tr');
    ageRow.appendChild(createBodyCell(t('boneAge'), 'level'));
    scoreAge.ages.forEach((age, index) => {
      const cell = document.createElement('td');
      const input = document.createElement('input');
      input.type = 'number';
      input.step = '0.1';
      input.value = age;
      input.addEventListener('input', () => {
        scoreAge.ages[index] = Number(input.value) || 0;
        setStatus(t('tableModified'), true);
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
    renderDicomProgress();
    renderRusEditor();
    renderScoreAgeEditor();
    if (hasUsableTables('female') || hasUsableTables('male')) {
      setStatus(t('configLoaded'), state.dirty);
    } else {
      setStatus(t('noTablesDetected'), state.dirty);
    }
  }

  async function loadTables() {
    try {
      setStatus(t('loadingConfig'));
      state.tables = await window.tw3rusAPI.getState();
      renderAll();
    } catch (error) {
      console.error(error);
      alert(error.message);
      setStatus(t('configReadFailed'));
    }
  }

  async function handleConvert() {
    try {
      setStatus(t('convertingExcel'));
      const result = await window.tw3rusAPI.convertExcel();
      if (result?.canceled) {
        setStatus(t('canceled'));
        return;
      }
      if (result?.summary) {
        state.lastConversion = result.summary;
      }
      renderConversionSummary();
      setStatus(t('conversionComplete'));
    } catch (error) {
      console.error(error);
      alert(error.message);
      setStatus(t('conversionFailed'));
    }
  }

  async function handleDownloadTemplate() {
    try {
      setStatus(t('downloadingTemplate'));
      const result = await window.tw3rusAPI.downloadTemplate();
      if (result?.canceled) {
        setStatus(t('canceled'));
        return;
      }
      setStatus(t('conversionComplete'));
    } catch (error) {
      console.error(error);
      alert(error.message);
      setStatus(t('conversionFailed'));
    }
  }

  async function handleConvertDicom() {
    try {
      setStatus(t('convertingDicom'));
      const result = await window.tw3rusAPI.convertDicom();
      if (result?.canceled) {
        setStatus(t('canceled'));
        return;
      }
      setStatus(`DICOM 转换完成：${result.summary.convertedFiles} 个成功`);
    } catch (error) {
      console.error(error);
      alert(error.message);
      setStatus(t('dicomConversionFailed'));
    }
  }

  function bindEvents() {
    els.convertExcelBtn.addEventListener('click', handleConvert);
    els.openAnnotatorBtn.addEventListener('click', () => window.tw3rusAPI.openAnnotatorWindow());
    els.openAnnotatorHeroBtn.addEventListener('click', () => window.tw3rusAPI.openAnnotatorWindow());
    els.convertDicomBtn.addEventListener('click', handleConvertDicom);
    els.convertDicomHeroBtn.addEventListener('click', handleConvertDicom);
    els.downloadTemplateBtn.addEventListener('click', handleDownloadTemplate);
    els.downloadTemplateHeroBtn.addEventListener('click', handleDownloadTemplate);
    els.openDataDirBtn.addEventListener('click', () => window.tw3rusAPI.openDataDir());
    els.saveTablesBtn.addEventListener('click', async () => {
      if (!state.tables) {
        return;
      }
      await window.tw3rusAPI.saveState(state.tables);
      setStatus(t('tablesSaved'), false);
    });

    if (els.dicomProgressModalCloseBtn) {
      els.dicomProgressModalCloseBtn.addEventListener('click', hideDicomProgressModal);
    }
    if (els.dicomProgressModal) {
      els.dicomProgressModal.addEventListener('click', (event) => {
        if (event.target.dataset.close !== undefined || event.target === els.dicomProgressModal) {
          hideDicomProgressModal();
        }
      });
    }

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
    const savedLang = state.currentLanguage;
    if (els.langTabs) {
      els.langTabs.querySelectorAll('.segmented-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.lang === savedLang);
      });
    }
    bindEvents();
    bindLanguageSwitcher();
    applyTranslations();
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
        setStatus(t('conversionComplete'));
      });
    }
    if (window.tw3rusAPI.onDicomProgress) {
      window.tw3rusAPI.onDicomProgress((payload) => {
        state.dicomProgress = payload;
        renderDicomProgress();
      });
    }
    await loadTables();
  }

  init();
})();
