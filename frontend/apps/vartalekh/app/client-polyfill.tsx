"use client";

import React from 'react';
import ReactDOM from 'react-dom';

/**
 * React 19 Polyfill for Legacy Libraries (like react-quill)
 * react-quill version 2 relies on findDOMNode which was removed in React 19.
 */
if (typeof window !== 'undefined') {
  const rd = ReactDOM as any;
  if (!rd.findDOMNode) {
    rd.findDOMNode = (instance: any) => {
      if (!instance) return null;
      if (instance instanceof Element) return instance;
      // In many cases, the instance has a reference to the element or is the element itself.
      // react-quill specifically needs to resolve the editor's DOM node.
      return instance.container || (instance.getEditor ? instance.getEditor().container : null);
    };
  }
}

export default function ClientPolyfill() {
  return null;
}
