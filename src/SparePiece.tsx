import { use } from 'react';

import { ChessboardLiveContext } from './ChessboardProvider.js';
import { Draggable } from './Draggable.js';
import { Piece } from './Piece.js';

type SparePieceProps = {
  pieceType: string;
};

export function SparePiece({ pieceType }: SparePieceProps) {
  const { draggingPiece, positionDifferences } = use(ChessboardLiveContext)!;

  return (
    <Draggable isSparePiece position={pieceType} pieceType={pieceType}>
      <Piece
        isSparePiece
        pieceType={pieceType}
        position={pieceType}
        ghost={draggingPiece?.position === pieceType}
        moveTo={positionDifferences[pieceType]}
      />
    </Draggable>
  );
}
