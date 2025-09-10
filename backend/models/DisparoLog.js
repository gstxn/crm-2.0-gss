const mongoose = require('mongoose');

const disparoLogSchema = new mongoose.Schema({
  // Identificação do disparo
  disparoId: {
    type: String,
    required: true,
    index: true
  },
  
  // Informações do contato
  medicoId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MedicoDisparo',
    required: true,
    index: true
  },
  
  telefone: {
    type: String,
    required: true,
    index: true
  },
  
  nome: {
    type: String,
    required: true
  },
  
  // Informações da mensagem
  templateId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Template'
  },
  
  templateNome: {
    type: String
  },
  
  mensagem: {
    type: String,
    required: true
  },
  
  mensagemPersonalizada: {
    type: String
  },
  
  // Status do envio
  status: {
    type: String,
    enum: ['pendente', 'enviando', 'enviado', 'entregue', 'lido', 'falha', 'bloqueado'],
    default: 'pendente',
    index: true
  },
  
  // Informações do WhatsApp
  whatsappMessageId: {
    type: String,
    index: true
  },
  
  chatId: {
    type: String
  },
  
  // Timestamps
  dataEnvio: {
    type: Date,
    index: true
  },
  
  dataEntrega: {
    type: Date
  },
  
  dataLeitura: {
    type: Date
  },
  
  // Informações de erro
  erro: {
    codigo: String,
    mensagem: String,
    detalhes: mongoose.Schema.Types.Mixed
  },
  
  // Tentativas de reenvio
  tentativas: {
    type: Number,
    default: 0
  },
  
  maxTentativas: {
    type: Number,
    default: 3
  },
  
  // Resposta do contato
  temResposta: {
    type: Boolean,
    default: false,
    index: true
  },
  
  dataResposta: {
    type: Date
  },
  
  ultimaResposta: {
    type: String
  },
  
  totalRespostas: {
    type: Number,
    default: 0
  },
  
  // Metadados
  origem: {
    type: String,
    enum: ['manual', 'bulk', 'automatico', 'api'],
    default: 'manual'
  },
  
  usuarioId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  
  // Informações de localização (se disponível)
  localizacao: {
    cidade: String,
    estado: String,
    pais: String
  },
  
  // Tags e categorização
  tags: [{
    type: String,
    index: true
  }],
  
  categoria: {
    type: String,
    index: true
  },
  
  // Informações de performance
  tempoResposta: {
    type: Number // em segundos
  },
  
  // Custo (se aplicável)
  custo: {
    type: Number,
    default: 0
  },
  
  // Observações
  observacoes: {
    type: String
  }
}, {
  timestamps: true,
  collection: 'disparo_logs'
});

// Índices compostos para consultas otimizadas
disparoLogSchema.index({ disparoId: 1, status: 1 });
disparoLogSchema.index({ medicoId: 1, dataEnvio: -1 });
disparoLogSchema.index({ telefone: 1, dataEnvio: -1 });
disparoLogSchema.index({ status: 1, dataEnvio: -1 });
disparoLogSchema.index({ temResposta: 1, dataEnvio: -1 });
disparoLogSchema.index({ createdAt: -1 });
disparoLogSchema.index({ origem: 1, status: 1, createdAt: -1 });

// Métodos de instância
disparoLogSchema.methods.marcarComoEnviado = function(whatsappMessageId, chatId) {
  this.status = 'enviado';
  this.whatsappMessageId = whatsappMessageId;
  this.chatId = chatId;
  this.dataEnvio = new Date();
  return this.save();
};

disparoLogSchema.methods.marcarComoEntregue = function() {
  this.status = 'entregue';
  this.dataEntrega = new Date();
  return this.save();
};

disparoLogSchema.methods.marcarComoLido = function() {
  this.status = 'lido';
  this.dataLeitura = new Date();
  return this.save();
};

disparoLogSchema.methods.marcarComoFalha = function(erro) {
  this.status = 'falha';
  this.erro = erro;
  this.tentativas += 1;
  return this.save();
};

disparoLogSchema.methods.adicionarResposta = function(mensagem) {
  this.temResposta = true;
  this.dataResposta = new Date();
  this.ultimaResposta = mensagem;
  this.totalRespostas += 1;
  
  if (!this.dataResposta) {
    this.tempoResposta = Math.floor((new Date() - this.dataEnvio) / 1000);
  }
  
  return this.save();
};

// Métodos estáticos
disparoLogSchema.statics.criarLog = function(dados) {
  return new this({
    disparoId: dados.disparoId,
    medicoId: dados.medicoId,
    telefone: dados.telefone,
    nome: dados.nome,
    templateId: dados.templateId,
    templateNome: dados.templateNome,
    mensagem: dados.mensagem,
    mensagemPersonalizada: dados.mensagemPersonalizada,
    origem: dados.origem || 'manual',
    usuarioId: dados.usuarioId,
    localizacao: dados.localizacao,
    tags: dados.tags || [],
    categoria: dados.categoria
  });
};

disparoLogSchema.statics.obterEstatisticas = function(filtros = {}) {
  const pipeline = [
    { $match: filtros },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        enviados: {
          $sum: {
            $cond: [{ $in: ['$status', ['enviado', 'entregue', 'lido']] }, 1, 0]
          }
        },
        entregues: {
          $sum: {
            $cond: [{ $in: ['$status', ['entregue', 'lido']] }, 1, 0]
          }
        },
        lidos: {
          $sum: {
            $cond: [{ $eq: ['$status', 'lido'] }, 1, 0]
          }
        },
        falhas: {
          $sum: {
            $cond: [{ $eq: ['$status', 'falha'] }, 1, 0]
          }
        },
        comResposta: {
          $sum: {
            $cond: ['$temResposta', 1, 0]
          }
        },
        totalRespostas: { $sum: '$totalRespostas' },
        custoTotal: { $sum: '$custo' },
        tempoMedioResposta: { $avg: '$tempoResposta' }
      }
    }
  ];
  
  return this.aggregate(pipeline);
};

disparoLogSchema.statics.obterEstatisticasPorPeriodo = function(dataInicio, dataFim, agrupamento = 'day') {
  const formatoData = {
    day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
    week: { $dateToString: { format: '%Y-%U', date: '$createdAt' } },
    month: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }
  };
  
  const pipeline = [
    {
      $match: {
        createdAt: {
          $gte: new Date(dataInicio),
          $lte: new Date(dataFim)
        }
      }
    },
    {
      $group: {
        _id: formatoData[agrupamento],
        total: { $sum: 1 },
        enviados: {
          $sum: {
            $cond: [{ $in: ['$status', ['enviado', 'entregue', 'lido']] }, 1, 0]
          }
        },
        falhas: {
          $sum: {
            $cond: [{ $eq: ['$status', 'falha'] }, 1, 0]
          }
        },
        comResposta: {
          $sum: {
            $cond: ['$temResposta', 1, 0]
          }
        }
      }
    },
    { $sort: { _id: 1 } }
  ];
  
  return this.aggregate(pipeline);
};

disparoLogSchema.statics.obterTopRespostas = function(limite = 10) {
  const pipeline = [
    { $match: { temResposta: true } },
    {
      $group: {
        _id: '$telefone',
        nome: { $first: '$nome' },
        totalRespostas: { $sum: '$totalRespostas' },
        ultimaResposta: { $first: '$ultimaResposta' },
        dataUltimaResposta: { $max: '$dataResposta' }
      }
    },
    { $sort: { totalRespostas: -1 } },
    { $limit: limite }
  ];
  
  return this.aggregate(pipeline);
};

module.exports = mongoose.model('DisparoLog', disparoLogSchema);