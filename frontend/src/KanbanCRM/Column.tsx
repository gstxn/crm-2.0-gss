import React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import Card from './Card';

interface ColumnProps {
  id: string;
  title: string;
  cards: any[];
  onAddCard: (_listId: string) => void;
  onCardClick: (_card: any) => void;
}

const Column: React.FC<ColumnProps> = ({ id, title, cards, onAddCard, onCardClick }) => {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${id}`,
    data: {
      type: 'column',
      columnId: id,
    },
  });

  const cardIds = cards.map(card => `card-${card.id}`);

  return (
    <div className={`kanban-column ${isOver ? 'kanban-column-over' : ''}`}>
      <div className="kanban-column-header">
        <h3 className="kanban-column-title">{title}</h3>
        <span className="kanban-card-count">{cards.length}</span>
      </div>
      
      <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
        <div 
          ref={setNodeRef} 
          className={`kanban-card-list ${cards.length === 0 ? 'kanban-card-list-empty' : ''}`}
        >
          {cards.length === 0 ? (
            <div className="kanban-empty-column">
              <p>Arraste um cartão aqui ou</p>
            </div>
          ) : (
            cards.map((card) => {
               // Normalize labels to string array
               const normalizedCard = {
                 ...card,
                 labels: Array.isArray(card.labels) 
                   ? card.labels.map(label => 
                       typeof label === 'string' ? label : label.name
                     )
                   : []
               };
               
               return (
                 <Card
                   key={card.id}
                   card={normalizedCard}
                   onClick={() => onCardClick(card)}
                 />
               );
             })
          )}
        </div>
      </SortableContext>
      
      <button 
        className="kanban-add-card-btn"
        onClick={() => onAddCard(id)}
      >
        + Adicionar cartão
      </button>
    </div>
  );
};

export default Column;