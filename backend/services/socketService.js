const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

class SocketService {
  constructor() {
    this.io = null;
    this.connectedClients = new Map();
    this.whatsappService = null;
  }

  initialize(server, whatsappService) {
    this.whatsappService = whatsappService;

    this.io = new Server(server, {
      cors: {
        origin: process.env.FRONTEND_URL || 'http://localhost:3000',
        methods: ['GET', 'POST'],
        credentials: true,
      },
      transports: ['websocket', 'polling'],
    });

    // Middleware de autenticação
    this.io.use((socket, next) => {
      try {
        const token =
          socket.handshake.auth.token ||
          socket.handshake.headers.authorization?.replace('Bearer ', '');

        if (!token) {
          // Permitir conexão sem token para funcionalidades básicas
          socket.isAuthenticated = false;
          return next();
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.userId = decoded.id;
        socket.isAuthenticated = true;
        next();
      } catch (error) {
        console.log('Socket authentication failed:', error.message);
        socket.isAuthenticated = false;
        next(); // Permitir conexão mesmo sem autenticação
      }
    });

    this.setupEventHandlers();
    this.setupWhatsAppIntegration();

    console.log('🔌 Socket.IO server initialized');
  }

  setupEventHandlers() {
    this.io.on('connection', socket => {
      console.log(`🔗 Client connected: ${socket.id}`);
      this.connectedClients.set(socket.id, {
        socket,
        userId: socket.userId,
        isAuthenticated: socket.isAuthenticated,
        connectedAt: new Date(),
      });

      // Enviar status inicial do WhatsApp
      this.sendWhatsAppStatus(socket);

      // Handler para envio de mensagens
      socket.on('send_message', async data => {
        try {
          console.log('📤 Sending message:', data);

          if (!this.whatsappService || !this.whatsappService.isReady) {
            socket.emit('message_error', {
              error: 'WhatsApp não está conectado',
              messageId: data.messageId,
            });
            return;
          }

          const result = await this.whatsappService.sendMessage(
            data.to,
            data.message,
            data.mediaPath,
            data.options || {}
          );

          socket.emit('message_sent', {
            messageId: data.messageId,
            whatsappMessageId: result,
            timestamp: new Date(),
            status: 'sent',
          });

          // Broadcast para outros clientes conectados
          socket.broadcast.emit('message_received', {
            from: 'system',
            to: data.to,
            message: data.message,
            timestamp: new Date(),
            type: 'outgoing',
          });
        } catch (error) {
          console.error('❌ Error sending message:', error);
          socket.emit('message_error', {
            error: error.message,
            messageId: data.messageId,
          });
        }
      });

      // Handler para inicializar WhatsApp
      socket.on('initialize_whatsapp', async () => {
        try {
          if (!this.whatsappService) {
            socket.emit('whatsapp_error', {
              error: 'WhatsApp service not available',
            });
            return;
          }

          if (this.whatsappService.isReady) {
            socket.emit('whatsapp_ready');
            return;
          }

          await this.whatsappService.initialize();
        } catch (error) {
          console.error('❌ Error initializing WhatsApp:', error);
          socket.emit('whatsapp_error', { error: error.message });
        }
      });

      // Handler para desconectar WhatsApp
      socket.on('disconnect_whatsapp', async () => {
        try {
          if (this.whatsappService) {
            await this.whatsappService.disconnect();
            this.broadcastWhatsAppStatus('disconnected');
          }
        } catch (error) {
          console.error('❌ Error disconnecting WhatsApp:', error);
          socket.emit('whatsapp_error', { error: error.message });
        }
      });

      // Handler para obter conversas
      socket.on('get_conversations', async () => {
        try {
          // Implementar lógica para buscar conversas do banco de dados
          const conversations = await this.getConversations();
          socket.emit('conversations_loaded', conversations);
        } catch (error) {
          console.error('❌ Error loading conversations:', error);
          socket.emit('conversations_error', { error: error.message });
        }
      });

      // Handler para marcar mensagem como lida
      socket.on('mark_as_read', async data => {
        try {
          // Implementar lógica para marcar como lida
          console.log('📖 Marking message as read:', data);

          // Broadcast para outros clientes
          socket.broadcast.emit('message_status_updated', {
            messageId: data.messageId,
            status: 'read',
            timestamp: new Date(),
          });
        } catch (error) {
          console.error('❌ Error marking message as read:', error);
        }
      });

      // Handler para indicador de digitação
      socket.on('typing', data => {
        socket.broadcast.emit('typing', {
          chatId: data.chatId,
          isTyping: data.isTyping,
          userId: socket.userId,
        });
      });

      // Handler para desconexão
      socket.on('disconnect', reason => {
        console.log(`🔌 Client disconnected: ${socket.id} - ${reason}`);
        this.connectedClients.delete(socket.id);
      });
    });
  }

  setupWhatsAppIntegration() {
    if (!this.whatsappService) return;

    // Configurar callbacks do WhatsApp Service
    this.whatsappService.callbacks = {
      onQR: qr => {
        console.log('📱 QR Code generated');
        this.io.emit('qr_code', qr);
      },

      onReady: () => {
        console.log('✅ WhatsApp ready');
        this.io.emit('whatsapp_ready');
        this.broadcastWhatsAppStatus('ready');
      },

      onMessage: message => {
        console.log('📨 New message received:', message.from);
        this.io.emit('message_received', {
          from: message.from,
          body: message.body,
          timestamp: new Date(message.timestamp * 1000),
          type: 'incoming',
          messageId: message.id._serialized,
          chatId: message.from,
        });
      },

      onDisconnected: reason => {
        console.log('❌ WhatsApp disconnected:', reason);
        this.io.emit('whatsapp_disconnected', { reason });
        this.broadcastWhatsAppStatus('disconnected');
      },
    };
  }

  async getConversations() {
    try {
      const WhatsAppMessage = require('../models/WhatsAppMessage');

      // Buscar conversas recentes agrupadas por chat
      const conversations = await WhatsAppMessage.aggregate([
        {
          $sort: { timestamp: -1 },
        },
        {
          $group: {
            _id: '$chatId',
            lastMessage: { $first: '$$ROOT' },
            unreadCount: {
              $sum: {
                $cond: [{ $eq: ['$type', 'incoming'] }, 1, 0],
              },
            },
          },
        },
        {
          $sort: { 'lastMessage.timestamp': -1 },
        },
        {
          $limit: 50,
        },
      ]);

      return conversations.map(conv => ({
        chatId: conv._id,
        contact: {
          name: conv.lastMessage.contactName || conv.lastMessage.from,
          phone: conv.lastMessage.from,
          avatar: null,
        },
        lastMessage: {
          text: conv.lastMessage.body,
          timestamp: conv.lastMessage.timestamp,
          type: conv.lastMessage.type,
        },
        unreadCount: conv.unreadCount,
        isOnline: false,
      }));
    } catch (error) {
      console.error('Error fetching conversations:', error);
      return [];
    }
  }

  sendWhatsAppStatus(socket) {
    const status = {
      isReady: this.whatsappService?.isReady || false,
      isConnected: !!this.whatsappService?.client?.info?.wid,
      qrCode: this.whatsappService?.qrCode || null,
    };

    socket.emit('whatsapp_status', status);
  }

  broadcastWhatsAppStatus(status) {
    this.io.emit('whatsapp_status', {
      status,
      timestamp: new Date(),
      isReady: this.whatsappService?.isReady || false,
    });
  }

  // Método para enviar notificações para usuários específicos
  sendToUser(userId, event, data) {
    for (const [socketId, client] of this.connectedClients) {
      if (client.userId === userId) {
        client.socket.emit(event, data);
      }
    }
  }

  // Método para broadcast geral
  broadcast(event, data) {
    this.io.emit(event, data);
  }

  // Obter estatísticas de conexões
  getStats() {
    return {
      connectedClients: this.connectedClients.size,
      authenticatedClients: Array.from(this.connectedClients.values()).filter(
        client => client.isAuthenticated
      ).length,
      whatsappStatus: {
        isReady: this.whatsappService?.isReady || false,
        isConnected: !!this.whatsappService?.client?.info?.wid,
      },
    };
  }
}

module.exports = new SocketService();
