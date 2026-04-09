'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const XLSX = require('xlsx');
const sharp = require('sharp');
const dicomParser = require('dicom-parser');
const dcmjs = require('dcmjs');
const dcmjsCodecs = require('dcmjs-codecs');
const { isImageFile, naturalSort } = require('./utils');
const { NativeCodecs, Transcoder, constants: codecConstants } = dcmjsCodecs;
const { TransferSyntax } = codecConstants;

const DEFAULT_RUS_DIR = '/data/hxly/datasets/BoneAge/SZCH/annotations/RUS';
const PERSIST_FILE = 'tw3-rus-tables.json';
const DEFAULT_OUTPUT_SUFFIX = '_converted.xlsx';
const TEMPLATE_FILE_NAME = 'bone_age_template.xlsx';
const IMAGE_ANNOTATION_FILE = '.tw3-rus-image-annotations.json';
const IMAGE_ANNOTATION_EXPORT_FILE = 'image_annotations.xlsx';
const IMAGE_RECENT_FILE = 'tw3-rus-image-recent.json';
const DICOM_OUTPUT_SUFFIX = '.png';
const DICOM_ERROR_LOG_FILE = 'dicom_convert_errors.csv';

let mainWindow = null;
let tablesState = null;
let annotatorWindow = null;
let codecsInitPromise = null;

dcmjs.log.setLevel('silent');

function hasUsableTablesForSex(state, sex) {
  const rus = state?.rus?.[sex];
  const scoreAge = state?.scoreAge?.[sex];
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

function createEmptyRusTable() {
  return {
    levels: [],
    bones: [],
    scores: {},
  };
}

function createEmptyScoreAgeTable() {
  return {
    scores: [],
    ages: [],
  };
}

function createEmptyTablesState(meta = {}) {
  return {
    rus: {
      female: createEmptyRusTable(),
      male: createEmptyRusTable(),
    },
    scoreAge: {
      female: createEmptyScoreAgeTable(),
      male: createEmptyScoreAgeTable(),
    },
    meta: {
      source: DEFAULT_RUS_DIR,
      loaded_at: new Date().toISOString(),
      defaults_available: false,
      ...meta,
    },
  };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#0c0e12',
    autoHideMenuBar: false,
    title: 'TW3-RUS Translation',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: true,
      spellcheck: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault());

  mainWindow.loadFile(path.join(__dirname, '../renderer/converter-safe.html'));
}

function createAnnotatorWindow() {
  if (annotatorWindow && !annotatorWindow.isDestroyed()) {
    annotatorWindow.focus();
    return annotatorWindow;
  }

  annotatorWindow = new BrowserWindow({
    width: 1500,
    height: 980,
    minWidth: 1200,
    minHeight: 760,
    backgroundColor: '#0b1017',
    autoHideMenuBar: false,
    title: '图片分级标注',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: true,
      spellcheck: false,
    },
  });

  annotatorWindow.on('closed', () => {
    annotatorWindow = null;
  });

  annotatorWindow.loadFile(path.join(__dirname, '../renderer/annotator.html'));
  return annotatorWindow;
}

function notifyRendererStateUpdated() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  mainWindow.webContents.send('rus:state-updated', tablesState);
}

function notifyConversionCompleted(payload) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  mainWindow.webContents.send('rus:conversion-complete', payload);
}

function notifyDicomProgress(payload) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  mainWindow.webContents.send('rus:dicom-progress', payload);
}

function getGradeOptions() {
  const state = requireTables();
  const femaleLevels = state?.rus?.female?.levels ?? [];
  const maleLevels = state?.rus?.male?.levels ?? [];
  return Array.from(new Set([...femaleLevels, ...maleLevels]));
}

function getImageAnnotationPath(imageDir) {
  return path.join(imageDir, IMAGE_ANNOTATION_FILE);
}

function createEmptyGradeMap() {
  return Object.fromEntries(Array.from({ length: 13 }, (_, index) => [String(index), '']));
}

async function readImageEntries(imageDir) {
  const entries = fs
    .readdirSync(imageDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && isImageFile(entry.name))
    .map((entry) => entry.name)
    .sort(naturalSort);

  const images = [];
  for (const fileName of entries) {
    const filePath = path.join(imageDir, fileName);
    const metadata = await sharp(filePath).metadata();
    images.push({
      id: fileName,
      fileName,
      filePath,
      width: metadata.width ?? 0,
      height: metadata.height ?? 0,
    });
  }
  return images;
}

async function loadImageAnnotationProject(imageDir) {
  const projectPath = getImageAnnotationPath(imageDir);
  const images = await readImageEntries(imageDir);
  const existing = fs.existsSync(projectPath)
    ? JSON.parse(fs.readFileSync(projectPath, 'utf8'))
    : { annotations: {}, meta: {} };

  const annotations = {};
  images.forEach((image) => {
    annotations[image.fileName] = {
      fileName: image.fileName,
      grades: {
        ...createEmptyGradeMap(),
        ...(existing.annotations?.[image.fileName]?.grades ?? {}),
      },
      ageMonth: existing.annotations?.[image.fileName]?.ageMonth ?? '',
      gender: existing.annotations?.[image.fileName]?.gender ?? '',
      note: existing.annotations?.[image.fileName]?.note ?? '',
      updatedAt: existing.annotations?.[image.fileName]?.updatedAt ?? null,
    };
  });

  return {
    imageDir,
    projectPath,
    images,
    annotations,
    gradeOptions: getGradeOptions(),
    meta: {
      loadedAt: new Date().toISOString(),
      imageCount: images.length,
    },
  };
}

function persistImageAnnotationProject(project) {
  const payload = {
    imageDir: project.imageDir,
    annotations: project.annotations,
    meta: {
      ...(project.meta ?? {}),
      savedAt: new Date().toISOString(),
    },
  };
  fs.writeFileSync(project.projectPath, JSON.stringify(payload, null, 2), 'utf8');
  return payload;
}

function buildAppMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '批量导入图片并标注',
          click: async () => {
            createAnnotatorWindow();
          },
        },
        {
          label: 'DICOM 转 PNG',
          click: async () => {
            await convertDicomFromDialog();
          },
        },
        { type: 'separator' },
        {
          label: '导入 Excel 并一键转化',
          click: async () => {
            await convertDatasetFromDialog();
          },
        },
        {
          label: '下载模板',
          click: async () => {
            await exportTemplateFromDialog();
          },
        },
        { type: 'separator' },
        {
          label: '打开数据目录',
          click: async () => {
            const state = requireTables();
            const target = state?.meta?.source ?? DEFAULT_RUS_DIR;
            await shell.openPath(target);
          },
        },
        { type: 'separator' },
        {
          label: '退出',
          role: 'quit',
        },
      ],
    },
    {
      label: '表格配置',
      submenu: [
        {
          label: '载入默认 CSV',
          click: async () => {
            tablesState = loadDefaultTables();
            tablesState = persistTables(tablesState);
            notifyRendererStateUpdated();
          },
        },
        { type: 'separator' },
        {
          label: '导入女性 RUS 表',
          click: async () => {
            await importTableFromDialog('rus', 'female');
          },
        },
        {
          label: '导入男性 RUS 表',
          click: async () => {
            await importTableFromDialog('rus', 'male');
          },
        },
        {
          label: '导入女性分数骨龄表',
          click: async () => {
            await importTableFromDialog('scoreAge', 'female');
          },
        },
        {
          label: '导入男性分数骨龄表',
          click: async () => {
            await importTableFromDialog('scoreAge', 'male');
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  tablesState = loadPersistedTables() ?? loadDefaultTables();
  createWindow();
  buildAppMenu();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

function getPersistPath() {
  return path.join(app.getPath('userData'), PERSIST_FILE);
}

function getRecentImageDirPath() {
  return path.join(app.getPath('userData'), IMAGE_RECENT_FILE);
}

function saveRecentImageDir(imageDir) {
  fs.writeFileSync(getRecentImageDirPath(), JSON.stringify({ imageDir }, null, 2), 'utf8');
}

function loadRecentImageDir() {
  const filePath = getRecentImageDirPath();
  if (!fs.existsSync(filePath)) {
    return null;
  }
  const payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  return payload?.imageDir && fs.existsSync(payload.imageDir) ? payload.imageDir : null;
}

function readCsv(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  return content
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/^\uFEFF/, ''))
    .filter((line) => line.trim().length > 0)
    .map((line) => line.split(','));
}

function normalizeCell(value) {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).trim();
}

function toNumber(value) {
  const num = Number(String(value).trim());
  return Number.isFinite(num) ? num : 0;
}

function parseRusTable(rows) {
  if (!rows || rows.length === 0) {
    throw new Error('RUS table is empty.');
  }
  const header = rows[0].map(normalizeCell);
  const bones = header.slice(1).filter((item) => item.length > 0);
  const levels = [];
  const scores = {};
  for (let i = 1; i < rows.length; i += 1) {
    const row = rows[i].map(normalizeCell);
    const level = row[0];
    if (!level) {
      continue;
    }
    levels.push(level);
    scores[level] = {};
    for (let j = 0; j < bones.length; j += 1) {
      scores[level][bones[j]] = toNumber(row[j + 1]);
    }
  }

  if (levels.length === 0 || bones.length === 0) {
    throw new Error('RUS table is missing levels or bones.');
  }

  return { levels, bones, scores };
}

function parseScoreAgeTable(rows) {
  if (!rows || rows.length < 2) {
    throw new Error('Score-Age table must have at least 2 rows.');
  }
  const scoreRow = rows[0].map(normalizeCell).filter((item) => item.length > 0);
  const ageRow = rows[1].map(normalizeCell).filter((item) => item.length > 0);
  if (scoreRow.length === 0 || ageRow.length === 0) {
    throw new Error('Score-Age table is empty.');
  }
  const scores = scoreRow.map(toNumber);
  const ages = ageRow.map(toNumber);
  return { scores, ages };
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
      const ratio = right === left ? 0 : (totalScore - left) / (right - left);
      return ages[i] + ratio * (ages[i + 1] - ages[i]);
    }
  }
  return ages[ages.length - 1];
}

function normalizeHeaderKey(value) {
  return normalizeCell(value).toLowerCase().replace(/[\s_\-()/]/g, '');
}

function inferSex(value) {
  const normalized = normalizeHeaderKey(value);
  if (['f', 'female', 'girl', 'woman', 'women', '女', '女童'].includes(normalized)) {
    return 'female';
  }
  if (['m', 'male', 'boy', 'man', 'men', '男', '男童'].includes(normalized)) {
    return 'male';
  }
  return null;
}

function getDefaultBoneAliases(table) {
  return Object.fromEntries(table.bones.map((bone, index) => [bone, [String(index), normalizeHeaderKey(bone)]]));
}

function resolveBoneColumnIndices(headers, table) {
  const normalizedHeaders = headers.map((header) => normalizeHeaderKey(header));
  const aliasesByBone = getDefaultBoneAliases(table);
  return table.bones.map((bone) => {
    const aliases = aliasesByBone[bone];
    const index = normalizedHeaders.findIndex((header) => aliases.includes(header));
    return { bone, index };
  });
}

function findHeaderIndex(headers, aliases) {
  const normalizedHeaders = headers.map((header) => normalizeHeaderKey(header));
  return normalizedHeaders.findIndex((header) => aliases.includes(header));
}

function buildRowObject(headers, row) {
  return Object.fromEntries(headers.map((header, index) => [header, row[index] ?? '']));
}

function computeBoneAgeFromGrades(sex, gradeMap, state) {
  if (!sex || !hasUsableTablesForSex(state, sex)) {
    return null;
  }

  const rusTable = state.rus[sex];
  const scoreAgeTable = state.scoreAge[sex];
  let totalScore = 0;
  let gradedCount = 0;

  rusTable.bones.forEach((bone, index) => {
    const level = normalizeCell(gradeMap?.[String(index)]).toUpperCase();
    if (!level) {
      return;
    }
    totalScore += rusTable.scores[level]?.[bone] ?? 0;
    gradedCount += 1;
  });

  if (gradedCount === 0) {
    return null;
  }

  const ageYears = interpolateAge(totalScore, scoreAgeTable);
  const ageMonths = typeof ageYears === 'number' && Number.isFinite(ageYears) ? Math.round(ageYears * 12) : '';
  return {
    totalScore: Number.isInteger(totalScore) ? totalScore : Number(totalScore.toFixed(1)),
    ageYears,
    ageMonths,
    gradedCount,
  };
}

function loadDefaultTables() {
  const requiredFiles = {
    femaleRus: path.join(DEFAULT_RUS_DIR, 'Female_rus.csv'),
    maleRus: path.join(DEFAULT_RUS_DIR, 'Male_rus.csv'),
    femaleScoreAge: path.join(DEFAULT_RUS_DIR, 'Female_scoreAge.csv'),
    maleScoreAge: path.join(DEFAULT_RUS_DIR, 'Male_scoreAge.csv'),
  };

  const missingFiles = Object.values(requiredFiles).filter((filePath) => !fs.existsSync(filePath));
  if (missingFiles.length > 0) {
    return createEmptyTablesState({
      missing_defaults: missingFiles,
    });
  }

  const femaleRus = parseRusTable(readCsv(requiredFiles.femaleRus));
  const maleRus = parseRusTable(readCsv(requiredFiles.maleRus));
  const femaleScoreAge = parseScoreAgeTable(readCsv(requiredFiles.femaleScoreAge));
  const maleScoreAge = parseScoreAgeTable(readCsv(requiredFiles.maleScoreAge));

  return {
    rus: {
      female: femaleRus,
      male: maleRus,
    },
    scoreAge: {
      female: femaleScoreAge,
      male: maleScoreAge,
    },
    meta: {
      source: DEFAULT_RUS_DIR,
      loaded_at: new Date().toISOString(),
      defaults_available: true,
    },
  };
}

function loadPersistedTables() {
  const persistPath = getPersistPath();
  if (!fs.existsSync(persistPath)) {
    return null;
  }
  const payload = JSON.parse(fs.readFileSync(persistPath, 'utf8'));
  if (!payload?.rus?.female || !payload?.rus?.male) {
    return null;
  }
  return payload;
}

function persistTables(state) {
  const persistPath = getPersistPath();
  const payload = {
    ...state,
    meta: {
      ...(state.meta ?? {}),
      saved_at: new Date().toISOString(),
    },
  };
  fs.writeFileSync(persistPath, JSON.stringify(payload, null, 2), 'utf8');
  return payload;
}

function parseWorkbook(filePath, kind) {
  const extension = path.extname(filePath).toLowerCase();
  let rows;

  if (extension === '.csv') {
    rows = readCsv(filePath);
  } else {
    const workbook = XLSX.readFile(filePath, { cellText: false, cellDates: false });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      throw new Error('Excel file has no sheets.');
    }
    const sheet = workbook.Sheets[sheetName];
    rows = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false, defval: '' });
  }

  if (kind === 'rus') {
    return parseRusTable(rows);
  }
  if (kind === 'scoreAge') {
    return parseScoreAgeTable(rows);
  }
  throw new Error(`Unknown Excel import kind: ${kind}`);
}

async function chooseExcelFile() {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Import table',
    properties: ['openFile'],
    filters: [
      { name: 'Supported Tables', extensions: ['csv', 'xlsx', 'xls'] },
      { name: 'CSV', extensions: ['csv'] },
      { name: 'Excel', extensions: ['xlsx', 'xls'] },
    ],
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  return result.filePaths[0];
}

async function chooseDicomFiles() {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '选择 DICOM 文件',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'DICOM', extensions: ['dcm', 'dicom'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  return result.filePaths;
}

async function chooseDicomDirectory() {
  return chooseOutputDirectory('选择 DICOM 根目录', mainWindow);
}

async function chooseImageDirectory(targetWindow = annotatorWindow ?? mainWindow) {
  const result = await dialog.showOpenDialog(targetWindow, {
    title: '选择图片目录',
    properties: ['openDirectory'],
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  return result.filePaths[0];
}

async function chooseOutputDirectory(title = '选择输出目录', targetWindow = mainWindow) {
  const result = await dialog.showOpenDialog(targetWindow, {
    title,
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || result.filePaths.length === 0) {
    return null;
  }
  return result.filePaths[0];
}

async function chooseOutputFile(inputPath) {
  const parsed = path.parse(inputPath);
  const defaultPath = path.join(parsed.dir, `${parsed.name}${DEFAULT_OUTPUT_SUFFIX}`);
  const result = await dialog.showSaveDialog(mainWindow, {
    title: '保存转化结果',
    defaultPath,
    filters: [{ name: 'Excel', extensions: ['xlsx'] }],
  });
  if (result.canceled || !result.filePath) {
    return null;
  }
  return result.filePath;
}

async function chooseTemplateOutputFile() {
  const result = await dialog.showSaveDialog(mainWindow, {
    title: '保存模板',
    defaultPath: path.join(app.getPath('documents'), TEMPLATE_FILE_NAME),
    filters: [{ name: 'Excel', extensions: ['xlsx'] }],
  });
  if (result.canceled || !result.filePath) {
    return null;
  }
  return result.filePath;
}

async function chooseAnnotationExportFile(imageDir) {
  const result = await dialog.showSaveDialog(annotatorWindow ?? mainWindow, {
    title: '导出标注 Excel',
    defaultPath: path.join(imageDir, IMAGE_ANNOTATION_EXPORT_FILE),
    filters: [{ name: 'Excel', extensions: ['xlsx'] }],
  });
  if (result.canceled || !result.filePath) {
    return null;
  }
  return result.filePath;
}

function requireTables() {
  if (!tablesState) {
    tablesState = loadDefaultTables() ?? createEmptyTablesState();
  }
  return tablesState;
}

async function showImportSuccessMessage(kind, sex, filePath) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  const tableName = kind === 'rus' ? 'RUS table' : 'Score-Age table';
  await dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'Import Successful',
    message: `${sex} ${tableName} imported successfully.`,
    detail: filePath,
    buttons: ['OK'],
  });
}

async function showConvertSuccessMessage(summary) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  await dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: '转化完成',
    message: `已完成 ${summary.convertedRows} 行骨龄转化`,
    detail: `输出文件：${summary.outputPath}\n跳过行数：${summary.skippedRows}`,
    buttons: ['确定'],
  });
}

async function showTemplateSuccessMessage(filePath) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  await dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: '模板已导出',
    message: 'Excel 模板已生成。',
    detail: filePath,
    buttons: ['确定'],
  });
}

async function showAnnotationExportSuccessMessage(filePath) {
  const targetWindow = annotatorWindow && !annotatorWindow.isDestroyed() ? annotatorWindow : mainWindow;
  if (!targetWindow || targetWindow.isDestroyed()) {
    return;
  }
  await dialog.showMessageBox(targetWindow, {
    type: 'info',
    title: '导出完成',
    message: '标注 Excel 已导出。',
    detail: filePath,
    buttons: ['确定'],
  });
}

async function showDicomConvertSuccessMessage(summary) {
  if (!mainWindow || mainWindow.isDestroyed()) {
    return;
  }
  await dialog.showMessageBox(mainWindow, {
    type: 'info',
    title: 'DICOM 转换完成',
    message: `已完成 ${summary.convertedFiles} 个文件转换`,
    detail: `来源：${summary.inputRootDir ?? '手动选择文件'}\n输出目录：${summary.outputDir}\n失败数量：${summary.failedFiles}${
      summary.errorLogPath ? `\n失败日志：${summary.errorLogPath}` : ''
    }`,
    buttons: ['确定'],
  });
}

function escapeCsvCell(value) {
  const text = String(value ?? '');
  if (!/[",\r\n]/.test(text)) {
    return text;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

function writeDicomErrorLog(outputDir, failures) {
  if (!failures || failures.length === 0) {
    return null;
  }
  const logPath = path.join(outputDir, DICOM_ERROR_LOG_FILE);
  const lines = [
    [
      'file',
      'error',
      'transfer_syntax_uid',
      'photometric_interpretation',
      'bits_allocated',
      'samples_per_pixel',
      'pixel_representation',
      'rows',
      'columns',
    ],
    ...failures.map((item) => [
      item.file,
      item.error,
      item.transferSyntaxUID ?? '',
      item.photometricInterpretation ?? '',
      item.bitsAllocated ?? '',
      item.samplesPerPixel ?? '',
      item.pixelRepresentation ?? '',
      item.rows ?? '',
      item.columns ?? '',
    ]),
  ].map((row) => row.map(escapeCsvCell).join(','));
  fs.writeFileSync(logPath, `\uFEFF${lines.join('\n')}\n`, 'utf8');
  return logPath;
}

async function importTableFromDialog(kind, sex) {
  const filePath = await chooseExcelFile();
  if (!filePath) {
    return { canceled: true };
  }
  const parsed = parseWorkbook(filePath, kind);
  const state = requireTables();
  state[kind][sex] = parsed;
  state.meta = {
    ...(state.meta ?? {}),
    last_import: {
      kind,
      sex,
      filePath,
      imported_at: new Date().toISOString(),
    },
  };
  tablesState = persistTables(state);
  notifyRendererStateUpdated();
  await showImportSuccessMessage(kind, sex, filePath);
  return {
    canceled: false,
    tables: tablesState,
  };
}

async function exportTemplateFromDialog() {
  const outputPath = await chooseTemplateOutputFile();
  if (!outputPath) {
    return { canceled: true };
  }

  const templateRows = [
    [
      'id',
      'age_month',
      'gender',
      '0',
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
      '12',
      'C0',
      'C1',
      'C2',
      'C3',
      'C4',
      'C5',
      'C6',
      'bone_age',
      'bone_age_score',
    ],
    ['demo-001', 85, 'F', 'F', 'A', 'E', 'F', 'E', 'E', 'E', 'E', 'E', 'E', 'F', 'E', 'E', '', '', '', '', '', '', '', '', ''],
  ];

  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(templateRows);
  XLSX.utils.book_append_sheet(workbook, sheet, 'template');
  XLSX.writeFile(workbook, outputPath);
  await showTemplateSuccessMessage(outputPath);
  return {
    canceled: false,
    filePath: outputPath,
  };
}

async function exportImageAnnotationExcel(project) {
  if (!project?.imageDir || !project?.annotations) {
    throw new Error('Invalid image annotation project.');
  }

  const outputPath = await chooseAnnotationExportFile(project.imageDir);
  if (!outputPath) {
    return { canceled: true };
  }

  const rows = [
    [
      'id',
      'age_month',
      'gender',
      '0',
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
      '12',
      'C0',
      'C1',
      'C2',
      'C3',
      'C4',
      'C5',
      'C6',
      'bone_age',
      'bone_age_score',
    ],
  ];

  (project.images ?? []).forEach((image) => {
    const annotation = project.annotations[image.fileName] ?? { grades: {} };
    const sex = inferSex(annotation.gender);
    const computed = computeBoneAgeFromGrades(sex, annotation.grades, requireTables());
    rows.push([
      path.parse(image.fileName).name,
      annotation.ageMonth ?? '',
      annotation.gender ?? '',
      annotation.grades?.['0'] ?? '',
      annotation.grades?.['1'] ?? '',
      annotation.grades?.['2'] ?? '',
      annotation.grades?.['3'] ?? '',
      annotation.grades?.['4'] ?? '',
      annotation.grades?.['5'] ?? '',
      annotation.grades?.['6'] ?? '',
      annotation.grades?.['7'] ?? '',
      annotation.grades?.['8'] ?? '',
      annotation.grades?.['9'] ?? '',
      annotation.grades?.['10'] ?? '',
      annotation.grades?.['11'] ?? '',
      annotation.grades?.['12'] ?? '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      computed?.ageMonths ?? '',
      computed?.totalScore ?? '',
    ]);
  });

  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(workbook, sheet, 'annotations');
  XLSX.writeFile(workbook, outputPath);
  await showAnnotationExportSuccessMessage(outputPath);
  return {
    canceled: false,
    filePath: outputPath,
  };
}

function getDicomString(dataSet, tag) {
  try {
    return dataSet.string(tag) ?? '';
  } catch {
    return '';
  }
}

function getDicomNumber(dataSet, tag, fallback = 0) {
  const element = dataSet?.elements?.[tag];
  if (!element) {
    return fallback;
  }

  let value;
  switch (element.vr) {
    case 'US':
      value = dataSet.uint16(tag);
      break;
    case 'SS':
      value = dataSet.int16(tag);
      break;
    case 'UL':
      value = dataSet.uint32(tag);
      break;
    case 'SL':
      value = dataSet.int32(tag);
      break;
    case 'FL':
      value = dataSet.float(tag);
      break;
    case 'FD':
      value = dataSet.double(tag);
      break;
    case 'DS':
      value = dataSet.floatString(tag);
      break;
    case 'IS':
      value = dataSet.intString(tag);
      break;
    default:
      value = Number(getDicomString(dataSet, tag));
      break;
  }
  return Number.isFinite(value) ? value : fallback;
}

function getDicomDebugInfo(dataSet) {
  if (!dataSet) {
    return {
      transferSyntaxUID: '',
      photometricInterpretation: '',
      bitsAllocated: '',
      samplesPerPixel: '',
      pixelRepresentation: '',
      rows: '',
      columns: '',
    };
  }

  return {
    transferSyntaxUID: getDicomString(dataSet, 'x00020010'),
    photometricInterpretation: getDicomString(dataSet, 'x00280004'),
    bitsAllocated: getDicomNumber(dataSet, 'x00280100', ''),
    samplesPerPixel: getDicomNumber(dataSet, 'x00280002', ''),
    pixelRepresentation: getDicomNumber(dataSet, 'x00280103', ''),
    rows: getDicomNumber(dataSet, 'x00280010', ''),
    columns: getDicomNumber(dataSet, 'x00280011', ''),
  };
}

function tryReadDicomDebugInfo(inputPath) {
  try {
    const buffer = fs.readFileSync(inputPath);
    const byteArray = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    const dataSet = dicomParser.parseDicom(byteArray);
    return getDicomDebugInfo(dataSet);
  } catch {
    return getDicomDebugInfo(null);
  }
}

function collectDicomFilesRecursive(rootDir) {
  const results = [];

  function walk(currentDir) {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    entries.forEach((entry) => {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
        return;
      }
      if (entry.isFile() && /\.(dcm|dicom)$/i.test(entry.name)) {
        results.push(fullPath);
      }
    });
  }

  walk(rootDir);
  return results.sort(naturalSort);
}

function isSupportedTransferSyntax(transferSyntax) {
  return [
    '1.2.840.10008.1.2',
    '1.2.840.10008.1.2.1',
    '1.2.840.10008.1.2.2',
  ].includes(transferSyntax);
}

function getTransferSyntaxInfo(transferSyntax) {
  if (!transferSyntax || transferSyntax === '1.2.840.10008.1.2') {
    return {
      transferSyntax: '1.2.840.10008.1.2',
      littleEndian: true,
    };
  }
  if (transferSyntax === '1.2.840.10008.1.2.1') {
    return {
      transferSyntax,
      littleEndian: true,
    };
  }
  if (transferSyntax === '1.2.840.10008.1.2.2') {
    return {
      transferSyntax,
      littleEndian: false,
    };
  }
  return null;
}

async function ensureDicomCodecsInitialized() {
  if (NativeCodecs.isInitialized()) {
    return;
  }
  if (!codecsInitPromise) {
    const wasmPath = path.join(
      path.dirname(require.resolve('dcmjs-codecs/package.json')),
      'build',
      'dcmjs-native-codecs.wasm',
    );
    codecsInitPromise = NativeCodecs.initializeAsync({
      webAssemblyModulePathOrUrl: wasmPath,
      logCodecsInfo: false,
      logCodecsTrace: false,
    }).catch((error) => {
      codecsInitPromise = null;
      throw error;
    });
  }
  await codecsInitPromise;
}

function bufferToArrayBuffer(buffer) {
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

function waitForUiBreath() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function getNormalizedDicomDataSet(buffer) {
  const byteArray = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  let dataSet = dicomParser.parseDicom(byteArray);
  const transferSyntax = getDicomString(dataSet, 'x00020010');

  if (!isSupportedTransferSyntax(transferSyntax)) {
    await ensureDicomCodecsInitialized();
    const transcoder = new Transcoder(bufferToArrayBuffer(buffer));
    transcoder.transcode(TransferSyntax.ExplicitVRLittleEndian);
    const transcodedBuffer = Buffer.from(transcoder.getDicomPart10());
    const transcodedByteArray = new Uint8Array(
      transcodedBuffer.buffer,
      transcodedBuffer.byteOffset,
      transcodedBuffer.byteLength,
    );
    dataSet = dicomParser.parseDicom(transcodedByteArray);
  }

  return dataSet;
}

function readDicomPixels(dataSet, rows, columns, bitsAllocated, pixelRepresentation, samplesPerPixel, littleEndian) {
  const pixelElement = dataSet.elements.x7fe00010;
  if (!pixelElement) {
    throw new Error('Missing Pixel Data.');
  }
  if (pixelElement.encapsulatedPixelData) {
    throw new Error('Compressed DICOM is not supported yet.');
  }
  if (samplesPerPixel !== 1) {
    throw new Error('Only single-channel grayscale DICOM is supported.');
  }

  const byteArray = dataSet.byteArray;
  const byteOffset = byteArray.byteOffset + pixelElement.dataOffset;
  const frameLength = rows * columns;

  if (bitsAllocated === 8) {
    const values = new Array(frameLength);
    for (let i = 0; i < frameLength; i += 1) {
      let value = byteArray[pixelElement.dataOffset + i];
      if (pixelRepresentation === 1 && value > 127) {
        value -= 256;
      }
      values[i] = value;
    }
    return values;
  }

  if (bitsAllocated === 16) {
    const view = new DataView(byteArray.buffer, byteOffset, frameLength * 2);
    const values = new Array(frameLength);
    for (let i = 0; i < frameLength; i += 1) {
      values[i] = pixelRepresentation === 1 ? view.getInt16(i * 2, littleEndian) : view.getUint16(i * 2, littleEndian);
    }
    return values;
  }

  throw new Error(`Unsupported Bits Allocated: ${bitsAllocated}`);
}

function normalizeDicomToPngBuffer(dataSet) {
  const transferSyntax = getDicomString(dataSet, 'x00020010');
  const syntaxInfo = getTransferSyntaxInfo(transferSyntax);
  if (!syntaxInfo || !isSupportedTransferSyntax(syntaxInfo.transferSyntax)) {
    throw new Error(`Unsupported Transfer Syntax: ${transferSyntax || 'unknown'}`);
  }

  const rows = getDicomNumber(dataSet, 'x00280010');
  const columns = getDicomNumber(dataSet, 'x00280011');
  const bitsAllocated = getDicomNumber(dataSet, 'x00280100');
  const samplesPerPixel = getDicomNumber(dataSet, 'x00280002', 1);
  const pixelRepresentation = getDicomNumber(dataSet, 'x00280103', 0);
  const intercept = getDicomNumber(dataSet, 'x00281052', 0);
  const slope = getDicomNumber(dataSet, 'x00281053', 1);
  const windowCenter = getDicomNumber(dataSet, 'x00281050', NaN);
  const windowWidth = getDicomNumber(dataSet, 'x00281051', NaN);
  const photometric = getDicomString(dataSet, 'x00280004').toUpperCase();

  if (!rows || !columns) {
    throw new Error('Invalid image size.');
  }

  const rawPixels = readDicomPixels(
    dataSet,
    rows,
    columns,
    bitsAllocated,
    pixelRepresentation,
    samplesPerPixel,
    syntaxInfo.littleEndian,
  );

  let minValue = Number.POSITIVE_INFINITY;
  let maxValue = Number.NEGATIVE_INFINITY;
  const pixels = new Array(rawPixels.length);
  for (let i = 0; i < rawPixels.length; i += 1) {
    const scaledValue = rawPixels[i] * slope + intercept;
    pixels[i] = scaledValue;
    if (scaledValue < minValue) {
      minValue = scaledValue;
    }
    if (scaledValue > maxValue) {
      maxValue = scaledValue;
    }
  }

  if (Number.isFinite(windowCenter) && Number.isFinite(windowWidth) && windowWidth > 0) {
    minValue = windowCenter - windowWidth / 2;
    maxValue = windowCenter + windowWidth / 2;
  }
  const range = maxValue - minValue || 1;

  const normalized = Buffer.alloc(rows * columns);
  for (let i = 0; i < pixels.length; i += 1) {
    let value = Math.round(((pixels[i] - minValue) / range) * 255);
    value = Math.max(0, Math.min(255, value));
    if (photometric === 'MONOCHROME1') {
      value = 255 - value;
    }
    normalized[i] = value;
  }

  return {
    rows,
    columns,
    pixels: normalized,
  };
}

async function convertSingleDicomToPng(inputPath, outputDir) {
  const buffer = fs.readFileSync(inputPath);
  const dataSet = await getNormalizedDicomDataSet(buffer);
  const normalized = normalizeDicomToPngBuffer(dataSet);
  const outputPath = path.join(outputDir, `${path.parse(inputPath).name}${DICOM_OUTPUT_SUFFIX}`);
  await sharp(normalized.pixels, {
    raw: {
      width: normalized.columns,
      height: normalized.rows,
      channels: 1,
    },
  })
    .png()
    .toFile(outputPath);
  return outputPath;
}

async function convertSingleDicomToPngWithRoot(inputPath, inputRootDir, outputDir) {
  const relativeDir = path.dirname(path.relative(inputRootDir, inputPath));
  const targetDir = relativeDir === '.' ? outputDir : path.join(outputDir, relativeDir);
  fs.mkdirSync(targetDir, { recursive: true });
  return convertSingleDicomToPng(inputPath, targetDir);
}

async function convertDicomFromDialog() {
  const sourceMode = await dialog.showMessageBox(mainWindow, {
    type: 'question',
    title: '选择 DICOM 来源',
    message: '请选择转换来源',
    detail: '可以选择单个/多个文件，或选择一个根目录并递归扫描其子目录中的所有 DICOM 文件。',
    buttons: ['选择目录', '选择文件', '取消'],
    cancelId: 2,
    defaultId: 0,
  });

  if (sourceMode.response === 2) {
    return { canceled: true };
  }

  const inputRootDir = sourceMode.response === 0 ? await chooseDicomDirectory() : null;
  const inputPaths = inputRootDir ? collectDicomFilesRecursive(inputRootDir) : await chooseDicomFiles();
  if (!inputPaths) {
    return { canceled: true };
  }
  if (inputPaths.length === 0) {
    throw new Error('所选目录中没有找到 DICOM 文件。');
  }
  const outputDir = await chooseOutputDirectory('选择 PNG 输出目录');
  if (!outputDir) {
    return { canceled: true };
  }

  let convertedFiles = 0;
  let failedFiles = 0;
  const outputs = [];
  const failures = [];
  const totalFiles = inputPaths.length;

  notifyDicomProgress({
    phase: 'running',
    totalFiles,
    processedFiles: 0,
    convertedFiles,
    failedFiles,
    currentFile: '',
    outputDir,
    percent: 0,
  });

  for (let index = 0; index < inputPaths.length; index += 1) {
    const inputPath = inputPaths[index];
    try {
      const outputPath = inputRootDir
        ? await convertSingleDicomToPngWithRoot(inputPath, inputRootDir, outputDir)
        : await convertSingleDicomToPng(inputPath, outputDir);
      outputs.push(outputPath);
      convertedFiles += 1;
    } catch (error) {
      const debugInfo = tryReadDicomDebugInfo(inputPath);
      failedFiles += 1;
      failures.push({
        file: inputPath,
        error: error.message,
        ...debugInfo,
      });
    }

    const processedFiles = index + 1;
    notifyDicomProgress({
      phase: 'running',
      totalFiles,
      processedFiles,
      convertedFiles,
      failedFiles,
      currentFile: inputPath,
      outputDir,
      percent: Math.round((processedFiles / totalFiles) * 100),
    });

    if (processedFiles < totalFiles) {
      await waitForUiBreath();
    }
  }

  const errorLogPath = writeDicomErrorLog(outputDir, failures);

  const summary = {
    inputRootDir,
    inputPaths,
    outputDir,
    convertedFiles,
    failedFiles,
    outputs,
    failures,
    errorLogPath,
  };
  notifyDicomProgress({
    phase: 'completed',
    totalFiles,
    processedFiles: totalFiles,
    convertedFiles,
    failedFiles,
    currentFile: '',
    outputDir,
    errorLogPath,
    percent: 100,
  });
  await showDicomConvertSuccessMessage(summary);
  return {
    canceled: false,
    summary,
  };
}

async function openImageAnnotationProjectFromDialog() {
  const imageDir = await chooseImageDirectory();
  if (!imageDir) {
    return { canceled: true };
  }
  saveRecentImageDir(imageDir);
  const project = await loadImageAnnotationProject(imageDir);
  if (project.images.length === 0) {
    throw new Error('所选目录中没有可用图片。');
  }
  return {
    canceled: false,
    project,
  };
}

async function openRecentImageAnnotationProject() {
  const imageDir = loadRecentImageDir();
  if (!imageDir) {
    throw new Error('没有可用的上次目录记录。');
  }
  const project = await loadImageAnnotationProject(imageDir);
  if (project.images.length === 0) {
    throw new Error('上次目录中没有可用图片。');
  }
  return {
    canceled: false,
    project,
  };
}

function convertDatasetRows(rows, state) {
  if (!rows || rows.length === 0) {
    throw new Error('Excel 文件为空。');
  }
  const headers = rows[0].map((cell, index) => {
    const normalized = normalizeCell(cell);
    return normalized || `column_${index + 1}`;
  });
  const genderIndex = findHeaderIndex(headers, ['gender', 'sex']);
  if (genderIndex < 0) {
    throw new Error('未找到 gender/sex 列。');
  }

  const outputHeaders = [...headers];
  let boneAgeIndex = findHeaderIndex(outputHeaders, ['boneage', 'bone_age']);
  if (boneAgeIndex < 0) {
    outputHeaders.push('bone_age');
    boneAgeIndex = outputHeaders.length - 1;
  }
  let scoreIndex = findHeaderIndex(outputHeaders, ['boneagescore', 'bone_age_score']);
  if (scoreIndex < 0) {
    outputHeaders.push('bone_age_score');
    scoreIndex = outputHeaders.length - 1;
  }

  const femaleBoneColumns = hasUsableTablesForSex(state, 'female')
    ? resolveBoneColumnIndices(headers, state.rus.female)
    : [];
  const maleBoneColumns = hasUsableTablesForSex(state, 'male')
    ? resolveBoneColumnIndices(headers, state.rus.male)
    : [];

  const outputRows = [outputHeaders];
  let convertedRows = 0;
  let skippedRows = 0;

  for (let rowIndex = 1; rowIndex < rows.length; rowIndex += 1) {
    const row = [...rows[rowIndex]];
    while (row.length < outputHeaders.length) {
      row.push('');
    }

    const sex = inferSex(row[genderIndex]);
    if (!sex || !hasUsableTablesForSex(state, sex)) {
      skippedRows += 1;
      outputRows.push(row);
      continue;
    }

    const rusTable = state.rus[sex];
    const boneColumns = sex === 'female' ? femaleBoneColumns : maleBoneColumns;
    const gradeMap = {};
    boneColumns.forEach(({ bone, index }) => {
      if (index < 0) {
        return;
      }
      const level = normalizeCell(row[index]).toUpperCase();
      if (!level) {
        return;
      }
      const boneIndex = rusTable.bones.indexOf(bone);
      if (boneIndex >= 0) {
        gradeMap[String(boneIndex)] = level;
      }
    });

    const computed = computeBoneAgeFromGrades(sex, gradeMap, state);
    if (!computed) {
      skippedRows += 1;
      outputRows.push(row);
      continue;
    }

    row[boneAgeIndex] = computed.ageMonths;
    row[scoreIndex] = computed.totalScore;
    convertedRows += 1;
    outputRows.push(row);
  }

  return {
    outputRows,
    convertedRows,
    skippedRows,
    totalRows: Math.max(0, rows.length - 1),
  };
}

async function convertDatasetFromDialog() {
  const inputPath = await chooseExcelFile();
  if (!inputPath) {
    return { canceled: true };
  }
  const outputPath = await chooseOutputFile(inputPath);
  if (!outputPath) {
    return { canceled: true };
  }

  const workbook = XLSX.readFile(inputPath, { cellText: false, cellDates: false });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('Excel file has no sheets.');
  }
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false, defval: '' });
  const converted = convertDatasetRows(rows, requireTables());
  const nextWorkbook = XLSX.utils.book_new();
  const nextSheet = XLSX.utils.aoa_to_sheet(converted.outputRows);
  XLSX.utils.book_append_sheet(nextWorkbook, nextSheet, sheetName);
  XLSX.writeFile(nextWorkbook, outputPath);

  const summary = {
    ...converted,
    inputPath,
    outputPath,
    convertedAt: new Date().toISOString(),
  };
  notifyConversionCompleted(summary);
  await showConvertSuccessMessage(summary);
  return {
    canceled: false,
    summary,
  };
}

ipcMain.handle('rus:get-state', async () => requireTables());

ipcMain.handle('rus:load-defaults', async () => {
  tablesState = loadDefaultTables();
  tablesState = persistTables(tablesState);
  return tablesState;
});

ipcMain.handle('rus:import-excel', async (_event, payload) => {
  const kind = payload?.kind;
  const sex = payload?.sex;
  if (!['rus', 'scoreAge'].includes(kind)) {
    throw new Error('Invalid import kind.');
  }
  if (!['female', 'male'].includes(sex)) {
    throw new Error('Invalid sex.');
  }
  return importTableFromDialog(kind, sex);
});

ipcMain.handle('rus:convert-excel', async () => convertDatasetFromDialog());
ipcMain.handle('rus:convert-dicom', async () => convertDicomFromDialog());
ipcMain.handle('rus:download-template', async () => exportTemplateFromDialog());
ipcMain.handle('rus:open-annotator-window', async () => {
  createAnnotatorWindow();
  return { ok: true };
});
ipcMain.handle('rus:choose-image-project', async () => openImageAnnotationProjectFromDialog());
ipcMain.handle('rus:open-recent-image-project', async () => openRecentImageAnnotationProject());
ipcMain.handle('rus:save-image-project', async (_event, project) => {
  if (!project?.imageDir || !project?.projectPath || !project?.annotations) {
    throw new Error('Invalid image annotation project.');
  }
  persistImageAnnotationProject(project);
  return { ok: true, savedAt: new Date().toISOString() };
});
ipcMain.handle('rus:export-image-project-excel', async (_event, project) => exportImageAnnotationExcel(project));
ipcMain.handle('rus:get-grade-options', async () => getGradeOptions());

ipcMain.handle('rus:save-state', async (_event, payload) => {
  if (!payload?.rus || !payload?.scoreAge) {
    throw new Error('Invalid table payload.');
  }
  tablesState = persistTables(payload);
  return tablesState;
});

ipcMain.handle('rus:open-data-dir', async () => {
  const state = requireTables();
  const target = state?.meta?.source ?? DEFAULT_RUS_DIR;
  await shell.openPath(target);
  return { ok: true };
});
