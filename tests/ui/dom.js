// A page for the controls to run in: jsdom, with the few browser parts it lacks stubbed.
const { JSDOM } = require("jsdom");

function page() {
  const dom = new JSDOM("<!DOCTYPE html><html><body><div id='app'></div></body></html>", { pretendToBeVisual: true });
  const { window } = dom;
  const calls = { fillRect: 0, fillText: [] };
  const context = new Proxy({}, {
    get(target, name) {
      if (name === "fillRect") return () => calls.fillRect++;
      if (name === "fillText") return (text, x) => { calls.fillText.push(text); (calls.at = calls.at || []).push([text, x]); };
      if (name === "measureText") return (text) => ({ width: String(text).length * 6 });
      if (name in target) return target[name];
      return () => {};
    },
    set(target, name, value) {
      target[name] = value;
      return true;
    },
  });
  window.HTMLCanvasElement.prototype.getContext = () => context;
  window.HTMLCanvasElement.prototype.setPointerCapture = () => {};
  window.HTMLCanvasElement.prototype.hasPointerCapture = () => false;
  window.HTMLCanvasElement.prototype.releasePointerCapture = () => {};
  window.ResizeObserver = class { observe() {} disconnect() {} };
  window.matchMedia = () => ({ addEventListener() {}, removeEventListener() {} });
  for (const name of ["window", "document", "HTMLElement", "Node", "MutationObserver", "ResizeObserver", "matchMedia", "getComputedStyle", "Option"]) {
    Object.defineProperty(globalThis, name, { value: window[name] ?? window.document[name], configurable: true, writable: true });
  }
  return { window, document: window.document, calls, app: window.document.getElementById("app") };
}

module.exports = page;
