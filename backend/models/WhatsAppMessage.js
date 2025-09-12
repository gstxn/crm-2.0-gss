const mongoose = require('mongoose');

const whatsappMessageSchema = new mongoose.Schema({
  // Identificação da mensagem
  messageId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  
  // Informações do contato
  from: {
    type: String,
    required: true,
    index: true
  },
  
  fromName: {
    type: String,
    default: ''
  },
  
  // Conteúdo da mensagem
  body: {
    type: String,
    required: true
  },
  
  // Tipo de mensagem
  type: {
    type: String,
    enum: ['chat', 'image', 'video', 'audio', 'document', 'sticker', 'location', 'contact', 'ptt', 'e2e_notification'],
    default: 'chat'
  },
  
  // Direção da mensagem
  direction: {
    type: String,
    enum: ['incoming', 'outgoing'],
    required: true,
    index: true
  },
  
  // Status da mensagem
  status: {
    type: String,
    enum: ['received', 'read', 'replied', 'ignored'],
    default: 'received',
    index: true
  },
  
  // Informações de mídia (se aplicável)
  media: {
    hasMedia: {
      type: Boolean,
      default: false
    },
    mediaType: String,
    mediaUrl: String,
    mediaSize: Number,
    mediaFilename: String
  },
  
  // Relacionamento com contato do CRM
  contactId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MedicoDisparo',
    index: true
  },
  
  // ID do disparo relacionado (se for resposta a um disparo)
  disparoId: {
    type: String,
    index: true
  },
  
  // Mensagem original que gerou esta resposta
  replyToMessageId: {
    type: String,
    index: true
  },
  
  // Informações do chat/conversa
  chatId: {
    type: String,
    required: true,
    index: true
  },
  
  isGroup: {
    type: Boolean,
    default: false
  },
  
  // Timestamp da mensagem no WhatsApp
  timestamp: {
    type: Date,
    required: true,
    index: true
  },
  
  // Informações de processamento
  processed: {
    type: Boolean,
    default: false,
    index: true
  },
  
  processedAt: {
    type: Date
  },
  
  // Tags para categorização
  tags: [{
    type: String,
    index: true
  }],
  
  // Notas adicionais
  notes: {
    type: String,
    default: ''
  },
  
  // Informações de localização (se aplicável)
  location: {
    latitude: Number,
    longitude: Number,
    description: String
  },
  
  // Metadados adicionais
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Índices compostos para consultas otimizadas
whatsappMessageSchema.index({ from: 1, timestamp: -1 });
whatsappMessageSchema.index({ chatId: 1, timestamp: -1 });
whatsappMessageSchema.index({ direction: 1, status: 1, timestamp: -1 });
whatsappMessageSchema.index({ disparoId: 1, direction: 1 });
whatsappMessageSchema.index({ contactId: 1, timestamp: -1 });

// Virtual para obter contato relacionado
whatsappMessageSchema.virtual('contact', {
  ref: 'MedicoDisparo',
  localField: 'contactId',
  foreignField: '_id',
  justOne: true
});

// Método para marcar como lida
whatsappMessageSchema.methods.markAsRead = function() {
  this.status = 'read';
  this.processedAt = new Date();
  return this.save();
};

// Método para marcar como respondida
whatsappMessageSchema.methods.markAsReplied = function() {
  this.status = 'replied';
  this.processedAt = new Date();
  return this.save();
};

// Método para adicionar tag
whatsappMessageSchema.methods.addTag = function(tag) {
  if (!this.tags.includes(tag)) {
    this.tags.push(tag);
    return this.save();
  }
  return Promise.resolve(this);
};

// Método para remover tag
whatsappMessageSchema.methods.removeTag = function(tag) {
  this.tags = this.tags.filter(t => t !== tag);
  return this.save();
};

// Método estático para buscar conversas
whatsappMessageSchema.statics.getConversation = function(chatId, limit = 50) {
  return this.find({ chatId })
    .sort({ timestamp: -1 })
    .limit(limit)
    .populate('contact', 'nome telefone especialidade cidade')
    .exec();
};

// Método estático para buscar mensagens não processadas
whatsappMessageSchema.statics.getUnprocessedMessages = function() {
  return this.find({ 
    direction: 'incoming',
    processed: false 
  })
  .sort({ timestamp: 1 })
  .populate('contact', 'nome telefone especialidade cidade')
  .exec();
};

// Método estático para estatísticas de mensagens
whatsappMessageSchema.statics.getMessageStats = function(startDate, endDate) {
  const matchStage = {
    timestamp: {
      $gte: startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 dias atrás por padrão
      $lte: endDate || new Date()
    }
  };

  return this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: {
          direction: '$direction',
          status: '$status',
          date: {
            $dateToString: {
              format: '%Y-%m-%d',
              date: '$timestamp'
            }
          }
        },
        count: { $sum: 1 }
      }
    },
    {
      $group: {
        _id: '$_id.date',
        incoming: {
          $sum: {
            $cond: [{ $eq: ['$_id.direction', 'incoming'] }, '$count', 0]
          }
        },
        outgoing: {
          $sum: {
            $cond: [{ $eq: ['$_id.direction', 'outgoing'] }, '$count', 0]
          }
        },
        replied: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$_id.direction', 'incoming'] },
                  { $eq: ['$_id.status', 'replied'] }
                ]
              },
              '$count',
              0
            ]
          }
        }
      }
    },
    { $sort: { _id: 1 } }
  ]);
};

// Middleware para atualizar processedAt quando processed muda para true
whatsappMessageSchema.pre('save', function(next) {
  if (this.isModified('processed') && this.processed && !this.processedAt) {
    this.processedAt = new Date();
  }
  next();
});

module.exports = mongoose.model('WhatsAppMessage', whatsappMessageSchema);