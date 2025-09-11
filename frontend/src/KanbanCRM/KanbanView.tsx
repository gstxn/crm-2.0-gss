import React, { useState, useEffect } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  DragStartEvent,
  DragEndEvent,
} from '@dnd-kit/core';
import Column from './Column';
import Card from './Card';
import CardModal from './CardModal';
import BoardModal from './BoardModal';
import { useKanbanBoard } from './hooks/useKanbanBoard';
import './kanban.css';

interface KanbanViewProps {}

const KanbanView: React.FC<KanbanViewProps> = () => {
  const {
    loading,
    error,
    boards,
    currentBoard,
    lists,
    loadBoards,
    loadBoard,
    createBoard,
    createList,
    createCard,
    updateCard,
    moveCard,
  } = useKanbanBoard({ autoLoad: true });

  const [activeId, setActiveId] = useState<string | null>(null);
  const [activeType, setActiveType] = useState<'card' | 'column' | null>(null);
  const [selectedCard, setSelectedCard] = useState<any | null>(null);
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [isBoardModalOpen, setIsBoardModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'high' | 'medium' | 'low'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'task' | 'bug' | 'feature' | 'improvement' | 'research'>('all');
  const [showFilters, setShowFilters] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  useEffect(() => {
    loadBoards();
  }, [loadBoards]);

  useEffect(() => {
    if (boards.length > 0 && !currentBoard) {
      if (boards[0] && boards[0].id) {
        loadBoard(boards[0].id);
      }
    }
  }, [boards, currentBoard, loadBoard]);

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const { id } = active;
    
    if (id.toString().startsWith('card-')) {
      setActiveType('card');
    } else if (id.toString().startsWith('column-')) {
      setActiveType('column');
    }
    
    setActiveId(id.toString());
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    
    if (!over) {
      setActiveId(null);
      setActiveType(null);
      return;
    }
    
    if (active.id !== over.id) {
      if (activeType === 'card') {
        const activeCardId = active.id.toString();
        const overContainerId = over.id.toString();
        
        // Find the source list
        const activeList = lists.find(list => 
          list.cards.some(card => card.id === activeCardId)
        );
        
        // Determine target list
        let targetList;
        let targetPosition = 0;
        
        if (overContainerId.startsWith('column-')) {
          // Dropped on a column
          targetList = lists.find(list => list.id === overContainerId.replace('column-', ''));
          targetPosition = targetList?.cards.length || 0;
        } else if (overContainerId.startsWith('card-')) {
          // Dropped on another card
          targetList = lists.find(list => 
            list.cards.some(card => card.id === overContainerId)
          );
          const targetCard = targetList?.cards.find(card => card.id === overContainerId);
          targetPosition = targetList?.cards.indexOf(targetCard!) || 0;
        }
        
        if (activeList && targetList && activeList.id !== targetList.id) {
          // Moving between different lists
          moveCard(activeCardId, { 
            listId: targetList.id, 
            position: targetPosition 
          });
        } else if (activeList && targetList && activeList.id === targetList.id) {
          // Moving within the same list
          const activeCard = activeList.cards.find(card => card.id === activeCardId);
          const activeIndex = activeList.cards.indexOf(activeCard!);
          
          if (activeIndex !== targetPosition) {
            moveCard(activeCardId, { 
              listId: targetList.id, 
              position: targetPosition 
            });
          }
        }
      }
    }
    
    setActiveId(null);
    setActiveType(null);
  };

  const handleCardClick = (card: any) => {
    setSelectedCard(card);
    setIsCardModalOpen(true);
  };

  const handleCardSave = (updatedCard: any) => {
    updateCard(updatedCard.id, updatedCard);
    setIsCardModalOpen(false);
    setSelectedCard(null);
  };

  const handleAddCard = (listId: string) => {
    const newCard = {
      title: 'Novo Cartão',
      description: '',
      list: listId,
      priority: 'medium' as const,
      type: 'task',
      labels: [],
      assignees: [],
      dueDate: '',
    };
    createCard(listId, newCard);
  };

  const handleCreateBoard = async (boardData: { title: string; description?: string; members?: string[] }) => {
    try {
      const newBoard = await createBoard(boardData);
      if (newBoard && newBoard.id) {
        loadBoard(newBoard.id);
        setIsBoardModalOpen(false);
      }
    } catch (err: any) {
      console.error(err.message || 'Erro ao criar quadro');
    }
  };

  const handleAddList = () => {
    if (currentBoard) {
      createList(currentBoard.id, { title: 'Nova Lista' });
    }
  };

  const filterCards = (cards: any[]) => {
    return cards.filter(card => {
      const matchesSearch = !searchTerm || 
        card.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (card.description && card.description.toLowerCase().includes(searchTerm.toLowerCase()));
      
      const matchesPriority = priorityFilter === 'all' || card.priority === priorityFilter;
      const matchesType = typeFilter === 'all' || card.type === typeFilter;
      
      return matchesSearch && matchesPriority && matchesType;
    });
  };

  const clearFilters = () => {
    setSearchTerm('');
    setPriorityFilter('all');
    setTypeFilter('all');
  };

  if (loading) {
    return (
      <div className="kanban-loading">
        <div>Carregando quadro...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="kanban-error">
        <h3>Erro ao carregar</h3>
        <p>{error}</p>
      </div>
    );
  }
  
  if (!currentBoard) {
    return (
      <div className="kanban-container">
        <div className="kanban-empty">
          <h2>Bem-vindo ao Kanban</h2>
          <p>Crie seu primeiro quadro para começar</p>
          <button 
            className="kanban-add-board-btn"
            onClick={() => setIsBoardModalOpen(true)}
          >
            + Criar Primeiro Quadro
          </button>
          {isBoardModalOpen && (
            <BoardModal
              isOpen={isBoardModalOpen}
              onClose={() => setIsBoardModalOpen(false)}
              onSave={handleCreateBoard}
              users={[]}
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="kanban-container">
      {/* Header */}
      <div className="kanban-header">
        <h1 className="kanban-title">{currentBoard.title}</h1>
        <div className="kanban-actions">
          {boards.length > 1 && (
            <select 
              className="kanban-board-selector"
              value={currentBoard.id}
              onChange={(e) => loadBoard(e.target.value)}
            >
              {boards.map(board => (
                <option key={board.id} value={board.id}>
                  {board.title}
                </option>
              ))}
            </select>
          )}
          <button 
            className="kanban-add-board-btn"
            onClick={() => setIsBoardModalOpen(true)}
          >
            + Novo Quadro
          </button>
        </div>
      </div>
      
      {/* Filters */}
      <div className="kanban-filters">
        <div className="kanban-search">
          <input
            type="text"
            placeholder="Buscar cartões..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="kanban-search-input"
          />
        </div>
        <button 
          className="kanban-filter-toggle"
          onClick={() => setShowFilters(!showFilters)}
        >
          Filtros {showFilters ? '▲' : '▼'}
        </button>
        {showFilters && (
          <div className="kanban-filter-options">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as any)}
              className="kanban-filter-select"
            >
              <option value="all">Todas Prioridades</option>
              <option value="high">Alta</option>
              <option value="medium">Média</option>
              <option value="low">Baixa</option>
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="kanban-filter-select"
            >
              <option value="all">Todos Tipos</option>
              <option value="task">Tarefa</option>
              <option value="bug">Bug</option>
              <option value="feature">Feature</option>
              <option value="improvement">Melhoria</option>
              <option value="research">Pesquisa</option>
            </select>
            <button
              onClick={clearFilters}
              className="kanban-clear-filters"
            >
              Limpar
            </button>
          </div>
        )}
      </div>
      
      {/* Board */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="kanban-board">
          {lists.map((list) => (
            <Column
              key={list.id}
              id={list.id}
              title={list.title}
              cards={filterCards(list.cards || [])}
              onAddCard={handleAddCard}
              onCardClick={handleCardClick}
            />
          ))}
          
          <button 
            className="kanban-add-list"
            onClick={handleAddList}
          >
            + Adicionar outra lista
          </button>
        </div>
        
        <DragOverlay>
          {activeId && activeType === 'card' && (() => {
            const draggedCard = lists
              .flatMap(list => list.cards)
              .find(card => card.id === activeId);
            
            if (draggedCard) {
              // Ensure labels are in the correct format
              const normalizedCard = {
                ...draggedCard,
                labels: Array.isArray(draggedCard.labels) 
                  ? draggedCard.labels.map(label => 
                      typeof label === 'string' 
                        ? { name: label, color: '#gray' } 
                        : label
                    )
                  : []
              };
              return <Card card={normalizedCard} />;
            }
            
            return (
              <Card 
                card={{
                  id: '',
                  title: '',
                  description: '',
                  dueDate: '',
                  assignees: [],
                  labels: [],
                  priority: 'medium' as const,
                  type: 'task'
                }} 
              />
            );
          })()}
        </DragOverlay>
      </DndContext>
      
      {/* Modals */}
      {isCardModalOpen && selectedCard && (
        <CardModal
          isOpen={isCardModalOpen}
          card={selectedCard}
          onSave={handleCardSave}
          onClose={() => {
            setIsCardModalOpen(false);
            setSelectedCard(null);
          }}
          onDelete={() => {}} // TODO: Implement delete
          users={[]} // TODO: Load users
        />
      )}
      
      {isBoardModalOpen && (
        <BoardModal
          isOpen={isBoardModalOpen}
          onClose={() => setIsBoardModalOpen(false)}
          onSave={handleCreateBoard}
          users={[]}
        />
      )}
    </div>
  );
};

export default KanbanView;