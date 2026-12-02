import { memo, use, useEffect, useState } from 'react';

import {
  ChessboardDragContext,
  ChessboardSettingsContext,
} from './ChessboardProvider.js';
import type { DraggingPieceDataType, PieceDataType } from './types.js';
import {
  defaultDraggingPieceGhostStyle,
  defaultDraggingPieceStyle,
} from './defaults.js';

type PieceProps = {
  clone?: boolean;
  isSparePiece?: DraggingPieceDataType['isSparePiece'];
  position: DraggingPieceDataType['position'];
  pieceType: PieceDataType['pieceType'];
  ghost?: boolean;
  moveTo?: string;
};

const noAnimation: React.CSSProperties = {};

export const Piece = memo(function Piece({
  clone,
  isSparePiece = false,
  position,
  pieceType,
  ghost = false,
  moveTo,
}: PieceProps) {
  const {
    id,
    animationDurationInMs,
    boardOrientation,
    draggingPieceStyle,
    draggingPieceGhostStyle,
    pieces,
    onPieceClick,
  } = use(ChessboardSettingsContext)!.settings;
  const { allowDragging, canDragPiece } = use(ChessboardDragContext)!;

  const [animationStyle, setAnimationStyle] = useState(noAnimation);

  let cursorStyle = clone ? 'grabbing' : 'grab';
  if (
    !allowDragging ||
    (canDragPiece &&
      !canDragPiece({ piece: { pieceType }, isSparePiece, square: position }))
  ) {
    cursorStyle = 'pointer';
  }

  useEffect(() => {
    if (moveTo) {
      const sourceSquare = position;
      const targetSquare = moveTo;

      const squareWidth = document
        .querySelector(`#${id}-square-${sourceSquare}`)
        ?.getBoundingClientRect().width;

      if (!squareWidth) {
        return;
      }

      setAnimationStyle({
        transform: `translate(${
          (boardOrientation === 'black' ? -1 : 1) *
          (targetSquare.charCodeAt(0) - sourceSquare.charCodeAt(0)) *
          squareWidth
        }px, ${
          (boardOrientation === 'black' ? -1 : 1) *
          (Number(sourceSquare[1]) - Number(targetSquare[1])) *
          squareWidth
        }px)`,
        transition: `transform ${animationDurationInMs}ms`,
        position: 'relative', // creates a new stacking context so the piece stays above squares during animation
        zIndex: 10,
      });
    } else {
      setAnimationStyle(noAnimation);
    }
  }, [moveTo]);

  const PieceSvg = pieces[pieceType];

  return (
    <div
      id={`${id}-piece-${pieceType}-${position}`}
      data-piece={pieceType}
      style={{
        ...animationStyle,
        ...(clone
          ? { ...defaultDraggingPieceStyle, ...draggingPieceStyle }
          : {}),
        ...(!clone && ghost
          ? { ...defaultDraggingPieceGhostStyle, ...draggingPieceGhostStyle }
          : {}),
        width: '100%',
        height: '100%',
        cursor: cursorStyle,
        touchAction: 'none', // prevent zooming and scrolling on touch devices
      }}
      onClick={() =>
        onPieceClick?.({ isSparePiece, piece: { pieceType }, square: position })
      }
    >
      <PieceSvg square={position} />
    </div>
  );
});
