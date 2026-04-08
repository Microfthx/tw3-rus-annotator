'use strict';

const CATEGORY_ID = 1;
const CATEGORY_NAME = 'hand';
const KEYPOINT_NAMES = Array.from({ length: 17 }, (_, index) => String(index));
const DEFAULT_ROI_SIZE = 192;

module.exports = {
  CATEGORY_ID,
  CATEGORY_NAME,
  KEYPOINT_NAMES,
  DEFAULT_ROI_SIZE,
};
