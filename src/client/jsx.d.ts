import type * as React from 'react'

// The client bundle uses the classic JSX runtime (`h` / `Fragment`), matching
// esbuild's `jsxFactory` in scripts/build.mjs. React 19 types only expose the
// JSX namespace on `React.JSX`, so re-publish it globally for `jsx: react`.
declare global {
  namespace JSX {
    type Element = React.JSX.Element
    type ElementType = React.JSX.ElementType
    interface ElementClass extends React.JSX.ElementClass {}
    interface ElementAttributesProperty extends React.JSX.ElementAttributesProperty {}
    interface ElementChildrenAttribute extends React.JSX.ElementChildrenAttribute {}
    interface IntrinsicAttributes extends React.JSX.IntrinsicAttributes {}
    interface IntrinsicClassAttributes<T> extends React.JSX.IntrinsicClassAttributes<T> {}
    interface IntrinsicElements extends React.JSX.IntrinsicElements {}
  }
}
