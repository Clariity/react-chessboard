import { use, useLayoutEffect } from 'react';

import { Board } from './Board.js';
import {
  ChessboardOptions,
  ChessboardProvider,
  ChessboardSettingsContext,
} from './ChessboardProvider.js';

type ChessboardProps = {
  options?: ChessboardOptions;
};

export function Chessboard({ options }: ChessboardProps) {
  const settings = use(ChessboardSettingsContext);

  // Inside a ChessboardProvider this component can render while the provider
  // does not: pieces then ask canDragPiece again, as after a provider render.
  useLayoutEffect(() => {
    settings?.store.notify();
  });

  if (settings) {
    return <Board />;
  }

  return (
    <ChessboardProvider options={options}>
      <Board />
    </ChessboardProvider>
  );
}
