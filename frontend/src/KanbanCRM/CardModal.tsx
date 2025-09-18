import React, { useState, useEffect } from 'react';

interface CardModalProps {
  isOpen: boolean;
  card?: any;
  onSave: (_card: any) => void;
  onClose: () => void;
  onDelete?: () => void;
  users?: any[];
}

const CardModal: React.FC<CardModalProps> = ({ 
  isOpen, 
  card, 
  onSave, 
  onClose, 
  onDelete,
  users = [] 
}) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    priority: 'medium' as 'high' | 'medium' | 'low',
    type: 'task',
    dueDate: '',
    assignees: [] as string[],
    labels: [] as string[],
  });

  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<'details' | 'activity'>('details');
  const [newComment, setNewComment] = useState('');
  const [comments, setComments] = useState(card?.comments || []);
  const [attachments, setAttachments] = useState(card?.attachments || []);
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState('blue');

  useEffect(() => {
    if (card) {
      setFormData({
        title: card.title || '',
        description: card.description || '',
        priority: card.priority || 'medium',
        type: card.type || 'task',
        dueDate: card.dueDate || '',
        assignees: card.assignees || [],
        labels: card.labels || [],
      });
      setIsEditing(!!card.id);
    } else {
      setIsEditing(false);
    }
  }, [card]);

  if (!isOpen || !card) return null;

  const handleInputChange = (field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...card,
      ...formData,
      dueDate: formData.dueDate ? new Date(formData.dueDate).toISOString() : null,
    });
  };

  const handleAddComment = () => {
    if (!newComment.trim()) return;
    
    const comment = {
      id: Date.now(),
      text: newComment,
      author: 'Usuário Atual', // Em uma implementação real, viria do contexto de autenticação
      createdAt: new Date().toISOString()
    };
    
    const updatedComments = [...comments, comment];
    setComments(updatedComments);
    setNewComment('');
    
    // Atualizar o formData também
    handleInputChange('comments', updatedComments);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files) {
      const newAttachments = Array.from(files).map(file => ({
        id: Date.now() + Math.random(),
        name: file.name,
        size: file.size,
        type: file.type,
        uploadedAt: new Date().toISOString(),
        url: URL.createObjectURL(file)
      }));
      
      const updatedAttachments = [...attachments, ...newAttachments];
      setAttachments(updatedAttachments);
      setFormData(prev => ({
        ...prev,
        attachments: updatedAttachments
      }));
    }
  };

  const handleRemoveAttachment = (attachmentId: number) => {
    const updatedAttachments = attachments.filter((att: any) => att.id !== attachmentId);
    setAttachments(updatedAttachments);
    setFormData(prev => ({
      ...prev,
      attachments: updatedAttachments
    }));
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const getDueDateStatus = (dueDate: string) => {
    const now = new Date();
    const due = new Date(dueDate);
    const diffHours = (due.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    if (diffHours < 0) return 'overdue';
    if (diffHours < 24) return 'due-soon';
    if (diffHours < 72) return 'due-this-week';
    return 'due-later';
  };

  const getDueDateText = (dueDate: string) => {
    const now = new Date();
    const due = new Date(dueDate);
    const diffHours = (due.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    if (diffHours < 0) {
      const overdueDays = Math.floor(Math.abs(diffHours) / 24);
      return overdueDays === 0 ? 'Venceu hoje' : `Venceu há ${overdueDays} dia${overdueDays > 1 ? 's' : ''}`;
    }
    
    if (diffHours < 1) {
      const minutes = Math.floor(diffHours * 60);
      return `Vence em ${minutes} minuto${minutes !== 1 ? 's' : ''}`;
    }
    
    if (diffHours < 24) {
      const hours = Math.floor(diffHours);
      return `Vence em ${hours} hora${hours !== 1 ? 's' : ''}`;
    }
    
    const days = Math.floor(diffHours / 24);
    return `Vence em ${days} dia${days !== 1 ? 's' : ''}`;
  };

  const handleAssigneeChange = (userId: string) => {
    const newAssignees = formData.assignees.includes(userId)
      ? formData.assignees.filter(id => id !== userId)
      : [...formData.assignees, userId];
    handleInputChange('assignees', newAssignees);
  };

  const handleAddLabel = () => {
    if (!newLabelName.trim()) return;

    const existingLabel = formData.labels.find(l => {
      const labelName = typeof l === 'string' ? l : (l as any).name;
      return labelName === newLabelName;
    });
    if (!existingLabel) {
      const newLabel = { name: newLabelName, color: newLabelColor };
      const newLabels = [...formData.labels, newLabel];
      handleInputChange('labels', newLabels);
      setNewLabelName('');
      setNewLabelColor('green');
    }
  };

  const handleRemoveLabel = (labelToRemove: string) => {
    const newLabels = formData.labels.filter(label => {
      const labelName = typeof label === 'string' ? label : (label as any).name;
      return labelName !== labelToRemove;
    });
    handleInputChange('labels', newLabels);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return '#ff4757';
      case 'medium': return '#ffa502';
      case 'low': return '#2ed573';
      default: return '#747d8c';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'bug': return '🐛';
      case 'feature': return '✨';
      case 'improvement': return '🔧';
      case 'research': return '🔍';
      default: return '📋';
    }
  };

  return (
    <div className="kanban-modal-overlay" onClick={onClose}>
      <div className="kanban-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="kanban-modal-header">
          <div className="kanban-modal-title">
            <span className="kanban-modal-icon">{getTypeIcon(formData.type)}</span>
            <h2>{isEditing ? 'Editar Cartão' : 'Novo Cartão'}</h2>
          </div>
          <button className="kanban-modal-close" onClick={onClose}>×</button>
        </div>
        
        <div className="kanban-modal-tabs">
          <button 
            className={`kanban-tab ${activeTab === 'details' ? 'active' : ''}`}
            onClick={() => setActiveTab('details')}
          >
            Detalhes
          </button>
          <button 
            className={`kanban-tab ${activeTab === 'activity' ? 'active' : ''}`}
            onClick={() => setActiveTab('activity')}
          >
            Atividade
          </button>
        </div>
        
        {activeTab === 'details' && (
          <form onSubmit={handleSubmit} className="kanban-modal-form">
            <div className="kanban-form-group">
              <label>Título</label>
              <input
                type="text"
                value={formData.title}
                onChange={(e) => handleInputChange('title', e.target.value)}
                placeholder="Digite o título do cartão..."
                required
              />
            </div>
            
            <div className="kanban-form-group">
              <label>Descrição</label>
              <textarea
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                placeholder="Adicione uma descrição mais detalhada..."
                rows={4}
              />
            </div>
            
            <div className="kanban-form-group">
              <label>📅 Data de Vencimento</label>
              <div className="kanban-due-date-section">
                <input
                  type="datetime-local"
                  value={formData.dueDate || ''}
                  onChange={(e) => handleInputChange('dueDate', e.target.value)}
                  className="kanban-due-date-input"
                />
                {formData.dueDate && (
                  <button
                    type="button"
                    onClick={() => handleInputChange('dueDate', '')}
                    className="kanban-clear-date"
                  >
                    ✕
                  </button>
                )}
              </div>
              {formData.dueDate && (
                <div className="kanban-due-date-preview">
                  <span className={`kanban-due-status ${getDueDateStatus(formData.dueDate)}`}>
                    {getDueDateText(formData.dueDate)}
                  </span>
                </div>
              )}
            </div>
            
            <div className="kanban-form-row">
              <div className="kanban-form-group">
                <label>Prioridade</label>
                <select
                  value={formData.priority}
                  onChange={(e) => handleInputChange('priority', e.target.value)}
                  style={{ borderLeft: `4px solid ${getPriorityColor(formData.priority)}` }}
                >
                  <option value="low">🟢 Baixa</option>
                  <option value="medium">🟡 Média</option>
                  <option value="high">🔴 Alta</option>
                </select>
              </div>
              
              <div className="kanban-form-group">
                <label>Tipo</label>
                <select
                  value={formData.type}
                  onChange={(e) => handleInputChange('type', e.target.value)}
                >
                  <option value="task">📋 Tarefa</option>
                  <option value="bug">🐛 Bug</option>
                  <option value="feature">✨ Feature</option>
                  <option value="improvement">🔧 Melhoria</option>
                  <option value="research">🔍 Pesquisa</option>
                </select>
              </div>
            </div>
            
            <div className="kanban-form-group">
              <label>Data de Vencimento</label>
              <input
                type="date"
                value={formData.dueDate}
                onChange={(e) => handleInputChange('dueDate', e.target.value)}
              />
            </div>
            <div className="kanban-form-group">
              <label>Responsáveis</label>
              <div className="kanban-assignees-grid">
                {users.map((user) => (
                  <div key={user.id} className="kanban-assignee-item">
                    <input
                      type="checkbox"
                      id={`user-${user.id}`}
                      checked={formData.assignees.includes(user.id)}
                      onChange={() => handleAssigneeChange(user.id)}
                    />
                    <label htmlFor={`user-${user.id}`} className="kanban-assignee-label">
                      <div className="kanban-assignee-avatar">
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                      <span>{user.name}</span>
                    </label>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="kanban-form-group">
              <label>Etiquetas</label>
              <div className="kanban-labels-current">
                 {formData.labels.map((label, index) => {
                   const labelName = typeof label === 'string' ? label : (label as any).name || label;
                   const labelColor = typeof label === 'object' && (label as any).color ? (label as any).color : 'blue';
                   return (
                     <div key={index} className={`kanban-label-tag kanban-label-${labelColor}`}>
                       <span>{labelName}</span>
                       <button
                         type="button"
                         className="kanban-label-remove"
                         onClick={() => handleRemoveLabel(labelName)}
                       >
                         ×
                       </button>
                     </div>
                   );
                 })}
              </div>
              <div className="kanban-add-label">
                <input
                  type="text"
                  placeholder="Nome da etiqueta"
                  value={newLabelName}
                  onChange={(e) => setNewLabelName(e.target.value)}
                />
                <div className="kanban-color-picker">
                  <div className="kanban-color-options">
                    {[
                      { value: 'green', name: 'Verde', color: '#61bd4f' },
                      { value: 'yellow', name: 'Amarelo', color: '#f2d600' },
                      { value: 'orange', name: 'Laranja', color: '#ff9f1a' },
                      { value: 'red', name: 'Vermelho', color: '#eb5a46' },
                      { value: 'purple', name: 'Roxo', color: '#c377e0' },
                      { value: 'blue', name: 'Azul', color: '#0079bf' },
                      { value: 'sky', name: 'Azul Claro', color: '#00c2e0' },
                      { value: 'lime', name: 'Lima', color: '#51e898' },
                      { value: 'pink', name: 'Rosa', color: '#ff78cb' },
                      { value: 'black', name: 'Preto', color: '#344563' },
                      { value: 'gray', name: 'Cinza', color: '#b3bac5' }
                    ].map(color => (
                      <div
                        key={color.value}
                        className={`kanban-color-option ${newLabelColor === color.value ? 'selected' : ''}`}
                        style={{ backgroundColor: color.color }}
                        onClick={() => setNewLabelColor(color.value)}
                        title={color.name}
                      />
                    ))}
                  </div>
                </div>
                <button type="button" onClick={handleAddLabel}>
                  Adicionar Etiqueta
                </button>
              </div>
            </div>
            <div className="kanban-modal-footer">
              {isEditing && onDelete && (
                <button
                  type="button"
                  className="kanban-delete-btn"
                  onClick={() => onDelete()}
                >
                  🗑️ Excluir
                </button>
              )}
              <div className="kanban-modal-actions">
                <button
                  type="button"
                  className="kanban-cancel-btn"
                  onClick={onClose}
                >
                  Cancelar
                </button>
                <button type="submit" className="kanban-save-btn">
                  {isEditing ? '💾 Salvar' : '➕ Criar'}
                </button>
              </div>
            </div>
          </form>
        )}
        
        {activeTab === 'activity' && (
          <div className="kanban-modal-activity">
            <div className="kanban-activity-section">
              <h4>📎 Anexos</h4>
              
              {/* Upload de arquivos */}
              <div className="kanban-attachments-upload">
                <input
                  type="file"
                  id="file-upload"
                  multiple
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                />
                <label htmlFor="file-upload" className="kanban-upload-button">
                  📎 Adicionar Anexo
                </label>
              </div>

              {/* Lista de anexos */}
              {attachments.length > 0 && (
                <div className="kanban-attachments-list">
                  {attachments.map((attachment: any) => (
                    <div key={attachment.id} className="kanban-attachment-item">
                      <div className="kanban-attachment-icon">
                        {attachment.type?.startsWith('image/') ? '🖼️' : '📄'}
                      </div>
                      <div className="kanban-attachment-info">
                        <div className="kanban-attachment-name">{attachment.name}</div>
                        <div className="kanban-attachment-meta">
                          {formatFileSize(attachment.size)} • {new Date(attachment.uploadedAt).toLocaleDateString('pt-BR')}
                        </div>
                      </div>
                      <div className="kanban-attachment-actions">
                        {attachment.type?.startsWith('image/') && (
                          <button 
                            className="kanban-attachment-preview"
                            onClick={() => window.open(attachment.url, '_blank')}
                          >
                            👁️
                          </button>
                        )}
                        <button 
                          className="kanban-attachment-download"
                          onClick={() => {
                            const a = document.createElement('a');
                            a.href = attachment.url;
                            a.download = attachment.name;
                            a.click();
                          }}
                        >
                          ⬇️
                        </button>
                        <button 
                          className="kanban-attachment-remove"
                          onClick={() => handleRemoveAttachment(attachment.id)}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="kanban-activity-section">
              <h4>💬 Atividade</h4>
              
              {/* Adicionar comentário */}
              <div className="kanban-add-comment">
                <div className="kanban-comment-avatar">
                  <div className="kanban-user-avatar">U</div>
                </div>
                <div className="kanban-comment-input">
                  <textarea 
                    placeholder="Escrever um comentário..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    rows={3}
                  />
                  <div className="kanban-comment-actions">
                    <button 
                      type="button" 
                      className="kanban-comment-save"
                      onClick={handleAddComment}
                      disabled={!newComment.trim()}
                    >
                      Salvar
                    </button>
                  </div>
                </div>
              </div>

              {/* Lista de comentários */}
               <div className="kanban-comments">
                 {comments.length === 0 ? (
                   <div className="kanban-no-comments">
                     <p>Seja o primeiro a comentar!</p>
                   </div>
                 ) : (
                   comments.map((comment: any, index: number) => (
                     <div key={index} className="kanban-comment">
                       <div className="kanban-comment-avatar">
                         <div className="kanban-user-avatar">
                           {comment.author ? comment.author.charAt(0).toUpperCase() : 'U'}
                         </div>
                       </div>
                       <div className="kanban-comment-content">
                         <div className="kanban-comment-header">
                           <span className="kanban-comment-author">
                             {comment.author || 'Usuário'}
                           </span>
                           <span className="kanban-comment-date">
                             {new Date(comment.createdAt).toLocaleString('pt-BR')}
                           </span>
                         </div>
                         <div className="kanban-comment-text">
                           {comment.content || comment.text}
                         </div>
                       </div>
                     </div>
                   ))
                 )}
               </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CardModal;