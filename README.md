# TW3-RUS Annotator

An offline Electron desktop app for TW3-RUS workflow management on Windows.

It combines two practical tools in one application:

- Excel batch conversion for TW3-RUS grading tables
- Image-based grading annotation for regions `0-12`

The app is designed for local use without any backend service.

## Features

- Import RUS tables and score-age tables for female and male cases
- Batch import `csv`, `xlsx`, or `xls` and auto-fill `bone_age` and `bone_age_score`
- Download a ready-to-use Excel template
- Batch import image folders for grading annotation
- Annotate image grades for regions `0-12`
- Real-time score and bone-age preview in the annotation panel
- Export image annotations to Excel in the same structure as the template
- Mouse-wheel zoom, drag-to-pan, and previous/next image navigation
- Windows `.exe` packaging support

## Main Screens

### Batch Converter

The main window provides:

- One-click Excel import and conversion
- Template download
- Table status overview
- Table editor for RUS and score-age configuration
- Entry point for image grading annotation

### Image Annotator

The image annotation window provides:

- Batch load an image directory
- Re-open the most recently used image directory
- Grade selection for regions `0-12`
- Per-image `gender` and `age_month`
- Real-time `score` and `bone_age` preview
- Export annotations as Excel

## Excel Format

The exported template and annotation export use this structure:

```text
id
age_month
gender
0
1
2
3
4
5
6
7
8
9
10
11
12
C0
C1
C2
C3
C4
C5
C6
bone_age
bone_age_score
```

Notes:

- `age_month` is kept, `age` is not used
- `bone_age` is currently written as bone age in months
- `bone_age_score` is the total TW3-RUS score
- Imported Excel files do not require a fixed column order as long as recognizable headers are present

## Development

### Requirements

- Windows
- Node.js 18+ recommended

### Run in development mode

```bash
npm install
npm run dev
```

## Build Windows Release

This project is configured to produce a Windows installer:

```bash
npm install
npm run dist
```

Build output is generated under:

```text
release/
```

Typical outputs:

- `TW3-RUS Translation Setup <version>.exe`
- `win-unpacked/`

## Project Structure

```text
src/
  main/
    main.js
    preload.js
    utils.js
  renderer/
    annotator.html
    annotator.js
    annotator.css
    converter.html
    converter.js
    converter.css
  shared/
    constants.js
```

## Data Storage

The app stores local data such as:

- imported TW3-RUS table state
- recent image annotation directory
- per-folder image annotation JSON

No remote service is required.

## Packaging Notes

- The current build uses the default Electron icon if no custom icon is provided
- The app is intended for internal or research workflow use

## License

MIT
