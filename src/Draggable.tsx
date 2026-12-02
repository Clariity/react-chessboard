import { useDraggable } from '@dnd-kit/core';

import { useCanDragPiece } from './ChessboardProvider.js';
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
  const canDrag = useCanDragPiece({
    piece: { pieceType },
    isSparePiece,
    square: position,
  });

  const { setNodeRef, attributes, listeners } = useDraggable({
    id: position,
    data: {
      isSparePiece,
      pieceType,
    },
    disabled: !canDrag,
  });

  return (
    <div ref={setNodeRef} {...attributes} {...listeners}>
      {children}
    </div>
  );
}
