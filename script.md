(() => {
  const isVisible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
  };

  const custom = [...document.querySelectorAll('[role="textbox"],[role="combobox"],[role="searchbox"],[contenteditable="true"]')]
    .filter(isVisible)
    .map(el => ({
      role: el.getAttribute("role"),
      id: el.id || null,
      aria: el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || null,
      text: (el.innerText || "").trim().slice(0, 60)
    }));

  console.table(custom);
  return custom;
})();




---



(() => {
  const isVisible = (el) => {
    const r = el.getBoundingClientRect();
    return (
      r.width > 0 &&
      r.height > 0 &&
      getComputedStyle(el).visibility !== "hidden" &&
      getComputedStyle(el).display !== "none"
    );
  };

  const custom = [...document.querySelectorAll(
    '[role="textbox"],[role="combobox"],[role="searchbox"],[contenteditable="true"]'
  )]
    .filter(isVisible)
    .map(el => ({
      role: el.getAttribute("role"),
      id: el.id || null,
      aria:
        el.getAttribute("aria-label") ||
        el.getAttribute("aria-labelledby") ||
        null,
      text: (el.innerText || "").trim().slice(0, 80),
      classes: el.className ? el.className.split(" ").slice(0, 3).join(" ") : null
    }));

  console.table(custom);
  return custom;
})();


