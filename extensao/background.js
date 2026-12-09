let studioWindowId = null;

function configureSidePanelBehavior() {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: false })
      .catch((err) => {
        console.error('Erro ao configurar sidePanel behavior:', err);
      });
  }
}

async function getPrimaryWorkArea() {
  const fallback = { left: 0, top: 0, width: 1920, height: 1040 };
  if (!chrome.system || !chrome.system.display || !chrome.system.display.getInfo) {
    return fallback;
  }

  try {
    const displays = await chrome.system.display.getInfo();
    if (!Array.isArray(displays) || displays.length === 0) {
      return fallback;
    }
    const primary = displays.find((d) => d.isPrimary) || displays[0];
    const work = primary.workArea || primary.bounds;
    if (!work || !work.width || !work.height) {
      return fallback;
    }
    return {
      left: Math.round(work.left || 0),
      top: Math.round(work.top || 0),
      width: Math.round(work.width),
      height: Math.round(work.height),
    };
  } catch (err) {
    console.warn('Falha ao consultar system.display, usando fallback:', err);
    return fallback;
  }
}

async function openOrFocusStudioWindow() {
  const studioUrl = chrome.runtime.getURL('sidepanel.html');

  try {
    const existingWindows = await chrome.windows.getAll({ populate: true });
    for (const win of existingWindows) {
      const hasStudioTab = Array.isArray(win.tabs) &&
        win.tabs.some((tab) => tab.url && tab.url.startsWith(studioUrl));
      if (win.id === studioWindowId || hasStudioTab) {
        studioWindowId = win.id;
        await chrome.windows.update(win.id, { focused: true, state: 'maximized' });
        return;
      }
    }
  } catch (err) {
    console.warn('Erro ao buscar janela existente:', err);
  }

  const work = await getPrimaryWorkArea();
  const created = await chrome.windows.create({
    url: studioUrl,
    type: 'popup',
    width: Math.max(800, work.width),
    height: Math.max(600, work.height),
    left: work.left,
    top: work.top,
    focused: true,
  });
  studioWindowId = created && created.id ? created.id : null;
  if (studioWindowId !== null) {
    chrome.windows.update(studioWindowId, { state: 'maximized' }).catch(() => {});
  }
}

configureSidePanelBehavior();

chrome.runtime.onInstalled.addListener(() => {
  configureSidePanelBehavior();
});

chrome.windows.onRemoved.addListener((windowId) => {
  if (windowId === studioWindowId) {
    studioWindowId = null;
  }
});

chrome.action.onClicked.addListener(() => {
  openOrFocusStudioWindow().catch((err) => {
    console.error('Erro ao abrir janela do Quarteto Sync:', err);
  });
});
