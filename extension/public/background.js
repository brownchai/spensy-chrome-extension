// Clicking the icon opens the panel beside the page. The first time, Spensy opens in a tab to say hello.
chrome.runtime.onInstalled.addListener(({ reason }) => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
  if (reason === 'install') chrome.tabs.create({ url: 'index.html' })
})
