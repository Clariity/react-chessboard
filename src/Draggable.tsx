import { useDraggable } from '@dnd-kit/core';
import { use } from 'react';

import { ChessboardDragContext } from './ChessboardProvider.js';
import type { DraggingPieceDataType, PieceDataType } from './types.js';

type DraggableProps = {
  children: React.ReactNode;
  isSparePiece?: DraggingPieceDataType['isSparePiece'];
  pieceType: PieceDataType['pieceType'];
  position: DraggingPieceDataType['position'];
};

export function Draggable({
  children,
  isSparePiece = false,
  pieceType,
  position,
}: DraggableProps) {
  const { allowDragging, canDragPiece } = use(ChessboardDragContext)!;

  const { setNodeRef, attributes, listeners } = useDraggable({
    id: position,
    data: {
      isSparePiece,
      pieceType,
    },
    disabled:
      !allowDragging ||
      (canDragPiece &&
        !canDragPiece({
          piece: { pieceType },
          isSparePiece,
          square: position,
        })),
  });

  return (
    <div ref={setNodeRef} {...attributes} {...listeners}>
      {children}
    </div>
  );
}
