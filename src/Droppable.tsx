import { useDroppable } from '@dnd-kit/core';
import { memo } from 'react';

import { Square, type SquareProps } from './Square.js';

export const Droppable = memo(function Droppable({
  squareId,
  ...square
}: Omit<SquareProps, 'isOver'>) {
  const { isOver, setNodeRef } = useDroppable({
    id: squareId,
  });

  return (
    <div ref={setNodeRef}>
      <Square {...square} squareId={squareId} isOver={isOver} />
    </div>
  );
});
