/* Delivery guide tabs for the proposal methodology overview. */
(function () {
  const tabs = [...document.querySelectorAll('[data-delivery-stage-tab]')];
  const panels = [...document.querySelectorAll('[data-delivery-stage-panel]')];
  if (!tabs.length || !panels.length) return;

  function activate(stage) {
    tabs.forEach((tab) => {
      const selected = tab.dataset.deliveryStageTab === stage;
      tab.classList.toggle('active', selected);
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.setAttribute('tabindex', selected ? '0' : '-1');
    });

    panels.forEach((panel) => {
      const selected = panel.dataset.deliveryStagePanel === stage;
      panel.classList.toggle('active', selected);
      panel.hidden = !selected;
    });
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => activate(tab.dataset.deliveryStageTab));
    tab.addEventListener('keydown', (event) => {
      const keyToIndex = {
        ArrowLeft: index - 1,
        ArrowUp: index - 1,
        ArrowRight: index + 1,
        ArrowDown: index + 1,
        Home: 0,
        End: tabs.length - 1,
      };
      if (!(event.key in keyToIndex)) return;

      event.preventDefault();
      const nextIndex = (keyToIndex[event.key] + tabs.length) % tabs.length;
      const nextTab = tabs[nextIndex];
      nextTab.focus();
      activate(nextTab.dataset.deliveryStageTab);
    });
  });
})();
