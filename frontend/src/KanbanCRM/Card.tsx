import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface CardProps {
  card: {
    id: string;
    title: string;
    description?: string;
    dueDate?: string;
    assignees?: string[];
    labels?: string[];
    priority?: 'high' | 'medium' | 'low';
    type?: string;
  };
  onClick?: () => void;
}

const Card: React.FC<CardProps> = ({ card, onClick }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ 
    id: `card-${card.id}`,
    data: {
      type: 'card',
      card,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.8 : 1,
    cursor: isDragging ? 'grabbing' : 'grab',
  };

  const handleClick = () => {
    // Prevent click when dragging
    if (isDragging) return;
    if (onClick) {
      onClick();
    }
  };

  const getDueDateStatus = (dateString?: string) => {
    if (!dateString) return null;
    
    const today = new Date();
    const dueDate = new Date(dateString);
    const diffTime = dueDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays < 0) return 'overdue';
    if (diffDays === 0) return 'today';
    if (diffDays <= 3) return 'soon';
    return 'normal';
  };

  const getCardIcon = () => {
    switch (card.type) {
      case 'bug': return '🐛';
      case 'feature': return '✨';
      case 'improvement': return '🔧';
      case 'research': return '🔍';
      default: return '📋';
    }
  };

  const formatDueDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit'
    });
  };

  const getPriorityIcon = (priority?: string) => {
    switch (priority) {
      case 'high': return '🔴';
      case 'medium': return '🟡';
      case 'low': return '🟢';
      default: return null;
    }
  };

  const getPriorityText = (priority?: string) => {
    switch (priority) {
      case 'high': return 'Alta';
      case 'medium': return 'Média';
      case 'low': return 'Baixa';
      default: return null;
    }
  };



  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`kanban-card ${card.priority ? `priority-${card.priority}` : ''}`}
      onClick={handleClick}
      {...attributes}
      {...listeners}
    >
      {card.labels && card.labels.length > 0 && (
        <div className="kanban-card-labels">
          {card.labels.map((label: any, labelIndex: number) => {
            const labelText = typeof label === 'string' ? label : label.name || label;
            const labelColor = typeof label === 'object' && label.color ? label.color : 'blue';
            
            return (
              <span 
                key={labelIndex} 
                className={`kanban-card-label kanban-label-tag label-${labelColor}`}
              >
                {labelText}
              </span>
            );
          })}
        </div>
      )}
      
      <div className="kanban-card-header">
        <h4 className="kanban-card-title">{card.title}</h4>
        <div className="kanban-card-indicators">
          {card.priority && (
            <span className={`kanban-card-priority priority-${card.priority}`} title={`Prioridade: ${getPriorityText(card.priority)}`}>
              {getPriorityIcon(card.priority)}
            </span>
          )}
          {card.type && (
            <span className="kanban-card-icon" title={`Tipo: ${card.type}`}>
              {getCardIcon()}
            </span>
          )}
        </div>
      </div>
      
      {card.description && (
        <div className="kanban-card-description">
          {card.description}
        </div>
      )}
      
      <div className="kanban-card-footer">
        {card.dueDate && (
          <div className="kanban-card-due-date">
            <span className={`kanban-card-due-badge ${getDueDateStatus(card.dueDate)}`}>
              📅 {formatDueDate(card.dueDate)}
            </span>
          </div>
        )}
        
        {card.assignees && card.assignees.length > 0 && (
          <div className="kanban-card-assignees">
            {card.assignees.slice(0, 3).map((assignee, index) => (
              <div 
                key={index} 
                className={`kanban-card-assignee assignee-${(index % 5) + 1}`}
                title={assignee}
              >
                {assignee.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
              </div>
            ))}
            {card.assignees.length > 3 && (
              <div className="kanban-card-assignee" title={`+${card.assignees.length - 3} mais`}>
                +{card.assignees.length - 3}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Card;