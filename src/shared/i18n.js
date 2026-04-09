'use strict';

const translations = {
  zh: {
    // 页面标题和描述
    kickerLabel: 'TW3-RUS 骨龄工具',
    pageTitle: 'Excel、DICOM 和表格编辑器',
    pageSubtitle: '批量转换 Excel 文件，将 DICOM 转为 PNG，以及编辑 TW3-RUS 表格。',
    
    // 按钮
    openAnnotatorBtn: '图片标注',
    convertDicomBtn: 'DICOM 转 PNG',
    downloadTemplateBtn: '下载模板',
    openDataDirBtn: '打开数据目录',
    saveTablesBtn: '保存表格',
    
    // 英雄区域
    heroTitle: '导入 Excel 并一键转换',
    heroDescription: '支持 csv、xlsx 和 xls 格式。应用会自动检测性别和分数列，然后填充 bone_age 和 bone_age_score。',
    heroTip: '仍可通过顶部菜单导入表格。此页面专注于转换和编辑功能。',
    
    // 状态信息
    loadingConfig: '正在加载配置',
    configLoaded: '配置已加载',
    noTablesDetected: '未检测到可用表格，请先从菜单导入',
    tableModified: '表格已修改',
    tableSaved: '表格已保存',
    converting: '正在转换 Excel',
    conversionCanceled: '已取消',
    conversionComplete: '转换完成',
    conversionFailed: '转换失败',
    exportingTemplate: '正在导出模板',
    templateExported: '模板已导出',
    templateExportFailed: '模板导出失败',
    convertingDicom: '正在转换 DICOM',
    dicomConversionComplete: 'DICOM 转换完成：{0} 个成功',
    dicomConversionFailed: 'DICOM 转换失败',
    
    // 表格状态
    ready: '已就绪',
    notImported: '未导入',
    
    // 面板标题
    summaryTitle: '当前表格',
    lastExcelTitle: '上次 Excel 转换',
    dicomProgressTitle: 'DICOM 进度',
    tableEditorTitle: '表格编辑器',
    rusTableTitle: 'RUS 表格',
    scoreAgeTableTitle: '分数-骨龄表格',
    
    // 表格标签
    femaleRusLabel: '女性 RUS',
    maleRusLabel: '男性 RUS',
    femaleScoreAgeLabel: '女性分数-骨龄',
    maleScoreAgeLabel: '男性分数-骨龄',
    
    // 转换结果
    convertedLabel: '已转换',
    skippedLabel: '已跳过',
    totalLabel: '总计',
    
    // 元数据标签
    dataDirLabel: '数据目录',
    lastImportText: '上次导入',
    inputLabel: '输入',
    outputLabel: '输出',
    
    // DICOM 进度
    processedLabel: '已处理',
    succeededLabel: '成功',
    failedLabel: '失败',
    waitingToStart: '等待开始',
    processingFiles: '正在处理 {0}/{1}',
    conversionCompleted: '转换完成，成功 {0} 个',
    currentFileLabel: '当前文件',
    outputDirLabel: '输出目录',
    
    // 表格编辑
    female: '女性',
    male: '男性',
    level: '等级',
    score: '分数',
    boneAge: '骨龄',
    rusTableNotImported: '该性别的 RUS 表尚未导入，请通过顶部菜单"表格配置"导入。',
    scoreAgeTableNotImported: '该性别的分数骨龄表尚未导入，请通过顶部菜单"表格配置"导入。'
  },
  
  en: {
    // Page title and description
    kickerLabel: 'TW3-RUS BONE AGE TOOL',
    pageTitle: 'Excel, DICOM, and Table Editor',
    pageSubtitle: 'Batch convert Excel files, convert DICOM to PNG, and edit TW3-RUS tables.',
    
    // Buttons
    openAnnotatorBtn: 'Image Annotator',
    convertDicomBtn: 'DICOM to PNG',
    downloadTemplateBtn: 'Download Template',
    openDataDirBtn: 'Open Data Dir',
    saveTablesBtn: 'Save Tables',
    
    // Hero section
    heroTitle: 'Import Excel and convert in one step',
    heroDescription: 'Supports csv, xlsx, and xls. The app detects gender and score columns, then fills bone_age and bone_age_score.',
    heroTip: 'Table import still works from the top menu. This page focuses on conversion and editing.',
    
    // Status messages
    loadingConfig: 'Loading configuration',
    configLoaded: 'Configuration loaded',
    noTablesDetected: 'No usable tables detected, please import from the menu first',
    tableModified: 'Table modified',
    tableSaved: 'Tables saved',
    converting: 'Converting Excel',
    conversionCanceled: 'Conversion canceled',
    conversionComplete: 'Conversion complete',
    conversionFailed: 'Conversion failed',
    exportingTemplate: 'Exporting template',
    templateExported: 'Template exported',
    templateExportFailed: 'Template export failed',
    convertingDicom: 'Converting DICOM',
    dicomConversionComplete: 'DICOM conversion complete: {0} succeeded',
    dicomConversionFailed: 'DICOM conversion failed',
    
    // Table status
    ready: 'Ready',
    notImported: 'Not imported',
    
    // Panel titles
    summaryTitle: 'Current Tables',
    lastExcelTitle: 'Last Excel Conversion',
    dicomProgressTitle: 'DICOM Progress',
    tableEditorTitle: 'Table Editor',
    rusTableTitle: 'RUS Table',
    scoreAgeTableTitle: 'Score-Age Table',
    
    // Table labels
    femaleRusLabel: 'Female RUS',
    maleRusLabel: 'Male RUS',
    femaleScoreAgeLabel: 'Female Score-Age',
    maleScoreAgeLabel: 'Male Score-Age',
    
    // Conversion results
    convertedLabel: 'Converted',
    skippedLabel: 'Skipped',
    totalLabel: 'Total',
    
    // Metadata labels
    dataDirLabel: 'Data dir',
    lastImportText: 'Last import',
    inputLabel: 'Input',
    outputLabel: 'Output',
    
    // DICOM progress
    processedLabel: 'Processed',
    succeededLabel: 'Succeeded',
    failedLabel: 'Failed',
    waitingToStart: 'Waiting to start',
    processingFiles: 'Processing {0}/{1}',
    conversionCompleted: 'Conversion complete, {0} succeeded',
    currentFileLabel: 'Current file',
    outputDirLabel: 'Output dir',
    
    // Table editor
    female: 'Female',
    male: 'Male',
    level: 'Level',
    score: 'Score',
    boneAge: 'Bone Age',
    rusTableNotImported: 'The RUS table for this gender has not been imported. Please import it from the "Table Configuration" menu.',
    scoreAgeTableNotImported: 'The Score-Age table for this gender has not been imported. Please import it from the "Table Configuration" menu.'
  }
};

// 格式化字符串，替换 {0}, {1} 等占位符
function formatString(str, ...args) {
  return str.replace(/{(\d+)}/g, (match, index) => {
    return typeof args[index] !== 'undefined' ? args[index] : match;
  });
}

// 导出模块
module.exports = {
  translations,
  formatString
};