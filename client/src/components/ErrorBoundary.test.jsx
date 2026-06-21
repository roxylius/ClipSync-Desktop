import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import ErrorBoundary from './ErrorBoundary';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const BrokenChild = () => {
  throw new Error('render failed');
};

describe('ErrorBoundary', () => {
  let container;
  let root;
  let errorSpy;

  beforeEach(() => {
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    errorSpy.mockRestore();
  });

  it('renders a fallback instead of blanking the app when a child throws', () => {
    act(() => {
      root.render(
        <ErrorBoundary>
          <BrokenChild />
        </ErrorBoundary>
      );
    });

    expect(container.textContent).toMatch(/clipsync hit a desktop ui error/i);
    expect(container.textContent).toMatch(/restart the app/i);
  });
});
