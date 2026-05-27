const runtimeSource = `
const __walterRuntime = (() => {
  function normalizeChildren(children) {
    if (children == null) return [];
    if (Array.isArray(children)) return children.flatMap(normalizeChildren);
    return [children];
  }

  function toNode(value) {
    if (value instanceof Node) return value;
    if (value == null) return document.createTextNode('');
    return document.createTextNode(String(value));
  }

  function applyProps(element, props) {
    if (!props || typeof props !== 'object') return element;

    for (const [key, value] of Object.entries(props)) {
      if (key === 'style' && value && typeof value === 'object') {
        Object.assign(element.style, value);
        continue;
      }

      if (key.startsWith('on') && typeof value === 'function') {
        element.addEventListener(key.slice(2).toLowerCase(), value);
        continue;
      }

      if (value === false || value == null) continue;
      element.setAttribute(key, String(value));
    }

    return element;
  }

  const ui = {
    app(selector = '#app') {
      const root = document.querySelector(selector);
      if (!root) {
        throw new Error('No se encontro el contenedor de app: ' + selector);
      }
      return root;
    },

    el(tag, props = {}, children = []) {
      const element = document.createElement(tag);
      applyProps(element, props);
      for (const child of normalizeChildren(children)) {
        element.appendChild(toNode(child));
      }
      return element;
    },

    text(value) {
      return document.createTextNode(String(value));
    },

    mount(parent, child) {
      parent.appendChild(toNode(child));
      return parent;
    },

    query(selector) {
      const node = document.querySelector(selector);
      if (!node) {
        throw new Error('No se encontro selector: ' + selector);
      }
      return node;
    },

    on(node, event, handler) {
      node.addEventListener(event, handler);
    },

    style(node, styles) {
      Object.assign(node.style, styles || {});
      return node;
    },

    clear(node) {
      while (node.firstChild) node.removeChild(node.firstChild);
      return node;
    },
  };

  return { ui };
})();

const ui = __walterRuntime.ui;
`;

module.exports = {
  runtimeSource,
};
