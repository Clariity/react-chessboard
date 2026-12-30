import type { Meta, StoryObj } from '@storybook/react';
import { Chess, SQUARES } from 'chess.js';
import {
  Profiler,
  useRef,
  useState,
  type ProfilerOnRenderCallback,
} from 'react';
import { flushSync } from 'react-dom';

import {
  Chessboard,
  defaultPieces,
  type ChessboardOptions,
  type PieceRenderObject,
  type SquareRenderer,
} from '../../../src/index.js';

// `squares` and `pieces` are limits: how many renders the change itself needs.
// They do not depend on the device. More renders mean that squares or pieces
// render again although nothing on them changed.
const scenarios = {
  S1: {
    title: 'Replay 60 plies',
    reason: 'A move renders 2 squares and 1 piece image, castling 4 and 2.',
    squares: 124,
    pieces: 62,
  },
  S2: {
    title: '100 parent renders, same options',
    reason: 'Nothing on the board changes.',
    squares: 0,
    pieces: 0,
  },
  S3: {
    title: '100 parent renders, inline options and callbacks',
    reason: 'The functions are new, the board looks the same.',
    squares: 0,
    pieces: 0,
  },
  S4: {
    title: 'Move a highlight across 50 squares',
    reason: 'A step renders 2 squares, the first step only 1.',
    squares: 99,
    pieces: 0,
  },
  S5: {
    title: '10 drags across six squares',
    reason:
      'A drag renders 16 squares, under the pawn and where it was, and 2 images.',
    squares: 160,
    pieces: 20,
  },
  S6: {
    title: 'Replay 60 plies, only the side to move can drag',
    reason: 'Same as S1: a piece that gets a new cursor keeps its image.',
    squares: 124,
    pieces: 62,
  },
  S7: {
    title: '100 parent renders, inline style objects',
    reason: 'The objects are new, the styles in them are the same.',
    squares: 0,
    pieces: 0,
  },
};

type Scenario = keyof typeof scenarios;
type Measurement = {
  actualDuration: number;
  squares: number;
  pieces: number;
};
type Result = Measurement | { error: string };
type Point = { x: number; y: number };

// The profiler does not tell how many squares and pieces rendered, so they
// are counted on their own: a pass-through square renderer runs on every
// square render and a wrapped piece set on every piece image render. A piece
// keeps its image while only its cursor changes, so this counts images, not
// Piece renders.
const sample: { current: Measurement | null } = { current: null };

// The renderer replaces the square content that shows squareStyles, so it
// draws S4's highlight itself.
const highlight: React.CSSProperties = {
  boxShadow: 'inset 0 0 0 4px #646cff',
};
let highlightedSquare: string | null = null;

const countingSquareRenderer: SquareRenderer = ({ square, children }) => {
  if (sample.current) sample.current.squares++;
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        ...(square === highlightedSquare ? highlight : undefined),
      }}
    >
      {children}
    </div>
  );
};

const countingPieces: PieceRenderObject = Object.fromEntries(
  Object.entries(defaultPieces).map(([pieceType, renderPiece]) => [
    pieceType,
    (props) => {
      if (sample.current) sample.current.pieces++;
      return renderPiece(props);
    },
  ]),
);

// S5: the square the board last reported under the dragged pawn.
let squareUnderDrag: string | null = null;

// S6: a stable predicate that reads game state, as apps with a chess.js
// instance do. Pieces must follow the turn although the function stays the same.
let sideToMove = 'w';
const canDragSideToMove: ChessboardOptions['canDragPiece'] = ({ piece }) =>
  piece.pieceType[0] === sideToMove;

function checkDraggablePieces(board: HTMLElement, ply: number) {
  for (const piece of board.querySelectorAll<HTMLElement>('[data-piece]')) {
    const expected =
      piece.dataset.piece?.[0] === sideToMove ? 'grab' : 'pointer';
    if (piece.style.cursor !== expected) {
      throw new Error(
        `After ply ${ply}, ${piece.dataset.piece} shows the ${piece.style.cursor} cursor instead of ${expected}.`,
      );
    }
  }
}

// Kasparov–Topalov, Wijk aan Zee 1999, the first 30 moves.
const replayPgn = `
1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5
7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7
12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6
17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4
22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5
27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 *
`.trim();
const dragPath = ['e2', 'e3', 'd3', 'c3', 'c4', 'd4', 'e4'];
const dropPosition =
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

const baseOptions: ChessboardOptions = {
  id: 'render-counts',
  showAnimations: false,
  allowDrawingArrows: false,
  clearArrowsOnClick: false,
  canDragPiece: () => true,
  onPieceClick: () => {},
  pieces: countingPieces,
  squareRenderer: countingSquareRenderer,
};
const turnOptions: ChessboardOptions = {
  ...baseOptions,
  canDragPiece: canDragSideToMove,
};

function afterPaint() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        channel.port2.close();
        resolve();
      };
      channel.port2.postMessage(null);
    });
  });
}

function dispatchDragEvent(
  target: EventTarget,
  phase: 'down' | 'move' | 'up',
  { x, y }: Point,
) {
  const options = {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
    buttons: phase === 'up' ? 0 : 1,
  };
  // Match the browser's event sequence for either dnd-kit mouse activator.
  target.dispatchEvent(
    new PointerEvent(`pointer${phase}`, {
      ...options,
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
    }),
  );
  target.dispatchEvent(new MouseEvent(`mouse${phase}`, options));
}

async function dragAcrossBoard(
  board: HTMLElement,
  step: (change: () => void) => Promise<void>,
) {
  function getSquare(square: string) {
    const element = board.querySelector(`[data-square="${square}"]`);
    if (!element) throw new Error(`Square ${square} was not found.`);
    return element;
  }

  function center(element: Element): Point {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  }

  const [source, ...targets] = dragPath;
  const piece = getSquare(source).querySelector('[data-piece]');
  if (!piece) throw new Error('The pawn on e2 was not found.');

  const start = center(piece);
  const document = board.ownerDocument;
  squareUnderDrag = null;
  await step(() => {
    dispatchDragEvent(piece, 'down', start);
    // The first move past the activation distance starts the drag.
    dispatchDragEvent(document, 'move', { x: start.x + 2, y: start.y });
  });
  for (const target of targets) {
    // A slow device needs more than a frame to notice the square, and a
    // scroll moves it, so the pointer keeps moving there until it is noticed.
    for (let attempt = 0; squareUnderDrag !== target; attempt++) {
      const { x, y } = center(getSquare(target));
      if (attempt === 60) {
        dispatchDragEvent(document, 'up', { x, y });
        throw new Error(`The drag did not reach ${target}.`);
      }
      await step(() =>
        dispatchDragEvent(document, 'move', { x: x + (attempt % 2), y }),
      );
    }
  }
  await step(() =>
    dispatchDragEvent(
      document,
      'up',
      center(getSquare(targets[targets.length - 1])),
    ),
  );
}

const pointerEvents = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'pointercancel',
  'mousedown',
  'mousemove',
  'mouseup',
  'mouseover',
  'mouseout',
  'touchstart',
  'touchend',
  'contextmenu',
];

// The board cannot tell the real pointer from the scripted one: moving the
// mouse pulled the dragged pawn away or rendered extra squares. Only real
// events are trusted, so during a run they stop at the window.
async function withoutRealPointer(work: () => Promise<void>) {
  const stopReal = (event: Event) => {
    if (event.isTrusted) event.stopImmediatePropagation();
  };
  for (const type of pointerEvents) {
    window.addEventListener(type, stopReal, true);
  }
  try {
    await work();
  } finally {
    for (const type of pointerEvents) {
      window.removeEventListener(type, stopReal, true);
    }
  }
}

const verdictColors = {
  'Too many': '#cf222e',
  Failed: '#cf222e',
  OK: '#1a7f37',
  'Not run': '#666',
};
type Verdict = keyof typeof verdictColors;

function getVerdict(scenario: Scenario, result?: Result): Verdict {
  if (!result) return 'Not run';
  if ('error' in result) return 'Failed';
  const { squares, pieces } = scenarios[scenario];
  return result.squares <= squares && result.pieces <= pieces
    ? 'OK'
    : 'Too many';
}

function Summary({ results }: { results: Partial<Record<Scenario, Result>> }) {
  const verdicts = (Object.keys(scenarios) as Scenario[]).map((scenario) =>
    getVerdict(scenario, results[scenario]),
  );
  // the worst verdicts come first
  const present = (Object.keys(verdictColors) as Verdict[]).filter((verdict) =>
    verdicts.includes(verdict),
  );

  if (present.length === 1 && present[0] === 'Not run') {
    return 'Run a scenario to see its result.';
  }
  if (present.length === 1 && present[0] === 'OK') {
    return (
      <span style={{ color: verdictColors.OK }}>
        All {verdicts.length} scenarios are OK.
      </span>
    );
  }
  return present.map((verdict, index) => (
    <span key={verdict} style={{ color: verdictColors[verdict] }}>
      {index > 0 && ', '}
      {verdict}: {verdicts.filter((other) => other === verdict).length}
    </span>
  ));
}

const headerStyle: React.CSSProperties = {
  padding: '8px 6px',
  textAlign: 'left',
  verticalAlign: 'bottom',
};
const cellStyle: React.CSSProperties = {
  padding: '8px 6px',
  borderTop: '1px solid #ddd',
  textAlign: 'left',
  verticalAlign: 'top',
};
const numberStyle: React.CSSProperties = {
  ...cellStyle,
  textAlign: 'right',
  whiteSpace: 'nowrap',
  fontVariantNumeric: 'tabular-nums',
};

function CountCell({ count, limit }: { count?: number; limit: number }) {
  let color: string | undefined;
  if (count === undefined) color = verdictColors['Not run'];
  else if (count > limit) color = verdictColors['Too many'];

  return (
    <td style={{ ...numberStyle, color }}>
      {count ?? '?'} / {limit}
    </td>
  );
}

function ScenarioRow({
  scenario,
  result,
  running,
  onRun,
}: {
  scenario: Scenario;
  result?: Result;
  running: Scenario | null;
  onRun: () => void;
}) {
  const { title, reason, squares, pieces } = scenarios[scenario];
  const measured = result && 'squares' in result ? result : null;
  const verdict = getVerdict(scenario, result);

  return (
    <tr>
      <td style={cellStyle}>
        <button
          type="button"
          onClick={onRun}
          disabled={running !== null}
          style={{ whiteSpace: 'nowrap' }}
        >
          Run {scenario}
        </button>
      </td>
      <th scope="row" style={{ ...cellStyle, fontWeight: 'normal' }}>
        <strong>{title}</strong>
        <div style={{ color: '#666', fontSize: '0.9em' }}>{reason}</div>
        {result && 'error' in result && (
          <div role="alert" style={{ color: verdictColors.Failed }}>
            {result.error}
          </div>
        )}
      </th>
      <CountCell count={measured?.squares} limit={squares} />
      <CountCell count={measured?.pieces} limit={pieces} />
      <td style={numberStyle}>{measured?.actualDuration.toFixed(1)}</td>
      <td
        style={{
          ...cellStyle,
          color:
            running === scenario
              ? verdictColors['Not run']
              : verdictColors[verdict],
          fontWeight: 'bold',
          whiteSpace: 'nowrap',
        }}
      >
        {running === scenario ? 'Running…' : verdict}
      </td>
    </tr>
  );
}

function RenderCountsBenchmark() {
  const board = useRef<HTMLDivElement>(null);
  const [running, setRunning] = useState<Scenario | null>(null);
  const [runNumber, setRunNumber] = useState(0);
  const [, setCounter] = useState(0);
  const [options, setOptions] = useState(baseOptions);
  const [results, setResults] = useState<Partial<Record<Scenario, Result>>>({});

  const onRender: ProfilerOnRenderCallback = (_, __, actualDuration) => {
    if (sample.current) {
      sample.current.actualDuration += actualDuration;
    }
  };

  async function step(change: () => void) {
    if (!board.current) throw new Error('The story was closed.');
    change();
    await afterPaint();
  }

  async function run(scenario: Scenario) {
    const root = board.current;
    if (running || !root) return;

    const result: Measurement = {
      actualDuration: 0,
      squares: 0,
      pieces: 0,
    };
    let didDrop = false;
    const dragOptions: ChessboardOptions = {
      ...baseOptions,
      onMouseOverSquare: ({ square }) => {
        squareUnderDrag = square;
      },
      onPieceDrop: ({ sourceSquare, targetSquare }) => {
        didDrop = sourceSquare === 'e2' && targetSquare === 'e4';
        if (didDrop) setOptions({ ...dragOptions, position: dropPosition });
        return didDrop;
      },
    };

    try {
      await step(() =>
        flushSync(() => {
          setRunning(scenario);
          setCounter(0);
          setRunNumber((previous) => previous + 1);
          sideToMove = 'w';
          setOptions(
            scenario === 'S5'
              ? dragOptions
              : scenario === 'S6'
                ? turnOptions
                : baseOptions,
          );
        }),
      );
      await step(() => root.scrollIntoView({ block: 'nearest' }));
      sample.current = result;

      if (scenario === 'S1' || scenario === 'S6') {
        const chess = new Chess();
        chess.loadPgn(replayPgn, { strict: true });
        const replayOptions = scenario === 'S6' ? turnOptions : baseOptions;
        const moves = chess.history({ verbose: true });
        for (const [index, { after: position }] of moves.entries()) {
          sideToMove = position.split(' ')[1];
          await step(() =>
            flushSync(() => setOptions({ ...replayOptions, position })),
          );
          if (scenario === 'S6') checkDraggablePieces(root, index + 1);
        }
      } else if (scenario === 'S2' || scenario === 'S3' || scenario === 'S7') {
        for (let update = 1; update <= 100; update++) {
          await step(() => flushSync(() => setCounter(update)));
        }
      } else if (scenario === 'S4') {
        for (const square of SQUARES.slice(0, 50)) {
          highlightedSquare = square;
          await step(() =>
            flushSync(() =>
              setOptions({
                ...baseOptions,
                squareStyles: { [square]: highlight },
              }),
            ),
          );
        }
      } else {
        for (let repeat = 0; repeat < 10; repeat++) {
          didDrop = false;
          await dragAcrossBoard(root, step);
          if (!didDrop) throw new Error('The pawn did not drop on e4.');

          // Exclude the position reset between drags from the profile.
          sample.current = null;
          await step(() => flushSync(() => setOptions(dragOptions)));
          sample.current = result;
        }
      }
      setResults((previous) => ({ ...previous, [scenario]: result }));
    } catch (failure) {
      if (board.current) {
        const error = failure instanceof Error ? failure.message : 'Unknown';
        setResults((previous) => ({ ...previous, [scenario]: { error } }));
      }
    } finally {
      sample.current = null;
      highlightedSquare = null;
      if (board.current) setRunning(null);
    }
  }

  const boardOptions =
    running === 'S3'
      ? { ...baseOptions, canDragPiece: () => true, onPieceClick: () => {} }
      : running === 'S7'
        ? {
            ...baseOptions,
            boardStyle: { borderRadius: 4 },
            lightSquareStyle: { backgroundColor: '#f0d9b5' },
            darkSquareStyle: { backgroundColor: '#b58863' },
            alphaNotationStyle: { fontSize: 11 },
            numericNotationStyle: { fontSize: 11 },
          }
        : options;

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 24,
        alignItems: 'flex-start',
        fontFamily: 'sans-serif',
        fontSize: 13,
        lineHeight: 1.4,
      }}
    >
      <div ref={board} style={{ flex: '1 1 300px', maxWidth: 440 }}>
        <Profiler key={runNumber} id="Chessboard" onRender={onRender}>
          <Chessboard options={boardOptions} />
        </Profiler>
      </div>
      <div style={{ flex: '1 1 540px', minWidth: 0, overflowX: 'auto' }}>
        <p style={{ margin: '0 0 8px' }}>
          Counts are shown as renders / limit. The limit is what the scenario
          needs when only the squares and pieces that changed render. Time
          depends on the device and has no limit.
        </p>
        <p role="status" style={{ margin: '0 0 8px', fontWeight: 'bold' }}>
          {running ? `Running ${running}…` : <Summary results={results} />}
        </p>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <td />
              <th scope="col" style={headerStyle}>
                Scenario
              </th>
              <th scope="col" style={{ ...headerStyle, textAlign: 'right' }}>
                Square
                <br />
                renders
              </th>
              <th scope="col" style={{ ...headerStyle, textAlign: 'right' }}>
                Piece image
                <br />
                renders
              </th>
              <th scope="col" style={{ ...headerStyle, textAlign: 'right' }}>
                Time, ms
              </th>
              <th scope="col" style={headerStyle}>
                Result
              </th>
            </tr>
          </thead>
          <tbody>
            {(Object.keys(scenarios) as Scenario[]).map((scenario) => (
              <ScenarioRow
                key={scenario}
                scenario={scenario}
                result={results[scenario]}
                running={running}
                onRun={() => void withoutRealPointer(() => run(scenario))}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const meta = {
  title: 'stories/Performance/RenderCounts',
  component: RenderCountsBenchmark,
} satisfies Meta<typeof RenderCountsBenchmark>;

export default meta;

export const RenderCounts: StoryObj<typeof meta> = {};
