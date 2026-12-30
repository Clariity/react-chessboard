import { memo, useMemo } from 'react';

import {
  useBoardState,
  useCanDragPiece,
  useChessboardSettings,
} from './ChessboardProvider.js';
import type { DraggingPieceDataType, PieceDataType } from './types.js';
import { useEffect, useState } from 'react';
import {
  defaultDraggingPieceGhostStyle,
  defaultDraggingPieceStyle,
} from './defaults.js';

type PieceProps = {
  clone?: boolean;
  isSparePiece?: DraggingPieceDataType['isSparePiece'];
  position: DraggingPieceDataType['position'];
  pieceType: PieceDataType['pieceType'];
  moveTo?: string;
};

const noAnimation: React.CSSProperties = {};

export const Piece = memo(function Piece({
  clone,
  isSparePiece = false,
  position,
  pieceType,
  moveTo,
}: PieceProps) {
  const {
    id,
    animationDurationInMs,
    boardOrientation,
    draggingPieceStyle,
    draggingPieceGhostStyle,
    pieces,
    store,
  } = useChessboardSettings();
  const canDrag = useCanDragPiece({
    piece: { pieceType },
    isSparePiece,
    square: position,
  });
  const isGhost = useBoardState(
    ({ draggingPiece }) => !clone && draggingPiece?.position === position,
  );

  const [animationStyle, setAnimationStyle] =
    useState<React.CSSProperties>(noAnimation);

  let cursorStyle = clone ? 'grabbing' : 'grab';
  if (!canDrag) {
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
  // A new cursor or ghost style changes only the wrapper, so the image is not
  // drawn again (Render Counts story, S6).
  const pieceImage = useMemo(
    () => <PieceSvg square={position} />,
    [PieceSvg, position],
  );

  return (
    <div
      id={`${id}-piece-${pieceType}-${position}`}
      data-piece={pieceType}
      style={{
        ...animationStyle,
        ...(clone
          ? { ...defaultDraggingPieceStyle, ...draggingPieceStyle }
          : {}),
        ...(isGhost
          ? { ...defaultDraggingPieceGhostStyle, ...draggingPieceGhostStyle }
          : {}),
        width: '100%',
        height: '100%',
        cursor: cursorStyle,
        touchAction: 'none', // prevent zooming and scrolling on touch devices
      }}
      onClick={() =>
        store.context.onPieceClick?.({
          isSparePiece,
          piece: { pieceType },
          square: position,
        })
      }
    >
      {pieceImage}
    </div>
  );
});
