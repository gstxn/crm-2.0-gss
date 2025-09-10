const express = require('express');
const router = express.Router();
const whatsappService = require('../services/whatsappService');
const queueService = require('../services/queueService');
const MedicoDisparo = require('../models/MedicoDisparo');
const Template = require('../models/Template');
const { authenticateToken } = require('../middleware/auth');
const { whatsappLimiter, advancedRateLimiter } = require('../middleware/rateLimiter');

// Middleware de autenticação para todas as rotas
router.use(authenticateToken);

// Inicializar WhatsApp
router.post('/initialize', async (req, res) => {
  try {
    await whatsappService.initialize();
    res.json({ 
      success: true, 
      message: 'WhatsApp service initialization started' 
    });
  } catch (error) {
    console.error('Error initializing WhatsApp:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to initialize WhatsApp service',
      error: error.message 
    });
  }
});

// Obter status do WhatsApp
router.get('/status', (req, res) => {
  try {
    const status = whatsappService.getStatus();
    res.json({
      success: true,
      ...status
    });
  } catch (error) {
    console.error('Error getting WhatsApp status:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to get WhatsApp status',
      error: error.message 
    });
  }
});

// Desconectar WhatsApp
router.post('/disconnect', async (req, res) => {
  try {
    await whatsappService.disconnect();
    res.json({ 
      success: true, 
      message: 'WhatsApp service disconnected' 
    });
  } catch (error) {
    console.error('Error disconnecting WhatsApp:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to disconnect WhatsApp service',
      error: error.message 
    });
  }
});

// Enviar mensagem individual
router.post('/send-message', whatsappLimiter, advancedRateLimiter.userLimitMiddleware('whatsapp', 'minute'), advancedRateLimiter.phoneLimitMiddleware('hour'), async (req, res) => {
  try {
    const { phone, message, contactId } = req.body;

    if (!phone || !message) {
      return res.status(400).json({
        success: false,
        message: 'Phone and message are required'
      });
    }

    // Buscar contato se ID fornecido
    let contact = null;
    if (contactId) {
      contact = await MedicoDisparo.findById(contactId);
    }

    const result = await queueService.addSingleMessage(
      contact || { telefone: phone },
      message
    );

    res.json({
      success: true,
      message: 'Message queued for sending',
      jobId: result.jobId,
      disparoId: result.disparoId
    });
  } catch (error) {
    console.error('Error sending message:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send message',
      error: error.message
    });
  }
});

// Iniciar disparo em massa
router.post('/bulk-dispatch', advancedRateLimiter.bulkDispatchLimitMiddleware(), async (req, res) => {
  try {
    const { templateId, filters, options } = req.body;

    if (!templateId) {
      return res.status(400).json({
        success: false,
        message: 'Template ID is required'
      });
    }

    // Verificar se template existe e está ativo
    const template = await Template.findById(templateId);
    if (!template) {
      return res.status(404).json({
        success: false,
        message: 'Template not found'
      });
    }

    if (!template.ativo) {
      return res.status(400).json({
        success: false,
        message: 'Template is not active'
      });
    }

    // Buscar contatos baseado nos filtros
    let query = { ativo: true };
    
    if (filters) {
      if (filters.especialidade) {
        query.especialidade = { $regex: filters.especialidade, $options: 'i' };
      }
      if (filters.cidade) {
        query.cidade = { $regex: filters.cidade, $options: 'i' };
      }
      if (filters.estado) {
        query.estado = filters.estado;
      }
      if (filters.status) {
        query.statusDisparo = filters.status;
      }
    }

    const contacts = await MedicoDisparo.find(query)
      .select('nome telefone email especialidade cidade estado')
      .limit(options?.maxContacts || 1000);

    if (contacts.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No contacts found with the specified filters'
      });
    }

    // Adicionar disparo na fila
    const result = await queueService.addBulkDispatch(
      templateId,
      contacts,
      options
    );

    res.json({
      success: true,
      message: 'Bulk dispatch started',
      jobId: result.jobId,
      disparoId: result.disparoId,
      totalContacts: result.totalContacts,
      estimatedStart: result.estimatedStart
    });
  } catch (error) {
    console.error('Error starting bulk dispatch:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to start bulk dispatch',
      error: error.message
    });
  }
});

// Obter estatísticas das filas
router.get('/queue-stats', async (req, res) => {
  try {
    const stats = await queueService.getQueueStats();
    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Error getting queue stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get queue statistics',
      error: error.message
    });
  }
});

// Obter status de um job específico
router.get('/job-status/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const { queueType = 'whatsapp' } = req.query;

    const jobStatus = await queueService.getJobStatus(jobId, queueType);
    
    if (!jobStatus) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    res.json({
      success: true,
      job: jobStatus
    });
  } catch (error) {
    console.error('Error getting job status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get job status',
      error: error.message
    });
  }
});

// Pausar fila
router.post('/queue/:queueType/pause', async (req, res) => {
  try {
    const { queueType } = req.params;
    
    if (!['whatsapp', 'bulk'].includes(queueType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid queue type. Use "whatsapp" or "bulk"'
      });
    }

    await queueService.pauseQueue(queueType);
    
    res.json({
      success: true,
      message: `${queueType} queue paused`
    });
  } catch (error) {
    console.error('Error pausing queue:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to pause queue',
      error: error.message
    });
  }
});

// Retomar fila
router.post('/queue/:queueType/resume', async (req, res) => {
  try {
    const { queueType } = req.params;
    
    if (!['whatsapp', 'bulk'].includes(queueType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid queue type. Use "whatsapp" or "bulk"'
      });
    }

    await queueService.resumeQueue(queueType);
    
    res.json({
      success: true,
      message: `${queueType} queue resumed`
    });
  } catch (error) {
    console.error('Error resuming queue:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to resume queue',
      error: error.message
    });
  }
});

// Limpar fila
router.delete('/queue/:queueType/clear', async (req, res) => {
  try {
    const { queueType } = req.params;
    const { state = 'completed' } = req.query;
    
    if (!['whatsapp', 'bulk'].includes(queueType)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid queue type. Use "whatsapp" or "bulk"'
      });
    }

    await queueService.clearQueue(queueType, state);
    
    res.json({
      success: true,
      message: `${queueType} queue ${state} jobs cleared`
    });
  } catch (error) {
    console.error('Error clearing queue:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to clear queue',
      error: error.message
    });
  }
});

// Obter conversas/chats
router.get('/chats', async (req, res) => {
  try {
    const chats = await whatsappService.getChats();
    res.json({
      success: true,
      chats
    });
  } catch (error) {
    console.error('Error getting chats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get chats',
      error: error.message
    });
  }
});

// Obter informações de contato
router.get('/contact-info/:phone', async (req, res) => {
  try {
    const { phone } = req.params;
    const contactInfo = await whatsappService.getContactInfo(phone);
    
    res.json({
      success: true,
      contact: contactInfo
    });
  } catch (error) {
    console.error('Error getting contact info:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get contact info',
      error: error.message
    });
  }
});

// Relatório de disparos
router.get('/dispatch-report', async (req, res) => {
  try {
    const { disparoId, startDate, endDate } = req.query;
    
    let query = {};
    
    if (disparoId) {
      query.disparoId = disparoId;
    }
    
    if (startDate || endDate) {
      query.dataUltimoDisparo = {};
      if (startDate) {
        query.dataUltimoDisparo.$gte = new Date(startDate);
      }
      if (endDate) {
        query.dataUltimoDisparo.$lte = new Date(endDate);
      }
    }

    const contacts = await MedicoDisparo.find(query)
      .select('nome telefone statusDisparo dataUltimoDisparo erroDisparo mensagemId disparoId')
      .sort({ dataUltimoDisparo: -1 });

    // Estatísticas
    const stats = {
      total: contacts.length,
      enviado: contacts.filter(c => c.statusDisparo === 'enviado').length,
      falha: contacts.filter(c => c.statusDisparo === 'falha').length,
      pendente: contacts.filter(c => c.statusDisparo === 'pendente').length
    };

    res.json({
      success: true,
      contacts,
      stats
    });
  } catch (error) {
    console.error('Error getting dispatch report:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get dispatch report',
      error: error.message
    });
  }
});

module.exports = router;