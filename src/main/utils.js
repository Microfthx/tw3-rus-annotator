'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DEFAULT_ROI_SIZE } = require('../shared/constants');

function ensureDirSync(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function isImageFile(fileName) {
  return /\.(png|jpg|jpeg|bmp|webp)$/i.test(fileName);
}

function naturalSort(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function createEmptyKeypoints(numPoints) {
  return Array.from({ length: numPoints * 3 }, (_, index) => (index % 3 === 2 ? 0 : 0));
}

function computeBBoxFromKeypoints(keypoints, imageWidth, imageHeight, padding = 24) {
  const points = [];
  for (let index = 0; index < keypoints.length; index += 3) {
    const x = keypoints[index];
    const y = keypoints[index + 1];
    const v = keypoints[index + 2];
    if (v > 0) {
      points.push([x, y]);
    }
  }

  if (points.length === 0) {
    return [0, 0, imageWidth, imageHeight];
  }

  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const xMin = clamp(Math.floor(Math.min(...xs) - padding), 0, imageWidth);
  const yMin = clamp(Math.floor(Math.min(...ys) - padding), 0, imageHeight);
  const xMax = clamp(Math.ceil(Math.max(...xs) + padding), 0, imageWidth);
  const yMax = clamp(Math.ceil(Math.max(...ys) + padding), 0, imageHeight);

  return [xMin, yMin, Math.max(1, xMax - xMin), Math.max(1, yMax - yMin)];
}

function countVisibleKeypoints(keypoints) {
  let count = 0;
  for (let index = 2; index < keypoints.length; index += 3) {
    if (keypoints[index] > 0) {
      count += 1;
    }
  }
  return count;
}

function defaultProjectData({ imageEntries, existingImages = [], existingAnnotations = [] }) {
  const imageByFileName = new Map(existingImages.map((item) => [item.file_name, item]));
  const annotationByImageId = new Map(existingAnnotations.map((item) => [item.image_id, item]));

  const images = imageEntries.map((entry, index) => {
    const existing = imageByFileName.get(entry.file_name);
    return {
      id: existing?.id ?? index + 1,
      file_name: entry.file_name,
      width: entry.width,
      height: entry.height,
      path: entry.path,
    };
  });

  const annotations = images.map((image, index) => {
    const existing = annotationByImageId.get(image.id);
    return {
      id: existing?.id ?? index + 1,
      image_id: image.id,
      category_id: existing?.category_id ?? 1,
      bbox: existing?.bbox ?? [0, 0, image.width, image.height],
      area: existing?.area ?? image.width * image.height,
      iscrowd: 0,
      keypoints: existing?.keypoints ?? createEmptyKeypoints(17),
      num_keypoints: existing?.num_keypoints ?? 0,
      roi_size: existing?.roi_size ?? DEFAULT_ROI_SIZE,
      updated_at: existing?.updated_at ?? new Date().toISOString(),
    };
  });

  return { images, annotations };
}

function resolveProjectPaths(projectDir) {
  return {
    projectDir,
    stateDir: path.join(projectDir, '.annotator'),
    configPath: path.join(projectDir, '.annotator', 'project.json'),
    annotationsPath: path.join(projectDir, 'annotations.json'),
    roiDir: path.join(projectDir, 'roi_exports'),
  };
}

module.exports = {
  ensureDirSync,
  isImageFile,
  naturalSort,
  clamp,
  createEmptyKeypoints,
  computeBBoxFromKeypoints,
  countVisibleKeypoints,
  defaultProjectData,
  resolveProjectPaths,
};
