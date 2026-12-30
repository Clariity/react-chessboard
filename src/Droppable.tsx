import { useDroppable } from '@dnd-kit/core';
import { memo } from 'react';

import { Square, type SquareProps } from './Square.js';

export const Droppable = memo(function Droppable(
  props: Omit<SquareProps, 'isOver'>,
) {
  const { isOver, setNodeRef } = useDroppable({
    id: props.squareId,
  });

  return (
    <div ref={setNodeRef}>
      <Square {...props} isOver={isOver} />
    </div>
  );
});
