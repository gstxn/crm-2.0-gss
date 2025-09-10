const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const Configuracao = require('../models/Configuracao');

// Aplicar autenticação em todas as rotas
router.use(authenticateToken);

// GET /api/configuracoes/disparo - Obter configurações de disparo
router.get('/disparo', async (req, res) => {
  try {
    const configuracao = await Configuracao.findOne({
      chave: 'configuracao_disparo'
    });

    if (!configuracao) {
      // Retornar configurações padrão se não existir
      const configPadrao = {
        horario_inicio: '08:00',
        horario_fim: '18:00',
        intervalo_envio: 30,
        max_envios_dia: 1000,
        dias_semana: ['segunda', 'terca', 'quarta', 'quinta', 'sexta'],
        ativo: true,
        canal_preferido: 'whatsapp'
      };
      
      return res.json(configPadrao);
    }

    res.json(configuracao.valor);
  } catch (error) {
    console.error('Erro ao obter configurações de disparo:', error);
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      message: 'Não foi possível obter as configurações de disparo'
    });
  }
});

// POST /api/configuracoes/disparo - Salvar configurações de disparo
router.post('/disparo', async (req, res) => {
  try {
    const {
      horario_inicio,
      horario_fim,
      intervalo_envio,
      max_envios_dia,
      dias_semana,
      ativo,
      canal_preferido
    } = req.body;

    // Validações
    if (!horario_inicio || !horario_fim) {
      return res.status(400).json({
        error: 'Dados obrigatórios não fornecidos',
        message: 'Horário de início e fim são obrigatórios'
      });
    }

    if (intervalo_envio < 1 || intervalo_envio > 3600) {
      return res.status(400).json({
        error: 'Intervalo inválido',
        message: 'Intervalo deve estar entre 1 e 3600 segundos'
      });
    }

    if (max_envios_dia < 1 || max_envios_dia > 10000) {
      return res.status(400).json({
        error: 'Máximo de envios inválido',
        message: 'Máximo de envios deve estar entre 1 e 10000'
      });
    }

    const diasValidos = ['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'domingo'];
    if (!Array.isArray(dias_semana) || !dias_semana.every(dia => diasValidos.includes(dia))) {
      return res.status(400).json({
        error: 'Dias da semana inválidos',
        message: 'Dias da semana devem ser um array com valores válidos'
      });
    }

    const canaisValidos = ['whatsapp', 'email', 'sms'];
    if (!canaisValidos.includes(canal_preferido)) {
      return res.status(400).json({
        error: 'Canal preferido inválido',
        message: 'Canal preferido deve ser whatsapp, email ou sms'
      });
    }

    const novasConfiguracoes = {
      horario_inicio,
      horario_fim,
      intervalo_envio: parseInt(intervalo_envio),
      max_envios_dia: parseInt(max_envios_dia),
      dias_semana,
      ativo: Boolean(ativo),
      canal_preferido,
      atualizado_em: new Date()
    };

    // Verificar se já existe configuração
    let configuracao = await Configuracao.findOne({
      chave: 'configuracao_disparo'
    });

    if (configuracao) {
      // Atualizar configuração existente
      configuracao.valor = novasConfiguracoes;
      await configuracao.save();
    } else {
      // Criar nova configuração
      configuracao = new Configuracao({
        chave: 'configuracao_disparo',
        categoria: 'disparo',
        tipo: 'object',
        valor: novasConfiguracoes,
        descricao: 'Configurações gerais de disparo de mensagens'
      });
      await configuracao.save();
    }

    res.json({
      message: 'Configurações salvas com sucesso',
      configuracoes: configuracao.valor
    });
  } catch (error) {
    console.error('Erro ao salvar configurações de disparo:', error);
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      message: 'Não foi possível salvar as configurações de disparo'
    });
  }
});

// GET /api/configuracoes/disparo/status - Obter status atual do sistema de disparo
router.get('/disparo/status', async (req, res) => {
  try {
    const configuracao = await Configuracao.findOne({
      chave: 'configuracao_disparo'
    });

    if (!configuracao) {
      return res.json({
        ativo: false,
        configurado: false,
        message: 'Sistema de disparo não configurado'
      });
    }

    const agora = new Date();
    const horaAtual = agora.toTimeString().slice(0, 5);
    const diaAtual = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'][agora.getDay()];

    const config = configuracao.valor;
    const dentroHorario = horaAtual >= config.horario_inicio && horaAtual <= config.horario_fim;
    const diaPermitido = config.dias_semana.includes(diaAtual);

    res.json({
      ativo: config.ativo,
      configurado: true,
      dentro_horario: dentroHorario,
      dia_permitido: diaPermitido,
      pode_enviar: config.ativo && dentroHorario && diaPermitido,
      configuracoes: {
        horario_inicio: config.horario_inicio,
        horario_fim: config.horario_fim,
        intervalo_envio: config.intervalo_envio,
        max_envios_dia: config.max_envios_dia,
        canal_preferido: config.canal_preferido
      }
    });
  } catch (error) {
    console.error('Erro ao obter status do disparo:', error);
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      message: 'Não foi possível obter o status do disparo'
    });
  }
});

// POST /api/configuracoes/disparo/toggle - Ativar/desativar sistema de disparo
router.post('/disparo/toggle', async (req, res) => {
  try {
    const { ativo } = req.body;

    let configuracao = await Configuracao.findOne({
      chave: 'configuracao_disparo'
    });

    if (!configuracao) {
      return res.status(404).json({
        error: 'Configuração não encontrada',
        message: 'Configure o sistema de disparo primeiro'
      });
    }

    configuracao.valor.ativo = Boolean(ativo);
    configuracao.valor.atualizado_em = new Date();
    await configuracao.save();

    res.json({
      message: `Sistema de disparo ${ativo ? 'ativado' : 'desativado'} com sucesso`,
      ativo: configuracao.valor.ativo
    });
  } catch (error) {
    console.error('Erro ao alterar status do disparo:', error);
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      message: 'Não foi possível alterar o status do disparo'
    });
  }
});

module.exports = router;