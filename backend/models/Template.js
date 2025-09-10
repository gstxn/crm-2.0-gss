const mongoose = require('mongoose');

const templateSchema = new mongoose.Schema({
  nome: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  tipo: {
    type: String,
    required: true,
    enum: ['whatsapp', 'email', 'sms'],
    default: 'whatsapp'
  },
  assunto: {
    type: String,
    trim: true,
    maxlength: 200,
    // Obrigatório apenas para emails
    required: function() {
      return this.tipo === 'email';
    }
  },
  conteudo: {
    type: String,
    required: true,
    maxlength: 4000
  },
  variaveis: [{
    nome: {
      type: String,
      required: true,
      trim: true
    },
    descricao: {
      type: String,
      trim: true
    },
    obrigatoria: {
      type: Boolean,
      default: false
    }
  }],
  ativo: {
    type: Boolean,
    default: true
  },
  categoria: {
    type: String,
    enum: ['promocional', 'informativo', 'lembrete', 'agendamento', 'follow-up', 'outros'],
    default: 'informativo'
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  estatisticas: {
    total_envios: {
      type: Number,
      default: 0
    },
    total_sucessos: {
      type: Number,
      default: 0
    },
    total_falhas: {
      type: Number,
      default: 0
    },
    ultima_utilizacao: {
      type: Date
    }
  },
  criado_por: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Usuario',
    required: true
  },
  atualizado_por: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Usuario'
  }
}, {
  timestamps: {
    createdAt: 'criadoEm',
    updatedAt: 'atualizadoEm'
  }
});

// Middleware para extrair variáveis automaticamente do conteúdo
templateSchema.pre('save', function(next) {
  if (this.isModified('conteudo')) {
    // Extrair variáveis do formato {{variavel}}
    const regex = /\{\{([^}]+)\}\}/g;
    const variaveisEncontradas = [];
    let match;
    
    while ((match = regex.exec(this.conteudo)) !== null) {
      const nomeVariavel = match[1].trim();
      
      // Verificar se a variável já existe
      const variavelExistente = this.variaveis.find(v => v.nome === nomeVariavel);
      
      if (!variavelExistente && !variaveisEncontradas.includes(nomeVariavel)) {
        variaveisEncontradas.push(nomeVariavel);
      }
    }
    
    // Adicionar novas variáveis encontradas
    variaveisEncontradas.forEach(nomeVariavel => {
      this.variaveis.push({
        nome: nomeVariavel,
        descricao: `Variável ${nomeVariavel}`,
        obrigatoria: true
      });
    });
    
    // Remover variáveis que não estão mais no conteúdo
    this.variaveis = this.variaveis.filter(variavel => {
      const regex = new RegExp(`\\{\\{\\s*${variavel.nome}\\s*\\}\\}`, 'g');
      return regex.test(this.conteudo);
    });
  }
  
  next();
});

// Middleware para atualizar o campo atualizado_por
templateSchema.pre('save', function(next) {
  if (this.isModified() && !this.isNew) {
    this.atualizadoEm = new Date();
  }
  next();
});

// Índices para melhor performance
templateSchema.index({ nome: 1 });
templateSchema.index({ tipo: 1 });
templateSchema.index({ categoria: 1 });
templateSchema.index({ ativo: 1 });
templateSchema.index({ tags: 1 });
templateSchema.index({ criado_por: 1 });
templateSchema.index({ criadoEm: -1 });

// Métodos do schema
templateSchema.methods.incrementarEstatisticas = function(sucesso = true) {
  this.estatisticas.total_envios += 1;
  
  if (sucesso) {
    this.estatisticas.total_sucessos += 1;
  } else {
    this.estatisticas.total_falhas += 1;
  }
  
  this.estatisticas.ultima_utilizacao = new Date();
  
  return this.save();
};

templateSchema.methods.renderizar = function(variaveis = {}) {
  let conteudoRenderizado = this.conteudo;
  let assuntoRenderizado = this.assunto;
  
  // Substituir variáveis no conteúdo
  this.variaveis.forEach(variavel => {
    const regex = new RegExp(`\\{\\{\\s*${variavel.nome}\\s*\\}\\}`, 'g');
    const valor = variaveis[variavel.nome] || '';
    
    conteudoRenderizado = conteudoRenderizado.replace(regex, valor);
    
    if (assuntoRenderizado) {
      assuntoRenderizado = assuntoRenderizado.replace(regex, valor);
    }
  });
  
  return {
    assunto: assuntoRenderizado,
    conteudo: conteudoRenderizado
  };
};

templateSchema.methods.validarVariaveis = function(variaveis = {}) {
  const variaveisObrigatorias = this.variaveis.filter(v => v.obrigatoria);
  const variaveisFaltando = [];
  
  variaveisObrigatorias.forEach(variavel => {
    if (!variaveis[variavel.nome] || variaveis[variavel.nome].toString().trim() === '') {
      variaveisFaltando.push(variavel.nome);
    }
  });
  
  return {
    valido: variaveisFaltando.length === 0,
    variaveisFaltando
  };
};

// Métodos estáticos
templateSchema.statics.buscarPorTipo = function(tipo, ativo = true) {
  const filtro = { tipo };
  if (ativo !== null) {
    filtro.ativo = ativo;
  }
  
  return this.find(filtro)
    .populate('criado_por', 'nome email')
    .populate('atualizado_por', 'nome email')
    .sort({ criadoEm: -1 });
};

templateSchema.statics.buscarPorCategoria = function(categoria, ativo = true) {
  const filtro = { categoria };
  if (ativo !== null) {
    filtro.ativo = ativo;
  }
  
  return this.find(filtro)
    .populate('criado_por', 'nome email')
    .populate('atualizado_por', 'nome email')
    .sort({ criadoEm: -1 });
};

templateSchema.statics.buscarPorTags = function(tags, ativo = true) {
  const filtro = { tags: { $in: tags } };
  if (ativo !== null) {
    filtro.ativo = ativo;
  }
  
  return this.find(filtro)
    .populate('criado_por', 'nome email')
    .populate('atualizado_por', 'nome email')
    .sort({ criadoEm: -1 });
};

module.exports = mongoose.model('Template', templateSchema);