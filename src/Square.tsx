import { memo, use, useEffect, useRef, useState } from 'react';

import {
  ChessboardContext,
  useChessboardSettings,
} from './ChessboardProvider.js';
import {
  defaultAlphaNotationStyle,
  defaultDarkSquareNotationStyle,
  defaultDarkSquareStyle,
  defaultDropSquareStyle,
  defaultLightSquareNotationStyle,
  defaultLightSquareStyle,
  defaultNumericNotationStyle,
  defaultSquareStyle,
} from './defaults.js';
import { Draggable } from './Draggable.js';
import { Piece } from './Piece.js';
import { SquareDataType } from './types.js';
import { columnIndexToChessColumn, isTouchEndWithinSquare } from './utils.js';

export type SquareProps = {
  squareId: SquareDataType['squareId'];
  isLightSquare: SquareDataType['isLightSquare'];
  isOver: boolean;
  pieceType?: string;
  customSquareStyle?: React.CSSProperties;
  moveTo?: string;
};

export const Square = memo(function Square({
  squareId,
  isLightSquare,
  isOver,
  pieceType,
  customSquareStyle,
  moveTo,
}: SquareProps) {
  // track if we are drawing an arrow so that onSquareRightClick is not fired when we finish drawing an arrow
  const [isDrawingArrow, setIsDrawingArrow] = useState(false);
  const [isClickingOnMobile, setIsClickingOnMobile] = useState(false);

  const {
    id,
    boardOrientation,
    chessboardColumns,
    chessboardRows,
    squareStyle,
    darkSquareStyle,
    lightSquareStyle,
    dropSquareStyle,
    darkSquareNotationStyle,
    lightSquareNotationStyle,
    alphaNotationStyle,
    numericNotationStyle,
    showNotation,
    squareRenderer,
    store,
  } = useChessboardSettings();
  // Built from the square's own piece type: a move re-renders only squares
  // whose piece changed, and handlers report the piece the square shows.
  const piece = pieceType === undefined ? null : { pieceType };
  // Only a square under a drag or a touch re-renders with the board, so that
  // its effects below see a drag start and the position change.
  const live = isOver || isClickingOnMobile ? use(ChessboardContext) : null;

  // track previous isOver to only fire onMouseOutSquare on transition
  const prevIsOverRef = useRef(isOver);

  // handle firing onMouseOverSquare and onMouseOutSquare during drag operations
  // as onMouseOver and onMouseLeave do not fire during dragging
  useEffect(() => {
    const { draggingPiece, onMouseOutSquare, onMouseOverSquare } =
      store.context;
    if (isOver && draggingPiece) {
      onMouseOverSquare?.({
        piece,
        square: squareId,
      });
    } else if (!isOver && draggingPiece && prevIsOverRef.current) {
      onMouseOutSquare?.({
        piece,
        square: squareId,
      });
    }
    prevIsOverRef.current = isOver;
  }, [live?.currentPosition, live?.draggingPiece, isOver, squareId]);

  // if we are dragging a piece, we are no longer clicking on mobile as that is a drag operation, so reset the clicking on mobile state
  useEffect(() => {
    if (live?.draggingPiece && isClickingOnMobile) {
      setIsClickingOnMobile(false);
    }
  }, [live?.draggingPiece, isClickingOnMobile]);

  const children =
    pieceType === undefined ? null : (
      <Draggable isSparePiece={false} position={squareId} pieceType={pieceType}>
        <Piece pieceType={pieceType} position={squareId} moveTo={moveTo} />
      </Draggable>
    );

  const column = squareId.match(/^[a-z]+/)?.[0];
  const row = squareId.match(/\d+$/)?.[0];

  return (
    <div
      id={`${id}-square-${squareId}`}
      style={{
        ...defaultSquareStyle,
        ...squareStyle,
        ...(isLightSquare
          ? { ...defaultLightSquareStyle, ...lightSquareStyle }
          : { ...defaultDarkSquareStyle, ...darkSquareStyle }),
        ...(isOver ? { ...defaultDropSquareStyle, ...dropSquareStyle } : {}),
      }}
      data-column={column}
      data-row={row}
      data-square={squareId}
      onClick={(e) => {
        const { onSquareClick } = store.context;
        if (e.button === 0) {
          onSquareClick?.({
            piece,
            square: squareId,
          });
        }
      }}
      onTouchStart={() => {
        // in order to prevent onTouchEnd from firing if we are dragging within the same square, we need to store if a touch has started so that we can reset it if we drag, and if it isn't reset by the time the touch ends, we know it was a tap and can fire the click event
        setIsClickingOnMobile(true);
      }}
      onTouchEnd={(e) => {
        const { onSquareClick } = store.context;
        // Prevent default to avoid double-firing with onClick on some devices
        e.preventDefault();

        // we only want to fire onSquareClick if the touch event ended within the same square as it started
        const within = isTouchEndWithinSquare(id, squareId, e);

        if (within && isClickingOnMobile) {
          onSquareClick?.({
            piece,
            square: squareId,
          });
        }
        setIsClickingOnMobile(false);
      }}
      onContextMenu={(e) => {
        const { onSquareRightClick } = store.context;
        e.preventDefault();

        if (!isDrawingArrow) {
          onSquareRightClick?.({
            piece,
            square: squareId,
          });
        }
        setIsDrawingArrow(false);
      }}
      onMouseDown={(e) => {
        const {
          allowDrawingArrows,
          clearArrows,
          onSquareMouseDown,
          setNewArrowStartSquare,
        } = store.context;
        if (e.button === 0) {
          clearArrows();
        }
        if (e.button === 2 && allowDrawingArrows) {
          setNewArrowStartSquare(squareId);
        }
        onSquareMouseDown?.(
          {
            piece,
            square: squareId,
          },
          e,
        );
      }}
      onMouseUp={(e) => {
        const {
          allowDrawingArrows,
          drawArrow,
          newArrowStartSquare,
          onSquareMouseUp,
          setNewArrowOverSquare,
          setNewArrowStartSquare,
        } = store.context;
        if (e.button === 2) {
          if (
            allowDrawingArrows &&
            newArrowStartSquare &&
            newArrowStartSquare !== squareId
          ) {
            setIsDrawingArrow(true);
            drawArrow(squareId, {
              shiftKey: e.shiftKey,
              ctrlKey: e.ctrlKey,
              altKey: e.altKey,
              metaKey: e.metaKey,
            });
          } else if (newArrowStartSquare === squareId) {
            // right clicked the same square - clear the arrow start square
            setNewArrowStartSquare(null);
            setNewArrowOverSquare(null);
          }
        }
        onSquareMouseUp?.(
          {
            piece,
            square: squareId,
          },
          e,
        );
      }}
      onMouseOver={(e) => {
        const {
          allowDrawingArrows,
          draggingPiece,
          newArrowStartSquare,
          onMouseOverSquare,
          setNewArrowOverSquare,
        } = store.context;
        // right mouse button is held down and we are drawing an arrow
        if (
          e.buttons === 2 &&
          allowDrawingArrows &&
          newArrowStartSquare &&
          newArrowStartSquare !== squareId
        ) {
          setNewArrowOverSquare(squareId, {
            shiftKey: e.shiftKey,
            ctrlKey: e.ctrlKey,
            altKey: e.altKey,
            metaKey: e.metaKey,
          });
        } else if (newArrowStartSquare === squareId) {
          // hovering back over the starting square - clear the over square
          setNewArrowOverSquare(null);
        }

        // don't fire when dragging as that is handled by the useEffect
        if (!draggingPiece) {
          onMouseOverSquare?.({
            piece,
            square: squareId,
          });
        }
      }}
      onMouseLeave={() => {
        const { draggingPiece, onMouseOutSquare } = store.context;
        // don't fire when dragging as that is handled by the useEffect
        if (!draggingPiece) {
          onMouseOutSquare?.({
            piece,
            square: squareId,
          });
        }
      }}
    >
      {showNotation ? (
        <span
          style={
            isLightSquare
              ? {
                  ...defaultLightSquareNotationStyle,
                  ...lightSquareNotationStyle,
                }
              : {
                  ...defaultDarkSquareNotationStyle,
                  ...darkSquareNotationStyle,
                }
          }
        >
          {row ===
            (boardOrientation === 'white'
              ? '1'
              : chessboardRows.toString()) && (
            <span
              style={{ ...defaultAlphaNotationStyle, ...alphaNotationStyle }}
            >
              {column}
            </span>
          )}
          {column ===
            (boardOrientation === 'white'
              ? 'a'
              : columnIndexToChessColumn(
                  0,
                  chessboardColumns,
                  boardOrientation,
                )) && (
            <span
              style={{
                ...defaultNumericNotationStyle,
                ...numericNotationStyle,
              }}
            >
              {row}
            </span>
          )}
        </span>
      ) : null}

      {squareRenderer?.({
        piece,
        square: squareId,
        children,
      }) || (
        <div
          style={{
            width: '100%',
            height: '100%',
            ...customSquareStyle,
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
});
