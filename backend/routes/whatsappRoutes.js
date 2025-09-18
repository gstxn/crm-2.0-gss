const express = require('express');
const router = express.Router();
const WhatsAppService = require('../services/whatsappService');
const { protect: authMiddleware } = require('../middleware/authMiddleware');
const rateLimit = require('express-rate-limit');

// Rate limiting para WhatsApp
const whatsappLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 100, // máximo 100 requests por IP
  message: 'Muitas tentativas de uso do WhatsApp. Tente novamente em 15 minutos.'
});

// Função para obter a instância do serviço WhatsApp
const getWhatsAppService = (req) => {
  return req.app.locals.whatsappService || new WhatsAppService();
};

// Aplicar rate limiting (middleware de autenticação removido para rotas básicas)
// router.use(authMiddleware);
// router.use(whatsappLimiter);

// Rota para obter status do WhatsApp
router.get('/status', async (req, res) => {
  try {
    const whatsappService = getWhatsAppService(req);
    const status = whatsappService.getStatus();
    res.json({
      success: true,
      ...status
    });
  } catch (error) {
    console.error('Erro ao obter status do WhatsApp:', error);
    res.status(500).json({ success: false, error: 'Erro interno do servidor' });
  }
});

// Rota para forçar regeneração do QR code
router.post('/reset-qr', async (req, res) => {
  try {
    console.log('🔄 Forçando reset do QR code...');
    
    const whatsappService = getWhatsAppService(req);
    
    // Destruir cliente atual se existir
    if (whatsappService.client) {
      console.log('🗑️ Destruindo cliente atual...');
      await whatsappService.client.destroy();
    }
    
    // Limpar estado
    whatsappService.isReady = false;
    whatsappService.qrCode = null;
    whatsappService.client = null;
    
    // Remover sessões
    const fs = require('fs');
    const path = require('path');
    const sessionPath = path.join(__dirname, '..', 'sessions', 'whatsapp');
    
    if (fs.existsSync(sessionPath)) {
      console.log('🗂️ Removendo sessões antigas...');
      fs.rmSync(sessionPath, { recursive: true, force: true });
    }
    
    // Reinicializar
    console.log('🚀 Reinicializando WhatsApp...');
    setTimeout(async () => {
      try {
        await whatsappService.initialize();
        console.log('✅ WhatsApp reinicializado com sucesso');
      } catch (error) {
        console.error('❌ Erro ao reinicializar:', error);
      }
    }, 2000);
    
    res.json({ success: true, message: 'Reset iniciado' });
  } catch (error) {
    console.error('Erro ao resetar QR code:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
});

// Rota para inicializar WhatsApp
router.post('/initialize', async (req, res) => {
  try {
    const whatsappService = getWhatsAppService(req);
    await whatsappService.initialize();
    res.json({ success: true, message: 'WhatsApp inicializado com sucesso' });
  } catch (error) {
    console.error('Erro ao inicializar WhatsApp:', error);
    res.status(500).json({ success: false, error: 'Erro ao inicializar WhatsApp', message: error.message });
  }
});

// Rota para desconectar WhatsApp
router.post('/disconnect', async (req, res) => {
  try {
    const whatsappService = getWhatsAppService(req);
    await whatsappService.disconnect();
    res.json({ message: 'WhatsApp desconectado com sucesso' });
  } catch (error) {
    console.error('Erro ao desconectar WhatsApp:', error);
    res.status(500).json({ error: 'Erro ao desconectar WhatsApp' });
  }
});

// Rota para enviar mensagem
router.post('/send-message', async (req, res) => {
  try {
    const { number, message } = req.body;
    
    if (!number || !message) {
      return res.status(400).json({ error: 'Número e mensagem são obrigatórios' });
    }

    const whatsappService = getWhatsAppService(req);
    const result = await whatsappService.sendMessage(number, message);
    res.json(result);
  } catch (error) {
    console.error('Erro ao enviar mensagem:', error);
    res.status(500).json({ error: 'Erro ao enviar mensagem' });
  }
});

// Rota para disparo em massa
router.post('/bulk-dispatch', async (req, res) => {
  try {
    const { contacts, message, template } = req.body;
    
    if (!contacts || !Array.isArray(contacts) || contacts.length === 0) {
      return res.status(400).json({ error: 'Lista de contatos é obrigatória' });
    }

    if (!message && !template) {
      return res.status(400).json({ error: 'Mensagem ou template é obrigatório' });
    }

    const whatsappService = getWhatsAppService(req);
    const result = await whatsappService.bulkDispatch(contacts, message || template);
    res.json(result);
  } catch (error) {
    console.error('Erro no disparo em massa:', error);
    res.status(500).json({ error: 'Erro no disparo em massa' });
  }
});

// Rota para obter estatísticas das filas
router.get('/queue-stats', async (req, res) => {
  try {
    const whatsappService = getWhatsAppService(req);
    const stats = await whatsappService.getQueueStats();
    res.json(stats);
  } catch (error) {
    console.error('Erro ao obter estatísticas das filas:', error);
    res.status(500).json({ error: 'Erro ao obter estatísticas das filas' });
  }
});

// Rota para pausar fila
router.post('/queue/:queueType/pause', async (req, res) => {
  try {
    const { queueType } = req.params;
    const whatsappService = getWhatsAppService(req);
    await whatsappService.pauseQueue(queueType);
    res.json({ message: `Fila ${queueType} pausada com sucesso` });
  } catch (error) {
    console.error('Erro ao pausar fila:', error);
    res.status(500).json({ error: 'Erro ao pausar fila' });
  }
});

// Rota para retomar fila
router.post('/queue/:queueType/resume', async (req, res) => {
  try {
    const { queueType } = req.params;
    const whatsappService = getWhatsAppService(req);
    await whatsappService.resumeQueue(queueType);
    res.json({ message: `Fila ${queueType} retomada com sucesso` });
  } catch (error) {
    console.error('Erro ao retomar fila:', error);
    res.status(500).json({ error: 'Erro ao retomar fila' });
  }
});

// Rota para limpar fila
router.delete('/queue/:queueType/clear', async (req, res) => {
  try {
    const { queueType } = req.params;
    const { state } = req.query;
    const whatsappService = getWhatsAppService(req);
    await whatsappService.clearQueue(queueType, state);
    res.json({ message: `Fila ${queueType} limpa com sucesso` });
  } catch (error) {
    console.error('Erro ao limpar fila:', error);
    res.status(500).json({ error: 'Erro ao limpar fila' });
  }
});

// Rota para obter chats
router.get('/chats', async (req, res) => {
  try {
    const whatsappService = getWhatsAppService(req);
    // Verificar se o WhatsApp está pronto antes de tentar obter chats
    if (!whatsappService.isReady) {
      return res.json({
        success: true,
        chats: [],
        message: 'WhatsApp não está conectado ainda'
      });
    }
    
    const chats = await whatsappService.getChats();
    res.json({
      success: true,
      chats: chats
    });
  } catch (error) {
    console.error('Erro ao obter chats:', error);
    res.status(500).json({ success: false, error: 'Erro ao obter chats' });
  }
});

module.exports = router;