const express = require('express');

const router = express.Router();
const socketService = require('../services/socketService');
const WhatsAppMessage = require('../models/WhatsAppMessage');
const { protect: auth } = require('../middleware/auth');

// Rota para obter estatísticas de conexões WebSocket
router.get('/socket/stats', auth, (req, res) => {
  try {
    const stats = socketService.getStats();
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error('Erro ao obter estatísticas do socket:', error);
    res.status(500).json({
      success: false,
      message: 'Erro interno do servidor',
    });
  }
});

// Rota para obter conversas via HTTP (fallback)
router.get('/conversations', auth, async (req, res) => {
  try {
    const conversations = await socketService.getConversations();
    res.json({
      success: true,
      data: conversations,
    });
  } catch (error) {
    console.error('Erro ao buscar conversas:', error);
    res.status(500).json({
      success: false,
      message: 'Erro ao buscar conversas',
    });
  }
});

// Rota para obter mensagens de uma conversa específica
router.get('/conversations/:chatId/messages', auth, async (req, res) => {
  try {
    const { chatId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    const skip = (page - 1) * limit;

    const messages = await WhatsAppMessage.find({ chatId })
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const total = await WhatsAppMessage.countDocuments({ chatId });

    res.json({
      success: true,
      data: {
        messages: messages.reverse(), // Reverter para ordem cronológica
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error('Erro ao buscar mensagens:', error);
    res.status(500).json({
      success: false,
      message: 'Erro ao buscar mensagens',
    });
  }
});

// Rota para enviar mensagem via HTTP (fallback)
router.post('/send-message', auth, async (req, res) => {
  try {
    const { to, message, mediaPath, options = {} } = req.body;

    if (!to || !message) {
      return res.status(400).json({
        success: false,
        message: 'Número de destino e mensagem são obrigatórios',
      });
    }

    const { whatsappService } = req.app.locals;

    if (!whatsappService || !whatsappService.isReady) {
      return res.status(503).json({
        success: false,
        message: 'WhatsApp não está conectado',
      });
    }

    const result = await whatsappService.sendMessage(
      to,
      message,
      mediaPath,
      options
    );

    // Notificar via WebSocket
    socketService.broadcast('message_sent', {
      to,
      message,
      timestamp: new Date(),
      messageId: result,
    });

    res.json({
      success: true,
      data: {
        messageId: result,
        timestamp: new Date(),
      },
    });
  } catch (error) {
    console.error('Erro ao enviar mensagem:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Rota para marcar mensagens como lidas
router.post('/conversations/:chatId/mark-read', auth, async (req, res) => {
  try {
    const { chatId } = req.params;

    // Atualizar mensagens não lidas para lidas
    await WhatsAppMessage.updateMany(
      {
        chatId,
        type: 'incoming',
        status: { $ne: 'read' },
      },
      {
        $set: {
          status: 'read',
          readAt: new Date(),
        },
      }
    );

    // Notificar via WebSocket
    socketService.broadcast('messages_marked_read', {
      chatId,
      timestamp: new Date(),
    });

    res.json({
      success: true,
      message: 'Mensagens marcadas como lidas',
    });
  } catch (error) {
    console.error('Erro ao marcar mensagens como lidas:', error);
    res.status(500).json({
      success: false,
      message: 'Erro ao marcar mensagens como lidas',
    });
  }
});

// Rota para obter status do WhatsApp
router.get('/status', auth, (req, res) => {
  try {
    const { whatsappService } = req.app.locals;

    const status = {
      isReady: whatsappService?.isReady || false,
      isConnected: !!whatsappService?.client?.info?.wid,
      qrCode: whatsappService?.qrCode || null,
      socketConnections: socketService.getStats().connectedClients,
    };

    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    console.error('Erro ao obter status:', error);
    res.status(500).json({
      success: false,
      message: 'Erro ao obter status',
    });
  }
});

// Rota para forçar reconexão do WhatsApp
router.post('/reconnect', auth, async (req, res) => {
  try {
    const { whatsappService } = req.app.locals;

    if (!whatsappService) {
      return res.status(503).json({
        success: false,
        message: 'Serviço WhatsApp não disponível',
      });
    }

    // Desconectar se estiver conectado
    if (whatsappService.isReady) {
      await whatsappService.disconnect();
    }

    // Reconectar
    await whatsappService.initialize();

    res.json({
      success: true,
      message: 'Reconexão iniciada',
    });
  } catch (error) {
    console.error('Erro ao reconectar WhatsApp:', error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

module.exports = router;
