import { DragOverlay } from '@dnd-kit/core';
import { snapCenterToCursor } from '@dnd-kit/modifiers';
import { memo } from 'react';

import { Arrows } from './Arrows.js';
import { Droppable } from './Droppable.js';
import { Piece } from './Piece.js';
import { useChessboardContext } from './ChessboardProvider.js';
import { defaultBoardStyle } from './defaults.js';
import { preventDragOffBoard } from './modifiers.js';

// Squares, pieces and arrows get their own parts of the board as props, so
// only those whose part changed re-render (Render Counts story, S1 and S4).
export const Board = memo(function Board() {
  const {
    allowDragOffBoard,
    arrowOptions,
    arrows,
    board,
    boardOrientation,
    boardStyle,
    chessboardColumns,
    chessboardRows,
    currentPosition,
    draggingPiece,
    id,
    internalArrows,
    newArrowOverSquare,
    newArrowStartSquare,
    positionDifferences,
    squareStyles,
  } = useChessboardContext();

  return (
    <>
      <div
        id={`${id}-board`}
        style={{ ...defaultBoardStyle(chessboardColumns), ...boardStyle }}
      >
        {board.map((row) =>
          row.map((square) => (
            <Droppable
              key={square.squareId}
              {...square}
              pieceType={currentPosition[square.squareId]?.pieceType}
              customSquareStyle={squareStyles[square.squareId]}
              moveTo={positionDifferences[square.squareId]}
            />
          )),
        )}

        <Arrows
          id={id}
          arrows={arrows}
          arrowOptions={arrowOptions}
          boardOrientation={boardOrientation}
          chessboardColumns={chessboardColumns}
          chessboardRows={chessboardRows}
          internalArrows={internalArrows}
          newArrowStartSquare={newArrowStartSquare}
          newArrowOverSquare={newArrowOverSquare}
        />
      </div>

      <DragOverlay
        dropAnimation={null}
        modifiers={[
          snapCenterToCursor,
          ...(allowDragOffBoard
            ? []
            : [preventDragOffBoard(id, draggingPiece?.position || '')]),
        ]}
      >
        {draggingPiece ? (
          <Piece
            clone
            position={draggingPiece.position}
            pieceType={draggingPiece.pieceType}
            moveTo={positionDifferences[draggingPiece.position]}
          />
        ) : null}
      </DragOverlay>
    </>
  );
});
