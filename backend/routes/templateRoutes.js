const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const Configuracao = require('../models/Configuracao');

// Aplicar autenticação em todas as rotas
router.use(authenticateToken);

// GET /api/templates/disparo - Listar templates de disparo
router.get('/disparo', async (req, res) => {
  try {
    const templates = await Configuracao.find({
      categoria: 'template_disparo'
    }).sort({ criadoEm: -1 });

    const templatesFormatados = templates.map(template => ({
      id: template._id,
      nome: template.valor.nome,
      tipo: template.valor.tipo,
      assunto: template.valor.assunto,
      conteudo: template.valor.conteudo,
      variaveis: template.valor.variaveis || [],
      ativo: template.valor.ativo !== false
    }));

    res.json(templatesFormatados);
  } catch (error) {
    console.error('Erro ao listar templates:', error);
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      message: 'Não foi possível listar os templates'
    });
  }
});

// GET /api/templates/disparo/:id - Obter template específico
router.get('/disparo/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const template = await Configuracao.findById(id);
    
    if (!template || template.categoria !== 'template_disparo') {
      return res.status(404).json({ 
        error: 'Template não encontrado'
      });
    }

    const templateFormatado = {
      id: template._id,
      nome: template.valor.nome,
      tipo: template.valor.tipo,
      assunto: template.valor.assunto,
      conteudo: template.valor.conteudo,
      variaveis: template.valor.variaveis || [],
      ativo: template.valor.ativo !== false
    };

    res.json(templateFormatado);
  } catch (error) {
    console.error('Erro ao obter template:', error);
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      message: 'Não foi possível obter o template'
    });
  }
});

// POST /api/templates/disparo - Criar novo template
router.post('/disparo', async (req, res) => {
  try {
    const { nome, tipo, assunto, conteudo, variaveis, ativo } = req.body;

    // Validações
    if (!nome || !tipo || !conteudo) {
      return res.status(400).json({
        error: 'Dados obrigatórios não fornecidos',
        message: 'Nome, tipo e conteúdo são obrigatórios'
      });
    }

    // Verificar se já existe template com o mesmo nome
    const templateExistente = await Configuracao.findOne({
      categoria: 'template_disparo',
      'valor.nome': nome
    });

    if (templateExistente) {
      return res.status(400).json({
        error: 'Template já existe',
        message: 'Já existe um template com este nome'
      });
    }

    // Extrair variáveis do conteúdo automaticamente
    const variaveisExtraidas = extrairVariaveis(conteudo);
    const todasVariaveis = [...new Set([...(variaveis || []), ...variaveisExtraidas])];

    const novoTemplate = new Configuracao({
      chave: `template_disparo_${Date.now()}`,
      categoria: 'template_disparo',
      tipo: 'object',
      valor: {
        nome,
        tipo,
        assunto: assunto || '',
        conteudo,
        variaveis: todasVariaveis,
        ativo: ativo !== false
      },
      descricao: `Template de ${tipo} - ${nome}`
    });

    await novoTemplate.save();

    const templateFormatado = {
      id: novoTemplate._id,
      nome: novoTemplate.valor.nome,
      tipo: novoTemplate.valor.tipo,
      assunto: novoTemplate.valor.assunto,
      conteudo: novoTemplate.valor.conteudo,
      variaveis: novoTemplate.valor.variaveis,
      ativo: novoTemplate.valor.ativo
    };

    res.status(201).json({
      message: 'Template criado com sucesso',
      template: templateFormatado
    });
  } catch (error) {
    console.error('Erro ao criar template:', error);
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      message: 'Não foi possível criar o template'
    });
  }
});

// PUT /api/templates/disparo/:id - Atualizar template
router.put('/disparo/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { nome, tipo, assunto, conteudo, variaveis, ativo } = req.body;

    // Validações
    if (!nome || !tipo || !conteudo) {
      return res.status(400).json({
        error: 'Dados obrigatórios não fornecidos',
        message: 'Nome, tipo e conteúdo são obrigatórios'
      });
    }

    const template = await Configuracao.findById(id);
    
    if (!template || template.categoria !== 'template_disparo') {
      return res.status(404).json({ 
        error: 'Template não encontrado'
      });
    }

    // Verificar se já existe outro template com o mesmo nome
    const templateExistente = await Configuracao.findOne({
      _id: { $ne: id },
      categoria: 'template_disparo',
      'valor.nome': nome
    });

    if (templateExistente) {
      return res.status(400).json({
        error: 'Template já existe',
        message: 'Já existe outro template com este nome'
      });
    }

    // Extrair variáveis do conteúdo automaticamente
    const variaveisExtraidas = extrairVariaveis(conteudo);
    const todasVariaveis = [...new Set([...(variaveis || []), ...variaveisExtraidas])];

    template.valor = {
      nome,
      tipo,
      assunto: assunto || '',
      conteudo,
      variaveis: todasVariaveis,
      ativo: ativo !== false
    };
    template.descricao = `Template de ${tipo} - ${nome}`;

    await template.save();

    const templateFormatado = {
      id: template._id,
      nome: template.valor.nome,
      tipo: template.valor.tipo,
      assunto: template.valor.assunto,
      conteudo: template.valor.conteudo,
      variaveis: template.valor.variaveis,
      ativo: template.valor.ativo
    };

    res.json({
      message: 'Template atualizado com sucesso',
      template: templateFormatado
    });
  } catch (error) {
    console.error('Erro ao atualizar template:', error);
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      message: 'Não foi possível atualizar o template'
    });
  }
});

// DELETE /api/templates/disparo/:id - Excluir template
router.delete('/disparo/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const template = await Configuracao.findById(id);
    
    if (!template || template.categoria !== 'template_disparo') {
      return res.status(404).json({ 
        error: 'Template não encontrado'
      });
    }

    await Configuracao.findByIdAndDelete(id);

    res.json({
      message: 'Template excluído com sucesso'
    });
  } catch (error) {
    console.error('Erro ao excluir template:', error);
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      message: 'Não foi possível excluir o template'
    });
  }
});

// Função auxiliar para extrair variáveis do conteúdo
function extrairVariaveis(conteudo) {
  const regex = /\{\{([^}]+)\}\}/g;
  const variaveis = [];
  let match;
  
  while ((match = regex.exec(conteudo)) !== null) {
    const variavel = match[1].trim();
    if (!variaveis.includes(variavel)) {
      variaveis.push(variavel);
    }
  }
  
  return variaveis;
}

module.exports = router;