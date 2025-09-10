const express = require('express');
const router = express.Router();
const DisparoLog = require('../models/DisparoLog');
const MedicoDisparo = require('../models/MedicoDisparo');
const WhatsAppMessage = require('../models/WhatsAppMessage');
const { authenticateToken } = require('../middleware/auth');

// Middleware de autenticação para todas as rotas
router.use(authenticateToken);

// GET /api/whatsapp-reports/dashboard - Estatísticas gerais do dashboard
router.get('/dashboard', async (req, res) => {
  try {
    const hoje = new Date();
    const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    const fimHoje = new Date(inicioHoje.getTime() + 24 * 60 * 60 * 1000);
    
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const fimMes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59);

    // Estatísticas de hoje
    const [estatisticasHoje] = await DisparoLog.obterEstatisticas({
      createdAt: { $gte: inicioHoje, $lt: fimHoje }
    });

    // Estatísticas do mês
    const [estatisticasMes] = await DisparoLog.obterEstatisticas({
      createdAt: { $gte: inicioMes, $lte: fimMes }
    });

    // Estatísticas gerais
    const [estatisticasGerais] = await DisparoLog.obterEstatisticas();

    // Últimos disparos
    const ultimosDisparos = await DisparoLog.find()
      .populate('medicoId', 'nome telefone especialidades')
      .sort({ createdAt: -1 })
      .limit(10)
      .select('disparoId telefone nome status dataEnvio temResposta erro');

    // Top contatos com mais respostas
    const topRespostas = await DisparoLog.obterTopRespostas(5);

    // Estatísticas por status
    const estatisticasPorStatus = await DisparoLog.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          porcentagem: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'disparo_logs',
          pipeline: [{ $count: 'total' }],
          as: 'total'
        }
      },
      {
        $addFields: {
          porcentagem: {
            $multiply: [
              { $divide: ['$count', { $arrayElemAt: ['$total.total', 0] }] },
              100
            ]
          }
        }
      },
      { $project: { total: 0 } }
    ]);

    res.json({
      success: true,
      data: {
        hoje: estatisticasHoje || {
          total: 0, enviados: 0, entregues: 0, lidos: 0, falhas: 0,
          comResposta: 0, totalRespostas: 0, custoTotal: 0
        },
        mes: estatisticasMes || {
          total: 0, enviados: 0, entregues: 0, lidos: 0, falhas: 0,
          comResposta: 0, totalRespostas: 0, custoTotal: 0
        },
        geral: estatisticasGerais || {
          total: 0, enviados: 0, entregues: 0, lidos: 0, falhas: 0,
          comResposta: 0, totalRespostas: 0, custoTotal: 0
        },
        ultimosDisparos,
        topRespostas,
        estatisticasPorStatus
      }
    });
  } catch (error) {
    console.error('Erro ao obter estatísticas do dashboard:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// GET /api/whatsapp-reports/logs - Listar logs com filtros e paginação
router.get('/logs', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      status,
      disparoId,
      telefone,
      dataInicio,
      dataFim,
      temResposta,
      origem,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Construir filtros
    const filtros = {};
    
    if (status) filtros.status = status;
    if (disparoId) filtros.disparoId = disparoId;
    if (telefone) filtros.telefone = new RegExp(telefone, 'i');
    if (temResposta !== undefined) filtros.temResposta = temResposta === 'true';
    if (origem) filtros.origem = origem;
    
    if (dataInicio || dataFim) {
      filtros.createdAt = {};
      if (dataInicio) filtros.createdAt.$gte = new Date(dataInicio);
      if (dataFim) filtros.createdAt.$lte = new Date(dataFim);
    }

    // Configurar ordenação
    const ordenacao = {};
    ordenacao[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Executar consulta com paginação
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [logs, total] = await Promise.all([
      DisparoLog.find(filtros)
        .populate('medicoId', 'nome telefone especialidades cidade estado')
        .populate('templateId', 'nome')
        .sort(ordenacao)
        .skip(skip)
        .limit(parseInt(limit)),
      DisparoLog.countDocuments(filtros)
    ]);

    res.json({
      success: true,
      data: {
        logs,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalItems: total,
          itemsPerPage: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Erro ao listar logs:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// GET /api/whatsapp-reports/statistics - Estatísticas detalhadas
router.get('/statistics', async (req, res) => {
  try {
    const {
      dataInicio,
      dataFim,
      agrupamento = 'day',
      filtros = {}
    } = req.query;

    let filtrosConsulta = {};
    
    // Aplicar filtros de data
    if (dataInicio || dataFim) {
      filtrosConsulta.createdAt = {};
      if (dataInicio) filtrosConsulta.createdAt.$gte = new Date(dataInicio);
      if (dataFim) filtrosConsulta.createdAt.$lte = new Date(dataFim);
    }

    // Aplicar filtros adicionais
    if (typeof filtros === 'object') {
      filtrosConsulta = { ...filtrosConsulta, ...filtros };
    }

    // Estatísticas por período
    const estatisticasPorPeriodo = dataInicio && dataFim 
      ? await DisparoLog.obterEstatisticasPorPeriodo(dataInicio, dataFim, agrupamento)
      : [];

    // Estatísticas por status
    const estatisticasPorStatus = await DisparoLog.aggregate([
      { $match: filtrosConsulta },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]);

    // Estatísticas por origem
    const estatisticasPorOrigem = await DisparoLog.aggregate([
      { $match: filtrosConsulta },
      {
        $group: {
          _id: '$origem',
          count: { $sum: 1 },
          enviados: {
            $sum: {
              $cond: [{ $in: ['$status', ['enviado', 'entregue', 'lido']] }, 1, 0]
            }
          },
          comResposta: {
            $sum: {
              $cond: ['$temResposta', 1, 0]
            }
          }
        }
      },
      { $sort: { count: -1 } }
    ]);

    // Top templates mais usados
    const topTemplates = await DisparoLog.aggregate([
      { $match: filtrosConsulta },
      { $match: { templateNome: { $exists: true, $ne: null } } },
      {
        $group: {
          _id: '$templateNome',
          count: { $sum: 1 },
          enviados: {
            $sum: {
              $cond: [{ $in: ['$status', ['enviado', 'entregue', 'lido']] }, 1, 0]
            }
          },
          comResposta: {
            $sum: {
              $cond: ['$temResposta', 1, 0]
            }
          }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Horários de maior atividade
    const atividadePorHora = await DisparoLog.aggregate([
      { $match: filtrosConsulta },
      {
        $group: {
          _id: { $hour: '$createdAt' },
          count: { $sum: 1 },
          respostas: {
            $sum: {
              $cond: ['$temResposta', 1, 0]
            }
          }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({
      success: true,
      data: {
        porPeriodo: estatisticasPorPeriodo,
        porStatus: estatisticasPorStatus,
        porOrigem: estatisticasPorOrigem,
        topTemplates,
        atividadePorHora
      }
    });
  } catch (error) {
    console.error('Erro ao obter estatísticas:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// GET /api/whatsapp-reports/export - Exportar relatório
router.get('/export', async (req, res) => {
  try {
    const {
      formato = 'csv',
      dataInicio,
      dataFim,
      status,
      origem,
      temResposta
    } = req.query;

    // Construir filtros
    const filtros = {};
    
    if (status) filtros.status = status;
    if (origem) filtros.origem = origem;
    if (temResposta !== undefined) filtros.temResposta = temResposta === 'true';
    
    if (dataInicio || dataFim) {
      filtros.createdAt = {};
      if (dataInicio) filtros.createdAt.$gte = new Date(dataInicio);
      if (dataFim) filtros.createdAt.$lte = new Date(dataFim);
    }

    // Buscar dados
    const logs = await DisparoLog.find(filtros)
      .populate('medicoId', 'nome telefone especialidades cidade estado')
      .populate('templateId', 'nome')
      .sort({ createdAt: -1 })
      .limit(10000); // Limitar para evitar sobrecarga

    if (formato === 'csv') {
      // Gerar CSV
      const csvHeaders = [
        'Data/Hora',
        'Disparo ID',
        'Nome',
        'Telefone',
        'Template',
        'Status',
        'Data Envio',
        'Tem Resposta',
        'Data Resposta',
        'Origem',
        'Erro'
      ];

      const csvRows = logs.map(log => [
        log.createdAt.toISOString(),
        log.disparoId,
        log.nome,
        log.telefone,
        log.templateNome || '',
        log.status,
        log.dataEnvio ? log.dataEnvio.toISOString() : '',
        log.temResposta ? 'Sim' : 'Não',
        log.dataResposta ? log.dataResposta.toISOString() : '',
        log.origem,
        log.erro ? log.erro.mensagem : ''
      ]);

      const csvContent = [csvHeaders, ...csvRows]
        .map(row => row.map(field => `"${field}"`).join(','))
        .join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="relatorio-whatsapp-${new Date().toISOString().split('T')[0]}.csv"`);
      res.send(csvContent);
    } else {
      // Retornar JSON
      res.json({
        success: true,
        data: logs,
        total: logs.length
      });
    }
  } catch (error) {
    console.error('Erro ao exportar relatório:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// GET /api/whatsapp-reports/conversations - Relatório de conversas
router.get('/conversations', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      telefone,
      dataInicio,
      dataFim,
      temResposta
    } = req.query;

    // Construir filtros
    const filtros = {};
    
    if (telefone) filtros.from = new RegExp(telefone, 'i');
    if (temResposta !== undefined) {
      filtros.direction = temResposta === 'true' ? 'incoming' : 'outgoing';
    }
    
    if (dataInicio || dataFim) {
      filtros.timestamp = {};
      if (dataInicio) filtros.timestamp.$gte = new Date(dataInicio);
      if (dataFim) filtros.timestamp.$lte = new Date(dataFim);
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const [mensagens, total] = await Promise.all([
      WhatsAppMessage.find(filtros)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      WhatsAppMessage.countDocuments(filtros)
    ]);

    // Agrupar por conversa
    const conversas = {};
    mensagens.forEach(msg => {
      const telefoneKey = msg.from;
      if (!conversas[telefoneKey]) {
        conversas[telefoneKey] = {
          telefone: telefoneKey,
          mensagens: [],
          totalMensagens: 0,
          ultimaMensagem: null,
          temResposta: false
        };
      }
      
      conversas[telefoneKey].mensagens.push(msg);
      conversas[telefoneKey].totalMensagens++;
      
      if (!conversas[telefoneKey].ultimaMensagem || 
          msg.timestamp > conversas[telefoneKey].ultimaMensagem.timestamp) {
        conversas[telefoneKey].ultimaMensagem = msg;
      }
      
      if (msg.direction === 'incoming') {
        conversas[telefoneKey].temResposta = true;
      }
    });

    res.json({
      success: true,
      data: {
        conversas: Object.values(conversas),
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(total / parseInt(limit)),
          totalItems: total,
          itemsPerPage: parseInt(limit)
        }
      }
    });
  } catch (error) {
    console.error('Erro ao obter conversas:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// DELETE /api/whatsapp-reports/logs/:id - Deletar log específico
router.delete('/logs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const log = await DisparoLog.findByIdAndDelete(id);
    
    if (!log) {
      return res.status(404).json({
        success: false,
        message: 'Log não encontrado'
      });
    }

    res.json({
      success: true,
      message: 'Log deletado com sucesso'
    });
  } catch (error) {
    console.error('Erro ao deletar log:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

// DELETE /api/whatsapp-reports/logs - Limpeza em massa de logs
router.delete('/logs', async (req, res) => {
  try {
    const {
      dataLimite,
      status,
      manterUltimos = 1000
    } = req.body;

    let filtros = {};
    
    if (dataLimite) {
      filtros.createdAt = { $lt: new Date(dataLimite) };
    }
    
    if (status) {
      filtros.status = { $in: Array.isArray(status) ? status : [status] };
    }

    // Se não há filtros específicos, manter apenas os últimos N registros
    if (Object.keys(filtros).length === 0) {
      const totalLogs = await DisparoLog.countDocuments();
      if (totalLogs > manterUltimos) {
        const logsParaDeletar = await DisparoLog.find()
          .sort({ createdAt: 1 })
          .limit(totalLogs - manterUltimos)
          .select('_id');
        
        const idsParaDeletar = logsParaDeletar.map(log => log._id);
        const resultado = await DisparoLog.deleteMany({ _id: { $in: idsParaDeletar } });
        
        return res.json({
          success: true,
          message: `${resultado.deletedCount} logs antigos foram removidos`,
          deletedCount: resultado.deletedCount
        });
      } else {
        return res.json({
          success: true,
          message: 'Nenhum log foi removido (dentro do limite)',
          deletedCount: 0
        });
      }
    }

    const resultado = await DisparoLog.deleteMany(filtros);
    
    res.json({
      success: true,
      message: `${resultado.deletedCount} logs foram removidos`,
      deletedCount: resultado.deletedCount
    });
  } catch (error) {
    console.error('Erro ao limpar logs:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
      error: error.message
    });
  }
});

module.exports = router;