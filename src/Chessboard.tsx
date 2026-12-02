import { use } from 'react';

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
  const isWrapped = use(ChessboardSettingsContext)?.settings.isWrapped;

  if (isWrapped) {
    return <Board />;
  }

  return (
    <ChessboardProvider options={options}>
      <Board />
    </ChessboardProvider>
  );
}
