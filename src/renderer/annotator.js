(() => {
  const state = {
    project: null,
    tables: null,
    currentIndex: 0,
    dirty: false,
    zoom: 1,
    panX: 0,
    panY: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
  };

  const els = {
    openProjectBtn: document.getElementById('openProjectBtn'),
    openRecentProjectBtn: document.getElementById('openRecentProjectBtn'),
    exportExcelBtn: document.getElementById('exportExcelBtn'),
    saveProjectBtn: document.getElementById('saveProjectBtn'),
    prevImageBtn: document.getElementById('prevImageBtn'),
    nextImageBtn: document.getElementById('nextImageBtn'),
    zoomOutBtn: document.getElementById('zoomOutBtn'),
    zoomInBtn: document.getElementById('zoomInBtn'),
    resetViewBtn: document.getElementById('resetViewBtn'),
    projectStatus: document.getElementById('projectStatus'),
    projectDirLabel: document.getElementById('projectDirLabel'),
    imageCountLabel: document.getElementById('imageCountLabel'),
    currentImageLabel: document.getElementById('currentImageLabel'),
    imageList: document.getElementById('imageList'),
    imageStage: document.getElementById('imageStage'),
    gradingGrid: document.getElementById('gradingGrid'),
    saveStateLabel: document.getElementById('saveStateLabel'),
    liveScoreLabel: document.getElementById('liveScoreLabel'),
    liveBoneAgeLabel: document.getElementById('liveBoneAgeLabel'),
    genderInput: document.getElementById('genderInput'),
    ageMonthInput: document.getElementById('ageMonthInput'),
    noteInput: document.getElementById('noteInput'),
    imageItemTemplate: document.getElementById('imageItemTemplate'),
    gradeCardTemplate: document.getElementById('gradeCardTemplate'),
  };

  function setStatus(message) {
    els.projectStatus.textContent = message;
  }

  function setSaveState(message) {
    els.saveStateLabel.textContent = message;
  }

  function currentImage() {
    return state.project?.images?.[state.currentIndex] ?? null;
  }

  function currentAnnotation() {
    const image = currentImage();
    if (!image) {
      return null;
    }
    return state.project.annotations[image.fileName];
  }

  function gradedCount(annotation) {
    return Object.values(annotation?.grades ?? {}).filter((value) => String(value).trim().length > 0).length;
  }

  function toFileUrl(filePath) {
    return `file:///${filePath.replace(/\\/g, '/')}`;
  }

  function markDirty() {
    state.dirty = true;
    setSaveState('未保存');
  }

  function resetView() {
    state.zoom = 1;
    state.panX = 0;
    state.panY = 0;
  }

  async function persistProjectSilently() {
    if (!state.project) {
      return;
    }
    await window.tw3rusAPI.saveImageProject(state.project);
    state.dirty = false;
    setSaveState('已保存');
  }

  function renderImageList() {
    els.imageList.replaceChildren();
    if (!state.project) {
      return;
    }

    const fragment = document.createDocumentFragment();
    state.project.images.forEach((image, index) => {
      const node = els.imageItemTemplate.content.firstElementChild.cloneNode(true);
      node.querySelector('.image-item-name').textContent = image.fileName;
      node.querySelector('.image-item-count').textContent = `${gradedCount(state.project.annotations[image.fileName])}/13`;
      node.classList.toggle('active', index === state.currentIndex);
      node.addEventListener('click', () => {
        state.currentIndex = index;
        renderAll();
      });
      fragment.appendChild(node);
    });
    els.imageList.appendChild(fragment);
  }

  function renderViewer() {
    els.imageStage.replaceChildren();
    const image = currentImage();
    if (!image) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = '请选择图片目录开始标注。';
      els.imageStage.appendChild(empty);
      els.currentImageLabel.textContent = '当前图片';
      return;
    }

    els.currentImageLabel.textContent = image.fileName;
    const viewport = document.createElement('div');
    viewport.className = 'image-viewport';
    const img = document.createElement('img');
    img.className = 'stage-image';
    img.src = toFileUrl(image.filePath);
    img.alt = image.fileName;
    img.style.transform = `translate(${state.panX}px, ${state.panY}px) scale(${state.zoom})`;
    viewport.appendChild(img);
    els.imageStage.appendChild(viewport);
  }

  function renderGradingGrid() {
    els.gradingGrid.replaceChildren();
    const annotation = currentAnnotation();
    if (!annotation) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = '载入项目后即可开始设置 0-12 分级。';
      els.gradingGrid.appendChild(empty);
      els.genderInput.value = '';
      els.genderInput.disabled = true;
      els.ageMonthInput.value = '';
      els.ageMonthInput.disabled = true;
      els.noteInput.value = '';
      els.noteInput.disabled = true;
      return;
    }

    els.genderInput.disabled = false;
    els.ageMonthInput.disabled = false;
    els.noteInput.disabled = false;
    els.genderInput.value = annotation.gender ?? '';
    els.ageMonthInput.value = annotation.ageMonth ?? '';
    els.noteInput.value = annotation.note ?? '';

    const options = ['', ...(state.project.gradeOptions ?? [])];
    const fragment = document.createDocumentFragment();
    for (let index = 0; index <= 12; index += 1) {
      const node = els.gradeCardTemplate.content.firstElementChild.cloneNode(true);
      const key = String(index);
      const label = node.querySelector('.grade-label');
      const select = node.querySelector('.grade-select');
      label.textContent = key;
      select.replaceChildren(
        ...options.map((value) => {
          const option = document.createElement('option');
          option.value = value;
          option.textContent = value || '未分级';
          return option;
        }),
      );
      select.value = annotation.grades[key] ?? '';
      select.addEventListener('change', () => {
        annotation.grades[key] = select.value;
        annotation.updatedAt = new Date().toISOString();
        markDirty();
        renderImageList();
        renderLiveResult();
        persistProjectSilently().catch((error) => {
          console.error(error);
          setSaveState('自动保存失败');
        });
      });
      fragment.appendChild(node);
    }
    els.gradingGrid.appendChild(fragment);
  }

  function renderMeta() {
    els.projectDirLabel.textContent = state.project?.imageDir ?? '-';
    els.imageCountLabel.textContent = state.project ? String(state.project.images.length) : '-';
  }

  function computeLiveResult() {
    const annotation = currentAnnotation();
    if (!annotation) {
      return null;
    }

    const sex = annotation.gender === 'F' ? 'female' : annotation.gender === 'M' ? 'male' : null;
    if (!sex) {
      return null;
    }

    const rus = state.tables?.rus?.[sex];
    const scoreAge = state.tables?.scoreAge?.[sex];
    if (!rus || !scoreAge || !Array.isArray(rus.bones) || !Array.isArray(scoreAge.scores) || !Array.isArray(scoreAge.ages)) {
      return null;
    }

    let totalScore = 0;
    let gradedCount = 0;
    rus.bones.forEach((bone, index) => {
      const level = String(annotation.grades?.[String(index)] ?? '').trim().toUpperCase();
      if (!level) {
        return;
      }
      totalScore += rus.scores[level]?.[bone] ?? 0;
      gradedCount += 1;
    });

    if (gradedCount === 0 || scoreAge.scores.length === 0 || scoreAge.ages.length === 0) {
      return null;
    }

    let ageYears = scoreAge.ages[scoreAge.ages.length - 1];
    if (totalScore <= scoreAge.scores[0]) {
      ageYears = scoreAge.ages[0];
    } else if (totalScore >= scoreAge.scores[scoreAge.scores.length - 1]) {
      ageYears = scoreAge.ages[scoreAge.ages.length - 1];
    } else {
      for (let i = 0; i < scoreAge.scores.length - 1; i += 1) {
        const left = scoreAge.scores[i];
        const right = scoreAge.scores[i + 1];
        if (totalScore >= left && totalScore <= right) {
          const ratio = right === left ? 0 : (totalScore - left) / (right - left);
          ageYears = scoreAge.ages[i] + ratio * (scoreAge.ages[i + 1] - scoreAge.ages[i]);
          break;
        }
      }
    }

    return {
      totalScore: Number.isInteger(totalScore) ? totalScore : Number(totalScore.toFixed(1)),
      boneAgeMonths: Math.round(ageYears * 12),
    };
  }

  function renderLiveResult() {
    const result = computeLiveResult();
    els.liveScoreLabel.textContent = result ? String(result.totalScore) : '-';
    els.liveBoneAgeLabel.textContent = result ? String(result.boneAgeMonths) : '-';
  }

  function renderAll() {
    renderMeta();
    renderImageList();
    renderViewer();
    renderGradingGrid();
    renderLiveResult();
    setStatus(state.project ? '已加载项目' : '未加载');
    setSaveState(state.dirty ? '未保存' : '已保存');
  }

  async function openProject() {
    try {
      setStatus('正在读取图片目录');
      const result = await window.tw3rusAPI.chooseImageProject();
      if (result?.canceled) {
        setStatus('已取消');
        return;
      }
      state.project = result.project;
      state.tables = await window.tw3rusAPI.getState();
      state.currentIndex = 0;
      state.dirty = false;
      resetView();
      renderAll();
    } catch (error) {
      console.error(error);
      alert(error.message);
      setStatus('读取失败');
    }
  }

  async function openRecentProject() {
    try {
      setStatus('正在读取上次目录');
      const result = await window.tw3rusAPI.openRecentImageProject();
      if (result?.canceled) {
        setStatus('已取消');
        return;
      }
      state.project = result.project;
      state.tables = await window.tw3rusAPI.getState();
      state.currentIndex = 0;
      state.dirty = false;
      resetView();
      renderAll();
    } catch (error) {
      console.error(error);
      alert(error.message);
      setStatus('读取失败');
    }
  }

  async function saveProject() {
    if (!state.project) {
      return;
    }
    try {
      const annotation = currentAnnotation();
      if (annotation) {
        annotation.note = els.noteInput.value;
        annotation.updatedAt = new Date().toISOString();
      }
      await window.tw3rusAPI.saveImageProject(state.project);
      state.dirty = false;
      renderAll();
    } catch (error) {
      console.error(error);
      alert(error.message);
      setSaveState('保存失败');
    }
  }

  async function exportExcel() {
    if (!state.project) {
      return;
    }
    try {
      const annotation = currentAnnotation();
      if (annotation) {
        annotation.note = els.noteInput.value;
      }
      await window.tw3rusAPI.exportImageProjectExcel(state.project);
      setSaveState(state.dirty ? '未保存' : '已保存');
    } catch (error) {
      console.error(error);
      alert(error.message);
    }
  }

  function move(offset) {
    if (!state.project) {
      return;
    }
    const nextIndex = state.currentIndex + offset;
    if (nextIndex < 0 || nextIndex >= state.project.images.length) {
      return;
    }
    const annotation = currentAnnotation();
    if (annotation) {
      annotation.note = els.noteInput.value;
    }
    state.currentIndex = nextIndex;
    resetView();
    renderAll();
  }

  function updatePan(event) {
    if (!state.isDragging) {
      return;
    }
    state.panX = event.clientX - state.dragStartX;
    state.panY = event.clientY - state.dragStartY;
    renderViewer();
  }

  function handleWheelZoom(event) {
    if (!currentImage()) {
      return;
    }
    event.preventDefault();
    const delta = event.deltaY < 0 ? 0.15 : -0.15;
    state.zoom = Math.min(5, Math.max(0.4, Number((state.zoom + delta).toFixed(2))));
    renderViewer();
  }

  function bindEvents() {
    els.openProjectBtn.addEventListener('click', openProject);
    els.openRecentProjectBtn.addEventListener('click', openRecentProject);
    els.exportExcelBtn.addEventListener('click', exportExcel);
    els.saveProjectBtn.addEventListener('click', saveProject);
    els.prevImageBtn.addEventListener('click', () => move(-1));
    els.nextImageBtn.addEventListener('click', () => move(1));
    els.zoomInBtn.addEventListener('click', () => {
      state.zoom = Math.min(5, Number((state.zoom + 0.2).toFixed(2)));
      renderViewer();
    });
    els.zoomOutBtn.addEventListener('click', () => {
      state.zoom = Math.max(0.4, Number((state.zoom - 0.2).toFixed(2)));
      renderViewer();
    });
    els.resetViewBtn.addEventListener('click', () => {
      resetView();
      renderViewer();
    });
    els.imageStage.addEventListener('mousedown', (event) => {
      if (!currentImage()) {
        return;
      }
      state.isDragging = true;
      state.dragStartX = event.clientX - state.panX;
      state.dragStartY = event.clientY - state.panY;
      els.imageStage.classList.add('dragging');
    });
    els.imageStage.addEventListener('wheel', handleWheelZoom, { passive: false });
    window.addEventListener('mousemove', updatePan);
    window.addEventListener('mouseup', () => {
      state.isDragging = false;
      els.imageStage.classList.remove('dragging');
    });
    els.noteInput.addEventListener('input', () => {
      const annotation = currentAnnotation();
      if (!annotation) {
        return;
      }
      annotation.note = els.noteInput.value;
      annotation.updatedAt = new Date().toISOString();
      markDirty();
    });
    els.noteInput.addEventListener('change', () => {
      persistProjectSilently().catch((error) => {
        console.error(error);
        setSaveState('自动保存失败');
      });
    });
    els.genderInput.addEventListener('change', () => {
      const annotation = currentAnnotation();
      if (!annotation) {
        return;
      }
      annotation.gender = els.genderInput.value;
      annotation.updatedAt = new Date().toISOString();
      markDirty();
      renderLiveResult();
      persistProjectSilently().catch((error) => {
        console.error(error);
        setSaveState('自动保存失败');
      });
    });
    els.ageMonthInput.addEventListener('change', () => {
      const annotation = currentAnnotation();
      if (!annotation) {
        return;
      }
      annotation.ageMonth = els.ageMonthInput.value;
      annotation.updatedAt = new Date().toISOString();
      markDirty();
      renderLiveResult();
      persistProjectSilently().catch((error) => {
        console.error(error);
        setSaveState('自动保存失败');
      });
    });
  }

  async function init() {
    bindEvents();
    const options = await window.tw3rusAPI.getGradeOptions();
    state.tables = await window.tw3rusAPI.getState();
    if (options?.length === 0) {
      setStatus('请先导入分级表');
    }
    renderAll();
  }

  init();
})();
