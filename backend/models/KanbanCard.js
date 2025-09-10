const mongoose = require('mongoose');

const kanbanCardSchema = new mongoose.Schema(
  {
    list: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'KanbanList',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Título do cartão é obrigatório'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    position: {
      type: Number,
      required: true,
    },
    dueDate: Date,
    assignees: [
      {
        type: String, // Mudando para String para aceitar nomes diretamente
        trim: true,
      },
    ],
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    type: {
      type: String,
      enum: ['task', 'bug', 'feature', 'improvement'],
      default: 'task',
    },
    labels: [
      {
        name: {
          type: String,
          required: true,
          trim: true,
        },
        color: {
          type: String,
          required: true,
          enum: ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'gray'],
        },
      },
    ],
    archived: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true, collection: 'crm_kanban_cards' }
);

module.exports = mongoose.model('KanbanCard', kanbanCardSchema);