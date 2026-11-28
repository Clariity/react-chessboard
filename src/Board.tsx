import { DragOverlay } from '@dnd-kit/core';
import { snapCenterToCursor } from '@dnd-kit/modifiers';
import { memo, use } from 'react';

import { Arrows } from './Arrows.js';
import { Droppable } from './Droppable.js';
import { Piece } from './Piece.js';
import {
  ChessboardLiveContext,
  ChessboardSettingsContext,
  ChessboardSquareStylesContext,
} from './ChessboardProvider.js';
import { defaultBoardStyle } from './defaults.js';
import { preventDragOffBoard } from './modifiers.js';

export const Board = memo(function Board() {
  const {
    allowDragOffBoard,
    board,
    boardStyle,
    chessboardColumns,
    id,
    squareRenderer,
  } = use(ChessboardSettingsContext)!.settings;
  const { currentPosition, draggingPiece, positionDifferences } = use(
    ChessboardLiveContext,
  )!;
  const squareStyles = use(ChessboardSquareStylesContext)!;

  return (
    <>
      <div
        id={`${id}-board`}
        style={{ ...defaultBoardStyle(chessboardColumns), ...boardStyle }}
      >
        {board.map((row) =>
          row.map((square) => {
            const piece = currentPosition[square.squareId];

            return (
              <Droppable
                key={square.squareId}
                {...square}
                customSquareStyle={squareStyles[square.squareId]}
                pieceType={piece?.pieceType}
                rendererPiece={squareRenderer ? piece : undefined}
                ghost={draggingPiece?.position === square.squareId}
                moveTo={positionDifferences[square.squareId]}
              />
            );
          }),
        )}

        <Arrows />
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
